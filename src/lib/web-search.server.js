// Finds jobs on the open web for the apply queue. The AI only suggests links: each page is
// opened and checked here before its job can be prepared.
import { PLAN_LIMITS } from "@/lib/constants";
import { htmlToText } from "../../base44/shared/job-sources.js";
import { ImportError, fetchPage, parseJobPosting } from "@/lib/page-import.server";
import { SEARCH_SCHEMA, WEB_FEATURE, autoSearchDue, newJobs, searchDefaults, readResults, searchPrompt, toJob } from "@/lib/web-search";

const MODEL = "gemini_3_8_flash"; // the only Base44 model that can search the web
const MAX_RESULTS = 8;

const asList = (result) => (Array.isArray(result) ? result : result?.items || []);

async function checkResult(result) {
  let url = String(result?.url || "");
  try {
    const page = await fetchPage(url);
    return toJob(result, { page: parseJobPosting(page.html, page.url), text: htmlToText(page.html), url: page.url });
  } catch (error) {
    // A page that does not exist is usually a link the AI made up. A site that keeps apps out
    // may still have the job, so the user gets the link to look for themselves.
    if (!(error instanceof ImportError) || error.gone) return null;
    return toJob(result, { url: error.url || url });
  }
}

export async function searchWebJobs(base44, { role, location, auto, plan, month, isAdmin }) {
  const limits = PLAN_LIMITS[plan];
  const usage = asList(
    await base44.entities.AIUsage.filter({ feature: WEB_FEATURE }, { limit: 200, sort: "-created_date" }),
  );
  const used = usage.filter((record) => record.month === month).length;
  if (used >= limits.webSearches) {
    if (auto) return { skipped: "limit" };
    throw Object.assign(
      new Error(`You have used all ${limits.webSearches} web searches in your ${plan === "pro" ? "Pro" : "Free"} plan this month.`),
      { status: 429 },
    );
  }
  if (auto && !autoSearchDue(usage[0]?.created_date, limits.autoSearchDays)) {
    return { skipped: "not_due", left: limits.webSearches - used };
  }

  const [profiles, preferenceList, jobs, applications] = await Promise.all([
    base44.entities.UserProfile.list({ limit: 1 }),
    base44.entities.CareerPreferences.list({ limit: 1 }),
    base44.entities.Job.list({ limit: 5000, fields: ["id", "source_url", "title", "company"] }),
    base44.entities.Application.list({ limit: 2000, fields: ["id", "job_title", "company"] }),
  ]);
  const profile = asList(profiles)[0] || null;
  const preferences = asList(preferenceList)[0] || null;
  const query = auto ? searchDefaults(profile, preferences) : { role, location };
  if (!query.role) {
    if (auto) return { skipped: "no_role" };
    throw Object.assign(new Error("Type the kind of job to look for."), { status: 400 });
  }

  // Counted before the search, so two open tabs cannot both start an automatic one.
  const record = await base44.entities.AIUsage.create({ feature: WEB_FEATURE, count: 1, month, detail: WEB_FEATURE });
  let answer;
  try {
    answer = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: searchPrompt(query, profile),
      model: MODEL,
      add_context_from_internet: true,
      response_json_schema: SEARCH_SCHEMA,
    });
  } catch (error) {
    console.error("Web job search failed", error?.message);
    await base44.asServiceRole.entities.AIUsage.delete(record.id).catch(() => {});
    const reason =
      error?.status === 402 || /credit/i.test(error?.message || "")
        ? "JobPilot has run out of AI credits for now."
        : "The web search did not work.";
    // Only the person running the app can act on the technical reason.
    const detail = isAdmin ? ` Details for administrators: ${error?.status || ""} ${String(error?.message || "").slice(0, 200)}` : "";
    throw Object.assign(new Error(`${reason} It was not counted, so please try again later.${detail}`), { status: 502 });
  }

  const results = readResults(answer).slice(0, MAX_RESULTS);
  const checked = (await Promise.all(results.map(checkResult))).filter(Boolean);
  const fresh = newJobs(checked, { jobs: asList(jobs), applications: asList(applications), profile, preferences });
  const saved = fresh.length ? asList(await base44.entities.Job.bulkCreate(fresh)) : [];

  return {
    query,
    ids: saved.map((job) => job.id),
    seen: results.length,
    checked: fresh.filter((job) => !job.partial_description).length,
    unchecked: fresh.filter((job) => job.partial_description).length,
    left: limits.webSearches - used - 1,
  };
}
