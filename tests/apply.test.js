import assert from "node:assert/strict";
import { test } from "node:test";

import { findApplyEmail, isEmail } from "../src/lib/apply-email.js";
import { buildMessage, sendMessage } from "../src/lib/gmail.server.js";
import { rankJob } from "../src/lib/job-ranking.js";
import { contactHeader, placeholdersIn, tailoredCvToText, unsupportedClaims } from "../src/lib/tailored-cv.js";

test("finds the hiring address, not a general or automated one", () => {
  assert.equal(findApplyEmail("Send your CV to jobs@acme.ng. Privacy: privacy@acme.ng"), "jobs@acme.ng");
  assert.equal(findApplyEmail('<a href="mailto:Careers@Acme.co.uk?subject=x">Apply</a>'), "careers@acme.co.uk");
  assert.equal(findApplyEmail("To apply, email ada [at] acme [dot] com"), "ada@acme.com");
  assert.equal(findApplyEmail("Apply on our site. Questions about cookies are answered there."), "");
  assert.equal(findApplyEmail("Apply: noreply@acme.com, jobs@example.com"), "");
  assert.equal(findApplyEmail("Our founder ada@acme.com started the firm in 2012."), "");
});

test("rejects addresses that could add recipients", () => {
  assert.ok(isEmail("jobs@acme.com"));
  for (const bad of ["a@b.com,c@d.com", "a@b.com\r\nBcc: c@d.com", "Name <a@b.com>", "a@b", ""]) assert.ok(!isEmail(bad), bad);
});

test("ranks relevant jobs first and drops excluded ones", () => {
  const profile = { desired_title: "Product Designer", skills: ["Figma", "C++"] };
  const good = rankJob({ title: "Product Designer", description: "Figma daily" }, profile, {});
  const poor = rankJob({ title: "Accountant", description: "Ledgers" }, profile, {});
  assert.ok(good.score > poor.score);
  assert.deepEqual(good.matched, ["Figma"]);
  assert.ok(rankJob({ title: "Designer", description: "crypto casino" }, profile, { excluded_keywords: ["casino"] }).excluded);
  assert.equal(rankJob({ title: "X" }, null, null).score, 0);
});

const SOURCE = "Ọlá Adé\nProduct Designer, Kite Studio, 2021 - 2024\nRaised sign-ups by 35% for 1,200 users. Figma, Research\nBSc, University of Lagos, 2020";

test("flags invented facts and accepts real ones", () => {
  const cv = (over = {}) =>
    tailoredCvToText(
      {
        summary: "Designer with 1200 users served.",
        skills: ["Figma", ...(over.skills || [])],
        experience: [{ title: "Product Designer", organisation: over.org || "Kite Studio", dates: "2021 - 2024", bullets: [over.bullet || "Raised sign-ups by 35%"] }],
        education: [{ title: "BSc", organisation: "University of Lagos", dates: "2020" }],
      },
      contactHeader({ full_name: "Ọlá Adé", phone: "+234 800 000" }),
    );
  assert.deepEqual(unsupportedClaims(cv(), SOURCE), []);
  assert.deepEqual(unsupportedClaims(cv({ org: "Google", skills: ["Kubernetes"], bullet: "Grew revenue 80%" }), SOURCE), ["Kubernetes", "Google", "80"]);
});

test("survives a malformed AI answer", () => {
  assert.equal(tailoredCvToText(null), "");
  assert.equal(tailoredCvToText({ skills: "x", experience: [null, {}], other_sections: [{}] }), "");
  assert.deepEqual(placeholdersIn("Dear team, call [Your Phone]"), ["[Your Phone]"]);
});

const decode = (value) => Buffer.from(value, "base64").toString("utf8");

test("builds a safe, correctly encoded email", () => {
  const pdf = Buffer.from("%PDF-1.4 test".repeat(20)).toString("base64");
  const raw = buildMessage({
    to: "jobs@acme.com\r\nBcc: evil@x.com",
    subject: "Application: Désigner ₦ Ọlá Adébáyọ̀ — Senior Product Designer at Acme",
    text: "Hello,\nỌlá ₦",
    attachments: [{ filename: 'Ọlá "CV"\r\n.pdf', base64: pdf }],
  });
  const head = raw.split("\r\n\r\n")[0];
  assert.ok(!/^bcc:/im.test(head));
  const words = [...head.matchAll(/=\?UTF-8\?B\?([^?]+)\?=/g)];
  assert.ok(words.every((word) => word[0].length <= 75));
  assert.equal(words.map((word) => decode(word[1])).join(""), "Application: Désigner ₦ Ọlá Adébáyọ̀ — Senior Product Designer at Acme");
  const [, body, file] = raw.split(/--jobpilot_\w+(?:--)?\r\n/);
  assert.equal(decode(body.split("\r\n\r\n")[1]), "Hello,\r\nỌlá ₦");
  assert.match(file, /filename="Ola CV .pdf"/);
  assert.equal(file.split("\r\n\r\n")[1].replace(/\s/g, ""), pdf);
});

test("separates not sent from maybe sent", async (t) => {
  const outcome = async (reply) => {
    t.mock.method(globalThis, "fetch", reply);
    return (await sendMessage("token", { to: "a@b.com", subject: "s", text: "t" })).outcome;
  };
  assert.equal(await outcome(async () => Response.json({ id: "1", threadId: "2" })), "sent");
  assert.equal(await outcome(async () => new Response("", { status: 401 })), "reconnect");
  assert.equal(await outcome(async () => new Response("ACCESS_TOKEN_SCOPE_INSUFFICIENT", { status: 403 })), "no_permission");
  assert.equal(await outcome(async () => new Response("", { status: 429 })), "rejected");
  assert.equal(await outcome(async () => new Response("", { status: 503 })), "unknown");
  assert.equal(await outcome(async () => { throw new Error("reset"); }), "unknown");
});
