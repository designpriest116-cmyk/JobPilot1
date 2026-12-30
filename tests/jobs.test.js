import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { refreshCatalog, storePostings } from "../base44/shared/job-catalog.js";
import { detectBoard, fetchSource, htmlToText, isDue } from "../base44/shared/job-sources.js";
import { rankJob } from "../src/lib/job-ranking.js";
import { checkUrl, fetchPage, parseJobPosting, robotsAllow } from "../src/lib/page-import.server.js";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});
const answer = (body) => {
  globalThis.fetch = async () => Response.json(body);
};

test("turns posting HTML into readable text", () => {
  assert.equal(htmlToText("<p>A &amp; B</p><ul><li>One</li><li>Two</li></ul><script>x()</script>"), "A & B\n\n- One\n- Two");
  assert.equal(htmlToText("&lt;p&gt;R&amp;amp;D&lt;/p&gt;&lt;p&gt;Pay &#8358;5m&lt;/p&gt;"), "R&D\nPay ₦5m");
  assert.equal(htmlToText("5 < 6 years"), "5 < 6 years");
});

test("recognises company boards from links and embeds", () => {
  const find = (text) => detectBoard(text)?.source_key;
  assert.equal(find("https://job-boards.greenhouse.io/acme/jobs/123"), "greenhouse:acme");
  assert.equal(find('<script src="https://boards.greenhouse.io/embed/job_board/js?for=acme"></script>'), "greenhouse:acme");
  assert.equal(find("https://jobs.lever.co/Acme-Labs/abc"), "lever:acme-labs");
  assert.equal(find("https://jobs.eu.lever.co/acme"), "lever-eu:acme");
  assert.equal(find("https://jobs.ashbyhq.com/Acme%20Labs?x=1"), "ashby:acme labs");
  assert.equal(find("https://jobs.ashbyhq.com/%2e%2e"), undefined);
  assert.equal(find("https://acme.com/careers"), undefined);
});

test("reads each company board format", async () => {
  answer({ jobs: [{ title: "Designer", company_name: "Acme", absolute_url: "https://a.co/1", location: { name: "Remote - Africa" }, content: "&lt;p&gt;Email your CV to jobs@acme.ng&lt;/p&gt;", updated_at: "2026-12-01T00:00:00Z" }] });
  const [greenhouse] = await fetchSource({ provider: "greenhouse", token: "acme", company: "acme" });
  assert.equal(greenhouse.remote_type, "Remote");
  assert.equal(greenhouse.apply_email, "jobs@acme.ng");
  assert.ok(!("employment_type" in greenhouse));

  answer([{ text: "Engineer", hostedUrl: "https://jobs.lever.co/a/1", country: "NG", workplaceType: "on-site", categories: { location: "Lagos", commitment: "Internship" }, description: "<p>Hi</p>", lists: [{ text: "You have", content: "<li>Go</li>" }], createdAt: 1764547200000 }]);
  const [lever] = await fetchSource({ provider: "lever", token: "a", company: "A" });
  assert.deepEqual([lever.country, lever.remote_type, lever.employment_type], ["Nigeria", "Onsite", "Internship"]);
  assert.match(lever.description, /You have\n+- Go/);

  answer({ jobs: [{ title: "PM", jobUrl: "https://jobs.ashbyhq.com/a/1", isRemote: true, workplaceType: "Hybrid", employmentType: "FullTime" }, { title: "Hidden", jobUrl: "https://x.co", isListed: false }] });
  const ashby = await fetchSource({ provider: "ashby", token: "a", company: "A" });
  assert.equal(ashby.length, 1);
  assert.equal(ashby[0].remote_type, "Hybrid");
});

test("drops unsafe links and never repeats the Jooble key in an error", async () => {
  answer({ jobs: [{ title: "X", company: "Y", link: "javascript:alert(1)" }, { title: "X", company: "Y", link: "https://jooble.org/1", snippet: "a <b>b</b>" }] });
  const jobs = await fetchSource({ provider: "jooble", keywords: "x" }, { joobleKey: "SECRET" });
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].partial_description, true);

  globalThis.fetch = async (url) => { throw new Error(`failed ${url}`); };
  await assert.rejects(fetchSource({ provider: "jooble", keywords: "x" }, { joobleKey: "SECRET" }), (error) => !error.message.includes("SECRET"));
});

test("only reads public https pages", () => {
  assert.equal(checkUrl("https://acme.com/jobs/1").hostname, "acme.com");
  for (const bad of ["http://acme.com", "https://127.0.0.1/", "https://2130706433/", "https://[::1]/", "https://localhost/", "https://db.internal/", "https://a.com:8080/", "https://u:p@a.com/", "https://www.linkedin.com/jobs/1", "https://ng.indeed.com/x", "file:///etc/passwd", "acme"]) {
    assert.throws(() => checkUrl(bad), undefined, bad);
  }
});

