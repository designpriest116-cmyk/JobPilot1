// Fills one user's job list from the shared catalogue.
import { secrets } from "base44:runtime";
import { ensureSource, refreshCatalog, removeSource, storePostings } from "../../base44/shared/job-catalog.js";
import { PUBLIC_FEEDS, detectBoard, fetchSource } from "../../base44/shared/job-sources.js";
import { rankJob } from "@/lib/job-ranking";
import { ImportError, fetchPage } from "@/lib/page-import.server";

const MAX_FOLLOWS = 30;
const MAX_CONSIDERED = 1200;
const MAX_ADDED = 40;
// Jooble keys come with a small request allowance, shared by every user of the app.
const JOOBLE_DAILY = 40;

const asList = (result) => (Array.isArray(result) ? result : result?.items || []);
const roleKey = (job) => `${job.company}|${job.title}`.toLowerCase().replace(/\s+/g, " ").trim();
const refuse = (message, status = 400) => Object.assign(new Error(message), { status });

const readSecrets = () => ({ joobleKey: secrets.get("JOOBLE_API_KEY"), joobleHost: secrets.get("JOOBLE_HOST") });

// The user's desired title and country become a search that others with the same goal share.
async function searchSource(service, profile, preferences) {
  if (!secrets.get("JOOBLE_API_KEY")) return null;
  const clean = (value) => String(value || "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 80);
  const keywords = clean(profile?.desired_title || preferences?.keywords?.[0]);
  if (!keywords) return null;
  const location = clean(profile?.country);
  const fields = { source_key: `jooble:${keywords}|${location}`, provider: "jooble", company: "Jooble", keywords, location };

  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const usedToday = asList(
    await service.entities.JobSource.filter(
      { provider: "jooble", last_checked_at: { $gte: dayAgo } },
      { limit: JOOBLE_DAILY, fields: ["id", "source_key"] },
    ),
  );
  if (usedToday.length < JOOBLE_DAILY) await ensureSource(service, fields);
  else if (!usedToday.some((source) => source.source_key === fields.source_key)) return null;
  return fields.source_key;
}

// Copies the best matching roles the user does not have yet. Word matching only: no AI cost.
async function copyMatches(base44, keys, profile, preferences) {
  const service = base44.asServiceRole;
  const [postings, mine] = await Promise.all([
    service.entities.JobPosting.filter({ source_key: { $in: keys } }, { sort: "-date_posted", limit: MAX_CONSIDERED }),
    base44.entities.Job.list({ limit: 5000, fields: ["id", "source_url", "title", "company"] }),
  ]);
  const urls = new Set(asList(mine).map((job) => job.source_url).filter(Boolean));
  const roles = new Set(asList(mine).map(roleKey));

  const picks = asList(postings)
    .map((job) => ({ job, fit: rankJob(job, profile, preferences) }))
    .filter(({ fit }) => fit.relevant && !fit.excluded)
    // Full postings first, so an extract never takes the place of the employer's own listing.
    .sort((a, b) => Number(Boolean(a.job.partial_description)) - Number(Boolean(b.job.partial_description)) || b.fit.score - a.fit.score)
    .filter(({ job }) => {
      if (urls.has(job.source_url) || (job.partial_description && roles.has(roleKey(job)))) return false;
      urls.add(job.source_url);
      roles.add(roleKey(job));
      return true;
    })
    .sort((a, b) => b.fit.score - a.fit.score)
    .slice(0, MAX_ADDED)
    .map(({ job }) => job);
  if (!picks.length) return 0;

  // Two tabs can both pass the check above, so look again immediately before writing.
  const stored = new Set(
    asList(
      await base44.entities.Job.filter({ source_url: { $in: picks.map((job) => job.source_url) } }, { limit: 200 }),
    ).map((job) => job.source_url),
  );
  const fresh = picks.filter((job) => !stored.has(job.source_url));
  if (!fresh.length) return 0;

  await base44.entities.Job.bulkCreate(
    fresh.map(({ id: _id, created_date, updated_date: _u, created_by_id: _c, created_by: _b, source_key: _k, last_seen_at, ...job }) => ({
      ...Object.fromEntries(Object.entries(job).filter(([, value]) => value !== null && value !== undefined)),
      last_verified_date: last_seen_at || created_date,
    })),
  );
  return fresh.length;
}

const readPerson = async (base44) => {
  const [profiles, preferences] = await Promise.all([
    base44.entities.UserProfile.list({ limit: 1 }),
    base44.entities.CareerPreferences.list({ limit: 1 }),
  ]);
  return [asList(profiles)[0] || null, asList(preferences)[0] || null];
};

export async function syncJobs(base44) {
  const service = base44.asServiceRole;
  const [profile, preferences] = await readPerson(base44);
  const follows = asList(await base44.entities.CompanyFollow.list({ limit: MAX_FOLLOWS }));
  const search = await searchSource(service, profile, preferences).catch(() => null);
  const keys = [
    ...PUBLIC_FEEDS.map((feed) => feed.source_key),
    ...follows.map((follow) => follow.source_key),
    ...(search ? [search] : []),
  ];

  // Usually finds nothing to do, because the schedule has kept the catalogue fresh.
  await refreshCatalog(service, { secrets: readSecrets(), only: new Set(keys) });
  const added = await copyMatches(base44, keys, profile, preferences);

  const failing = asList(await service.entities.JobSource.filter({ source_key: { $in: keys } }, { limit: 100 }))
    .filter((source) => source.last_error)
    .map((source) => source.company);
  return { added, failing: [...new Set(failing)] };
}

export async function followCompany(base44, link) {
  const service = base44.asServiceRole;
  let board = detectBoard(link);
  if (!board) {
    try {
      const page = await fetchPage(link);
      board = detectBoard(page.url) || detectBoard(page.html);
    } catch (error) {
      if (error instanceof ImportError) throw refuse(error.message);
      throw error;
    }
  }
  if (!board) {
    throw refuse(
      "No Greenhouse, Lever or Ashby job board was found on that page. Open one of the company's jobs and paste that link, or add the job on its own with Add job.",
    );
  }

  const follows = asList(await base44.entities.CompanyFollow.list({ limit: MAX_FOLLOWS }));
  if (follows.some((follow) => follow.source_key === board.source_key)) throw refuse(`You already follow ${board.company}.`);
  if (follows.length >= MAX_FOLLOWS) throw refuse(`You can follow up to ${MAX_FOLLOWS} companies. Remove one first.`);

  let source = asList(await service.entities.JobSource.filter({ source_key: board.source_key }, { limit: 1 }))[0];
  if (!source) {
    let jobs;
    try {
      jobs = await fetchSource(board);
    } catch (error) {
      throw refuse(
        error?.status === 404
          ? "That job board does not exist or is not public. Check the link."
          : "That company's job board could not be read right now. Please try again shortly.",
      );
    }
    if (board.provider === "greenhouse" && jobs[0]?.company) board.company = jobs[0].company;
    source = await ensureSource(service, board);
    await storePostings(service, source, jobs);
    await service.entities.JobSource.update(source.id, {
      last_checked_at: new Date().toISOString(),
      last_error: "",
      job_count: jobs.length,
    });
    source.job_count = jobs.length;
  }

  const follow = await base44.entities.CompanyFollow.create({
    source_key: source.source_key,
    company: source.company,
    careers_url: link,
  });
  const [profile, preferences] = await readPerson(base44);
  const added = await copyMatches(base44, [source.source_key], profile, preferences);
  return { follow, added, open: source.job_count || 0 };
}

export async function unfollowCompany(base44, id) {
  // Read as the user, so only their own follow can be removed.
  const follow = asList(await base44.entities.CompanyFollow.filter({ id }, { limit: 1 }))[0];
  if (!follow) return { ok: true };
  await base44.entities.CompanyFollow.delete(follow.id);

  // The board stays in the catalogue only while somebody follows it.
  const service = base44.asServiceRole;
  const others = asList(await service.entities.CompanyFollow.filter({ source_key: follow.source_key }, { limit: 1 }));
  if (!others.length) await removeSource(service, follow.source_key).catch(() => {});
  return { ok: true };
}
