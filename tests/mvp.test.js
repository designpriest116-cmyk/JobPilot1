import assert from "node:assert/strict";
import { test } from "node:test";

import { withinDates } from "../src/lib/application-filter.js";
import { profileText } from "../src/lib/application-text.js";
import { cleanHistory } from "../src/lib/history.js";
import { pilotMetrics } from "../src/lib/pilot-metrics.js";
import { upcomingActions } from "../src/lib/upcoming.js";
import { RESUME_ACCEPT, uploadProblem } from "../src/lib/uploads.js";

const NOW = Date.parse("2026-12-30T12:00:00Z");
const ago = (days) => new Date(NOW - days * 864e5).toISOString();

test("filters by date, both ends included", () => {
  const rows = [{ d: "2026-12-01" }, { d: "2026-12-15" }, { d: null }, {}];
  assert.equal(withinDates(rows, "d", "2026-12-01", "2026-12-14").length, 1);
  assert.equal(withinDates(rows, "d", "2026-12-15", "").length, 1);
  assert.equal(withinDates(rows, "d", "", "2026-12-15").length, 2);
  assert.equal(withinDates(rows, "d", "", "").length, 4);
});

test("next actions mix reminders, open deadlines and checklist steps, soonest first", () => {
  const app = (id, extra) => ({ id, company: id, job_title: "Role", status: "saved", application_deadline: "2027-01-02", ...extra });
  const actions = upcomingActions(
    {
      reminders: [{ id: "r", title: "Call", type: "follow_up", due_date: "2027-01-03" }],
      applications: [app("A"), app("B", { status: "applied" }), app("C", { completed: true }), app("D", { application_deadline: "2026-11-01" })],
      checklist: [{ id: "c", label: "CV", due_date: "2027-01-01" }, { id: "x", label: "Done", due_date: "2027-01-01", done: true }, { id: "y", label: "No date" }],
    },
    NOW,
  );
  assert.deepEqual(actions.map((item) => item.id), ["c", "A-deadline", "r"]);
});

test("work history reaches the AI and never exceeds what it accepts", () => {
  const work_history = cleanHistory([{ title: " Officer ", employer: "Kite", dates: "2020", extra: 1 }, { details: "orphan" }, {}], "employer");
  assert.deepEqual(work_history, [{ title: "Officer", employer: "Kite", dates: "2020", details: "" }]);
  assert.match(profileText({ work_history }), /Work history:\n- Officer \| Kite \| 2020/);
  assert.ok(profileText({ work_history: Array(12).fill({ title: "T", details: "x".repeat(1000) }) }).length <= 8000);
  assert.equal(profileText({ skills: ["Figma"] }), "Skills: Figma");
});

test("explains why a file is refused", () => {
  const file = (name, size) => uploadProblem({ name, size }, RESUME_ACCEPT);
  assert.equal(file("CV.PDF", 1000), "");
  assert.match(file("cv.exe", 1000), /PDF, DOC or DOCX/);
  assert.match(file("cv.pdf", 11 * 1024 * 1024), /larger than 10 MB/);
  assert.match(file("cv.pdf", 0), /empty/);
});

test("pilot results", () => {
  const by = (id, days, extra) => ({ created_by_id: id, created_date: ago(days), ...extra });
  const metrics = pilotMetrics(
    {
      users: [{ id: "a", created_date: ago(30) }, { id: "b", created_date: ago(20) }, { id: "c", created_date: ago(2) }],
      profiles: [by("a", 30, { onboarding_completed: true }), by("b", 20, { onboarding_completed: false })],
      resumes: [by("a", 30)],
      applications: [by("a", 20, { status: "applied", resume_id: "r" }), by("a", 1, { status: "preparing" })],
      activities: [by("b", 10)],
      usage: [by("a", 1), by("a", 2), by("a", 60)],
      feedback: [{ rating: "good" }, { rating: "poor" }],
    },
    NOW,
  );
  assert.equal(metrics.activated, 1);
  assert.equal(metrics.activation, 33);
  assert.equal(metrics.activeThisWeek, 1);
  assert.equal(metrics.activeLastWeek, 1);
  assert.equal(metrics.completion, 50);
  assert.equal(metrics.withMaterials, 100);
  assert.equal(metrics.retention, 100); // a: day 10; b: day 10; c is too new to count
  assert.equal(metrics.quality, 50);
  assert.equal(metrics.generations, 2);
  assert.equal(pilotMetrics({}, NOW).activation, null);
});
