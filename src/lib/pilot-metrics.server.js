import { pilotMetrics } from "@/lib/pilot-metrics";

const PAGE = 1000;
const MAX_PAGES = 10;

// Reads only owners, dates and states: never the contents of anyone's records.
async function readAll(entity, fields) {
  const records = [];
  let cursor;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await entity.list({ limit: PAGE, fields, ...(cursor ? { cursor } : {}) });
    records.push(...(Array.isArray(result) ? result : result?.items || []));
    cursor = result?.has_more ? result.next_cursor : null;
    if (!cursor) return { records, complete: true };
  }
  return { records, complete: false };
}

export async function loadPilotMetrics(service) {
  const base = ["id", "created_date", "created_by_id"];
  const { entities } = service;
  const reads = {
    users: readAll(entities.User, ["id", "created_date"]),
    profiles: readAll(entities.UserProfile, [...base, "onboarding_completed"]),
    resumes: readAll(entities.Resume, base),
    applications: readAll(entities.Application, [...base, "status", "resume_id", "cover_letter_id"]),
    activities: readAll(entities.ApplicationActivity, base),
    usage: readAll(entities.AIUsage, base),
    feedback: readAll(entities.AIFeedback, [...base, "rating"]),
  };
  const names = Object.keys(reads);
  const results = await Promise.all(Object.values(reads));
  return {
    ...pilotMetrics(Object.fromEntries(names.map((name, index) => [name, results[index].records]))),
    complete: results.every((result) => result.complete),
  };
}
