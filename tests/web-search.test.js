import assert from "node:assert/strict";
import { test } from "node:test";

import { autoCandidates, draftReasons } from "../src/lib/auto-apply.js";
import { autoSearchDue, newJobs, readResults, searchDefaults, searchPrompt, toJob } from "../src/lib/web-search.js";

const result = { title: "Support Officer", company: "Acme", url: "https://acme.com/j/1", location: "Lagos", summary: "Helps customers." };
const page = { title: "Support Officer", company: "Acme Ltd", description: "Full text", apply_email: "jobs@acme.com", source_url: "https://acme.com/j/1", location: "", application_deadline: "" };

test("a checked job uses the page, never the AI's words", () => {
  const job = toJob({ ...result, title: "Made up" }, { page, url: page.source_url }, "2026-12-30");
  assert.equal(job.title, "Support Officer");
  assert.equal(job.description, "Full text");
  assert.equal(job.partial_description, false);
  assert.ok(!("application_deadline" in job)); // an empty date is not a valid date
});

test("an unchecked job is marked as an extract, and closed jobs are dropped", () => {
  const job = toJob(result, { url: result.url });
  assert.equal(job.partial_description, true);
  assert.equal(job.apply_email, undefined);
  assert.equal(toJob(result, { url: result.url, text: "This position has been filled." }), null);
  assert.equal(toJob(result, { page: { ...page, application_deadline: "2026-12-01" }, url: result.url }, "2026-12-30"), null);
  assert.equal(toJob({ ...result, company: "" }, { url: result.url }), null);
});

test("skips jobs already known and excluded keywords", () => {
  const found = [
    { title: "A", company: "X", source_url: "u1" },
    { title: "a ", company: "x", source_url: "u2" },
    { title: "B", company: "X", source_url: "u3" },
    { title: "Applied", company: "Y", source_url: "u4" },
    { title: "Betting agent", company: "Z", source_url: "u5" },
    { title: "C", company: "X", source_url: "u6" },
  ];
  const kept = newJobs(found, {
    jobs: [{ title: "Old", company: "Q", source_url: "u3" }],
    applications: [{ job_title: "Applied", company: "Y" }],
    preferences: { excluded_keywords: ["betting"] },
  });
  assert.deepEqual(kept.map((job) => job.source_url), ["u1", "u6"]);
});

test("searches use the profile but not the person's identity", () => {
  const profile = { full_name: "Ada Obi", email: "ada@x.com", phone: "0803", desired_title: "Analyst", country: "Nigeria", skills: ["Excel"] };
  const query = searchDefaults(profile, null);
  assert.deepEqual(query, { role: "Analyst", location: "Nigeria" });
  const prompt = searchPrompt(query, profile);
  assert.match(prompt, /Excel/);
  assert.doesNotMatch(prompt, /Ada|x\.com|0803/);
});

test("reads the AI's answer in any of its shapes", () => {
  const jobs = [{ title: "A" }];
  assert.deepEqual(readResults({ jobs }), jobs);
  assert.deepEqual(readResults(jobs), jobs);
  assert.deepEqual(readResults(`Here you go:\n\`\`\`json\n${JSON.stringify({ jobs })}\n\`\`\``), jobs);
  assert.deepEqual(readResults("I found nothing."), []);
  assert.deepEqual(readResults(null), []);
});

test("automatic searches are spaced out", () => {
  const now = Date.parse("2026-12-30T00:00:00Z");
  assert.equal(autoSearchDue(undefined, 7, now), true);
  assert.equal(autoSearchDue("2026-12-28T00:00:00Z", 7, now), false);
  assert.equal(autoSearchDue("2026-12-28T00:00:00Z", 1, now), true);
});

test("a job found on the web can be prepared automatically but never sent without approval", () => {
  const job = { id: "j", title: "Analyst", company: "Acme", description: "Excel", apply_email: "jobs@acme.com", found_by: "web_job_search" };
  const profile = { desired_title: "Analyst", skills: ["Excel"] };
  assert.equal(autoCandidates([job], { settings: {}, profile }).length, 1);
  const draft = { match_score: 99, apply_email: "jobs@acme.com", tailored_resume: "Ada", cover_letter: "Hi", email_subject: "S" };
  const reasons = (found) => draftReasons(draft, { settings: { min_score: 80 }, job: found, sourceText: "Ada" }).join();
  assert.match(reasons(job), /found this job on the web/);
  assert.doesNotMatch(reasons({ ...job, found_by: undefined }), /found this job on the web/);
});