test("checks redirects and robots.txt before reading a page", async () => {
  const seen = [];
  const serve = (pages) => {
    globalThis.fetch = async (url) => {
      seen.push(String(url));
      return pages[String(url)]?.() || new Response("", { status: 404 });
    };
  };
  serve({ "https://a.com/x": () => new Response(null, { status: 302, headers: { location: "https://169.254.169.254/latest" } }) });
  await assert.rejects(fetchPage("https://a.com/x"), /public https/);
  assert.ok(!seen.some((url) => url.includes("169.254")));

  serve({ "https://a.com/robots.txt": () => new Response("User-agent: *\nDisallow: /jobs"), "https://a.com/jobs/1": () => new Response("no", { headers: { "content-type": "text/html" } }) });
  await assert.rejects(fetchPage("https://a.com/jobs/1"), /asks apps not to read/);

  assert.ok(robotsAllow("User-agent: *\nDisallow: /\nAllow: /jobs", "/jobs/1"));
  assert.ok(!robotsAllow("User-agent: *\nDisallow: /*.pdf$", "/a/b.pdf"));
  assert.ok(robotsAllow("User-agent: other\nDisallow: /", "/jobs"));
  assert.ok(robotsAllow("User-agent: *\nDisallow:", "/jobs"));
});

test("reads the job details a page publishes for search engines", () => {
  const block = (data) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
  const job = parseJobPosting(
    `<script type="application/ld+json">{broken</script>${block({ "@graph": [{ "@type": "WebSite" }, { "@type": "JobPosting", title: "Analyst &amp; Planner", hiringOrganization: { name: "Acme" }, employmentType: ["PART_TIME"], jobLocation: { address: { addressLocality: "Lagos", addressCountry: "Nigeria" } }, description: "<p>Send your CV to hr@acme.ng</p>", validThrough: "2027-01-31T00:00", baseSalary: { currency: "NGN", value: { minValue: 20, maxValue: 30, unitText: "HOUR" } } }] })}`,
    "https://www.acme.ng/jobs/1",
  );
  assert.equal(job.title, "Analyst & Planner");
  assert.equal(job.location, "Lagos, Nigeria");
  assert.deepEqual([job.employment_type, job.apply_email, job.application_deadline, job.source], ["Part-time", "hr@acme.ng", "2027-01-31", "acme.ng"]);
  assert.ok(!("salary_min" in job));
  assert.equal(parseJobPosting(block({ "@type": "Article" }), "https://a.com"), null);
});

test("only roles that share the user's title or skills are relevant", () => {
  const profile = { desired_title: "Product Designer", skills: ["Figma"], country: "Nigeria" };
  assert.ok(rankJob({ title: "Senior Designer" }, profile).relevant);
  assert.ok(!rankJob({ title: "Accountant", location: "Lagos, Nigeria" }, profile).relevant);
});

// A small in-memory stand-in for the service-role client.
function fakeService() {
  const tables = { JobSource: [], JobPosting: [] };
  let id = 0;
  const matches = (row, query) =>
    Object.entries(query).every(([key, want]) =>
      want?.$in ? want.$in.includes(row[key]) : want?.$lt ? row[key] < want.$lt : row[key] === want,
    );
  const entity = (rows) => ({
    list: async () => ({ items: rows.map((row) => ({ ...row })) }),
    filter: async (query) => ({ items: rows.filter((row) => matches(row, query)).map((row) => ({ ...row })) }),
    create: async (data) => { const row = { id: `r${(id += 1)}`, ...data }; rows.push(row); return { ...row }; },
    bulkCreate: async (list) => list.forEach((data) => rows.push({ id: `r${(id += 1)}`, ...data })),
    update: async (key, data) => Object.assign(rows.find((row) => row.id === key), data),
    updateMany: async (query, { $set }) => { const hit = rows.filter((row) => matches(row, query)); hit.forEach((row) => Object.assign(row, $set)); return { updated: hit.length }; },
    deleteMany: async (query) => { for (let i = rows.length - 1; i >= 0; i -= 1) if (matches(rows[i], query)) rows.splice(i, 1); },
  });
  return { tables, entities: { JobSource: entity(tables.JobSource), JobPosting: entity(tables.JobPosting) } };
}

test("refreshing twice, or at the same time, reads each source once", async () => {
  const service = fakeService();
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls += 1;
    if (String(url).includes("remoteok")) return new Response("", { status: 503 });
    if (String(url).includes("arbeitnow")) return Response.json({ data: [] });
    return Response.json({ jobs: [{ title: "T", company_name: "C", url: "https://r.co/1" }] });
  };
  await refreshCatalog(service);
  assert.equal(calls, 3);
  assert.equal(service.tables.JobPosting.length, 1);
  assert.match(service.tables.JobSource.find((source) => source.provider === "remoteok").last_error, /503/);
  assert.deepEqual(await refreshCatalog(service), { checked: 0, added: 0, failed: 0 });

  service.tables.JobSource.forEach((source) => { source.last_checked_at = "2020-01-01T00:00:00.000Z"; });
  await Promise.all([refreshCatalog(service), refreshCatalog(service)]);
  assert.equal(calls, 6);
  assert.equal(service.tables.JobPosting.length, 1);
  assert.ok(service.tables.JobSource.every((source) => !isDue(source)));
});

test("a role that leaves a company board is removed, but one that leaves a feed is kept", async () => {
  const service = fakeService();
  const jobs = [{ title: "A", source_url: "https://a.co/1" }, { title: "B", source_url: "https://a.co/2" }];
  for (const source of [{ provider: "lever", source_key: "lever:a" }, { provider: "remotive", source_key: "remotive" }]) {
    await storePostings(service, source, jobs);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await storePostings(service, source, jobs.slice(0, 1));
  }
  const count = (key) => service.tables.JobPosting.filter((posting) => posting.source_key === key).length;
  assert.equal(count("lever:a"), 1);
  assert.equal(count("remotive"), 2);
});
