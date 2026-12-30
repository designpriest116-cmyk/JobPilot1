import assert from "node:assert/strict";
import { test } from "node:test";

import "../extension/fill.js";
import { isExpired, siteStatus } from "../extension/rules.js";

const { classifyText, classifyFile } = globalThis.JobPilotFill;

test("recognises contact fields", () => {
  const cases = {
    "First Name *": "first", Surname: "last", "Full name ✱": "name", "Legal Name": "name", "E-mail address": "email", "Mobile number": "phone",
    "LinkedIn Profile": "linkedin", "GitHub URL": "github", "Portfolio link": "website", "Current location": "place", City: "city", Country: "country", "Cover letter": "letter",
  };
  for (const [label, kind] of Object.entries(cases)) assert.equal(classifyText(label), kind, label);
});

test("leaves questions and other people's details alone", () => {
  for (const label of ["Referral name", "Reference email", "Current company", "Username", "Preferred name", "Hiring manager name", "Expected salary", "Do you need visa sponsorship?", "Are you willing to relocate to this city?", "Country code", "Gender", "Date of birth", "Name of your university", "Why do you want to work here?", ""]) {
    assert.equal(classifyText(label), "", label);
  }
});

test("tells the CV from the letter and skips CV readers", () => {
  assert.equal(classifyFile("Attach resume"), "cvPdf");
  assert.equal(classifyFile("Attach Cover Letter cover_letter"), "letterPdf");
  assert.equal(classifyFile("Autofill from resume"), "");
  assert.equal(classifyFile("Transcript"), "");
});

test("knows which sites are safe to fill", () => {
  const status = (tab, posting = "https://jobs.lever.co/acme/1") => siteStatus(tab, posting).status;
  assert.equal(status("https://jobs.lever.co/acme/1/apply"), "ok");
  assert.equal(status("https://jobs.lever.co/other/1/apply"), "check");
  assert.equal(status("https://careers.acme.com/apply", "https://www.acme.com/jobs/1"), "ok");
  assert.equal(status("https://acme.com.evil.net/apply", "https://acme.com/jobs"), "check");
  assert.equal(status("https://ng.linkedin.com/jobs/1"), "forbidden");
  assert.equal(status("http://acme.com/"), "unsupported");
  assert.equal(status("chrome://extensions"), "unsupported");
  assert.ok(isExpired(undefined) && isExpired({ savedAt: Date.now() - 5 * 36e5 }) && !isExpired({ savedAt: Date.now() }));
});
