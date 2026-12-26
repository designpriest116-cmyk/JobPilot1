import assert from "node:assert/strict";
import { test } from "node:test";

import { autoCandidates, autoSentSince, dayAgo, draftReasons, jobReasons, timing } from "../src/lib/auto-apply.js";

const now = Date.now();
const settings = { enabled: true, min_score: 85, daily_limit: 3, blocked_companies: ["Kite"] };
const profile = { desired_title: "Product Designer", skills: ["Figma"] };
const job = { id: "j1", title: "Product Designer", company: "Acme Ltd", description: "Use Figma. Email your CV to jobs@acme.ng. Team of 40.", apply_email: "jobs@acme.ng" };
const context = { settings, profile, preferences: {}, applications: [], drafts: [], now };
const source = "Ola\nProduct Designer, Orbit, 2020 - 2024\nFigma";
const draft = {
  id: "d1", match_score: 90, apply_email: "jobs@acme.ng", concerns: [], requirements: ["Send your CV and cover letter to jobs@acme.ng"],
  tailored_resume: "Ola\n\n## Skills\nFigma\n\n## Experience\n### Product Designer | Orbit | 2020 - 2024\n- Designed", cover_letter: "Your team of 40 is growing.", email_subject: "Application",
};
const check = (change = {}, jobChange = {}) => draftReasons({ ...draft, ...change }, { settings, job: { ...job, ...jobChange }, sourceText: source });

test("a clear, strong match may go out", () => {
  assert.deepEqual(jobReasons(job, context), []);
  assert.deepEqual(check(), []);
});

test("holds a role that breaks any limit", () => {
  const held = (change, extra) => jobReasons({ ...job, ...change }, { ...context, ...extra }).join();
  assert.match(held({ company: "Kite Studio" }), /blocked/);
  assert.match(held({ apply_email: "acme.hr@gmail.com" }), /personal address/);
  assert.match(held({ apply_email: "", description: "Apply on our site" }), /no application email/);
  assert.match(held({ partial_description: true }), /extract/);
  assert.match(held({ application_deadline: "2020-01-01" }), /deadline/);
  assert.match(held({ date_posted: new Date(now - 40 * 864e5).toISOString() }), /30 days/);
  assert.match(held({ salary_max: 100, salary_currency: "NGN" }, { preferences: { min_salary: 200, salary_currency: "NGN" } }), /below your minimum/);
  assert.match(held({ salary_max: 900, salary_currency: "USD" }, { preferences: { min_salary: 200, salary_currency: "NGN" } }), /different currency/);
  assert.match(held({}, { preferences: { visa_sponsorship: "Required" } }), /visa/);
  assert.match(held({}, { preferences: { excluded_keywords: ["figma"] } }), /excluded/);
  assert.match(jobReasons(null, context).join(), /no longer/);
});

test("never applies to the same employer twice", () => {
  const repeat = (extra) => jobReasons(job, { ...context, ...extra }).join();
  assert.match(repeat({ applications: [{ company: "ACME", status: "rejected" }] }), /already applied/);
  assert.equal(repeat({ applications: [{ company: "Acme", status: "saved" }] }), "");
  assert.match(repeat({ drafts: [{ id: "x", company: "Acme", status: "sending" }] }), /already applied/);
  assert.match(repeat({ drafts: [{ id: "x", company: "Other", status: "sent", apply_email: "Jobs@acme.ng" }] }), /this address/);
  assert.equal(repeat({ drafts: [{ id: "d1", company: "Acme", status: "sending" }], draftId: "d1" }), "");
});

test("holds an application that is unclear or unsupported", () => {
  assert.match(check({ match_score: 84 }).join(), /below your 85%/);
  assert.match(check({ match_score: undefined }).join(), /no match score/);
  assert.match(check({ apply_email: "other@acme.ng" }).join(), /does not match/);
  assert.match(check({ concerns: ["Visa not stated"] }).join(), /Visa/);
  assert.match(check({ requirements: ["State your expected salary"] }).join(), /asks for/);
  assert.match(check({ requirements: ["Portfolio link"] }).join(), /Portfolio/);
  assert.match(check({ tailored_resume: draft.tailored_resume.replace("Figma", "Figma, Kubernetes") }).join(), /Kubernetes/);
  assert.match(check({ cover_letter: "I raised sales by 73%." }).join(), /73/);
  assert.match(check({ cover_letter: "Dear [Hiring manager]" }).join(), /filling in/);
  assert.match(check({ cover_letter: "Hello 🎉" }).join(), /PDF/);
  assert.match(draftReasons(draft, { settings, job, sourceText: "" }).join(), /no longer available/);
});

test("spends AI only on roles that could be sent", () => {
  const jobs = [job, { ...job, id: "j2", company: "Kite" }, { ...job, id: "j3", title: "Accountant", company: "Books", description: "Email a@books.ng" }, { ...job, id: "j4", company: "Beta" }];
  assert.deepEqual(autoCandidates(jobs, { ...context, drafts: [{ id: "d", job_id: "j4", company: "Beta", job_title: "x", status: "skipped" }] }).map((item) => item.id), ["j1"]);
});

test("counts uncertain sends and respects the waiting time", () => {
  const recent = new Date(now - 1000).toISOString();
  const drafts = ["sent", "unconfirmed", "sending", "scheduled"].map((status) => ({ auto: true, status, claimed_at: recent }));
  assert.equal(autoSentSince([...drafts, { status: "sent", claimed_at: recent }, { auto: true, status: "sent", claimed_at: "2020" }], dayAgo(now)), 3);
  const at = (ms) => ({ send_after: new Date(now + ms).toISOString() });
  assert.deepEqual([timing(at(1000), now), timing(at(-1000), now), timing(at(-4 * 864e5), now), timing({}, now)], ["waiting", "due", "stale", "stale"]);
});
