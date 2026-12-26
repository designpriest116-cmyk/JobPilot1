// The shared job catalogue: each source is fetched once for everyone, then every user is
// matched against the stored postings. `service` must be a service-role client.
//
// A refresh is safe for anyone to trigger, any number of times. It only fetches sources whose
// last answer has gone stale, and claims each one first, so extra calls find nothing to do.
import { PUBLIC_FEEDS, fetchSource, isComplete, isDue } from "./job-sources.js";

const NEVER = "1970-01-01T00:00:00.000Z";
const FEED_KEEP_MS = 21 * 24 * 60 * 60 * 1000;
const CONCURRENCY = 5;

const asList = (result) => (Array.isArray(result) ? result : result?.items || []);

export async function ensureSource(service, fields) {
  const existing = asList(await service.entities.JobSource.filter({ source_key: fields.source_key }, { limit: 1 }))[0];
  return existing || service.entities.JobSource.create({ ...fields, last_checked_at: NEVER });
}

export async function storePostings(service, source, jobs) {
  const now = new Date().toISOString();
  const known = new Set(
    asList(
      await service.entities.JobPosting.filter(
        { source_key: source.source_key },
        { limit: 5000, fields: ["id", "source_url"] },
      ),
    ).map((posting) => posting.source_url),
  );

  const fresh = jobs.filter((job) => !known.has(job.source_url));
  for (let i = 0; i < fresh.length; i += 100) {
    await service.entities.JobPosting.bulkCreate(
      fresh.slice(i, i + 100).map((job) => ({ ...job, source_key: source.source_key, last_seen_at: now })),
    );
  }

  const still = jobs.filter((job) => known.has(job.source_url)).map((job) => job.source_url);
  if (still.length) {
    await service.entities.JobPosting.updateMany(
      { source_key: source.source_key, source_url: { $in: still } },
      { $set: { last_seen_at: now } },
    );
  }

  // A company board lists everything open, so anything missing from it has closed. A public
  // feed only shows its newest roles, so those are kept for a while after they drop off.
  const cutoff = isComplete(source) ? now : new Date(Date.now() - FEED_KEEP_MS).toISOString();
  await service.entities.JobPosting.deleteMany({ source_key: source.source_key, last_seen_at: { $lt: cutoff } });
  return fresh.length;
}

export async function removeSource(service, sourceKey) {
  await service.entities.JobSource.deleteMany({ source_key: sourceKey });
  await service.entities.JobPosting.deleteMany({ source_key: sourceKey });
}

async function refreshSource(service, source, secrets) {
  const claim = await service.entities.JobSource.updateMany(
    { id: source.id, last_checked_at: source.last_checked_at },
    { $set: { last_checked_at: new Date().toISOString() } },
  );
  if (claim?.updated !== 1) return { added: 0, failed: false };

  try {
    const jobs = await fetchSource(source, secrets);
    const added = await storePostings(service, source, jobs);
    await service.entities.JobSource.update(source.id, { last_error: "", job_count: jobs.length });
    return { added, failed: false };
  } catch (error) {
    await service.entities.JobSource.update(source.id, { last_error: String(error?.message || "Failed").slice(0, 200) }).catch(() => {});
    return { added: 0, failed: true };
  }
}

export async function refreshCatalog(service, { secrets = {}, maxSources = 40, only } = {}) {
  const listed = asList(await service.entities.JobSource.list({ limit: 5000 }));
  const sources = [...new Map(listed.map((source) => [source.source_key, source])).values()];
  for (const feed of PUBLIC_FEEDS) {
    if (!sources.some((source) => source.source_key === feed.source_key)) sources.push(await ensureSource(service, feed));
  }

  const due = sources
    // Jooble searches spend a limited allowance, so they run only for a user who is asking.
    .filter((source) => isDue(source) && (only ? only.has(source.source_key) : source.provider !== "jooble"))
    .sort((a, b) => String(a.last_checked_at).localeCompare(String(b.last_checked_at)))
    .slice(0, maxSources);

  const totals = { checked: 0, added: 0, failed: 0 };
  const queue = [...due];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let source = queue.shift(); source; source = queue.shift()) {
        const result = await refreshSource(service, source, secrets).catch(() => ({ added: 0, failed: true }));
        totals.checked += 1;
        totals.added += result.added;
        totals.failed += result.failed ? 1 : 0;
      }
    }),
  );
  return totals;
}
