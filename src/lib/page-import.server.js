// Reads one job page the user asked for. The link comes from a user, so the request is held
// to public https pages, bounded in time and size, and honours the site's robots.txt.
import { employmentType, htmlToText } from "../../base44/shared/job-sources.js";
import { findApplyEmail } from "../../base44/shared/apply-email.js";

const TIMEOUT_MS = 8000;
const MAX_BYTES = 3_000_000;
const MAX_REDIRECTS = 4;
const AGENT = "JobPilot";

// These sites' terms forbid automated reading, whatever their pages contain.
const FORBIDDEN = /(^|\.)(linkedin|indeed|glassdoor)\.[a-z.]+$/i;

// `gone` means there is no such page. `url` is the last address reached.
export class ImportError extends Error {
  constructor(message, { gone = false, url = "" } = {}) {
    super(message);
    this.gone = gone;
    this.url = url;
  }
}

export function checkUrl(value) {
  let url;
  try {
    url = new URL(String(value || "").trim());
  } catch {
    throw new ImportError("That does not look like a web link. Paste the full address, starting with https://", { gone: true });
  }
  const host = url.hostname.toLowerCase();
  const isPublic = /^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(host) && !/\.(local|localhost|internal|intranet|lan|home|corp|test|arpa)$/.test(host);
  if (url.protocol !== "https:" || url.port || url.username || url.password || !isPublic) {
    throw new ImportError("Only public https:// links can be read.", { gone: true });
  }
  if (FORBIDDEN.test(host)) {
    throw new ImportError("This site does not allow apps to read its pages. Copy the details in by hand, or look for the job on the company's own site.", { url: url.href });
  }
  return url;
}

async function readText(response) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    text += decoder.decode(value, { stream: true });
    if (size > MAX_BYTES) {
      await reader.cancel();
      return text;
    }
  }
}

const get = (url, signal) =>
  fetch(url, { redirect: "manual", signal, headers: { "User-Agent": `${AGENT}/1.0`, Accept: "text/html,text/plain;q=0.8" } });

// Longest matching rule wins, and Allow wins a tie, as in RFC 9309.
export function robotsAllow(robots, path) {
  const groups = [];
  let group = null;
  for (const line of String(robots || "").split(/\r?\n/)) {
    const match = line.replace(/#.*/, "").match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
    if (!match) continue;
    const key = match[1].toLowerCase();
    if (key === "user-agent") {
      if (!group || group.rules.length) groups.push((group = { agents: [], rules: [] }));
      group.agents.push(match[2].toLowerCase());
    } else if (group && (key === "allow" || key === "disallow")) {
      if (match[2]) group.rules.push({ allow: key === "allow", path: match[2] });
      else group.rules.push({ allow: true, path: "" });
    }
  }
  const named = groups.filter((item) => item.agents.includes(AGENT.toLowerCase()));
  const rules = (named.length ? named : groups.filter((item) => item.agents.includes("*"))).flatMap((item) => item.rules);

  let best = { allow: true, length: -1 };
  for (const rule of rules) {
    const end = rule.path.endsWith("$");
    const parts = (end ? rule.path.slice(0, -1) : rule.path).split("*").slice(0, 20);
    // Walks the wildcards by hand: turning a stranger's pattern into a regex invites slow matches.
    let at = 0;
    let ok = path.startsWith(parts[0]);
    at = parts[0].length;
    for (const [index, part] of parts.slice(1).entries()) {
      if (!ok) break;
      const last = index === parts.length - 2;
      const found = end && last ? path.lastIndexOf(part) : path.indexOf(part, at);
      ok = found >= at;
      at = found + part.length;
    }
    if (ok && end && at !== path.length) ok = false;
    const length = rule.path.length;
    if (ok && (length > best.length || (length === best.length && rule.allow))) best = { allow: rule.allow, length };
  }
  return best.allow;
}

export async function fetchPage(link) {
  let url = checkUrl(link);
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const robots = await get(new URL("/robots.txt", url), signal);
      const rules = robots.ok ? await readText(robots) : "";
      if (!robots.ok) await robots.body?.cancel();
      if (!robotsAllow(rules, url.pathname + url.search)) {
        throw new ImportError("This site asks apps not to read that page. Copy the details in by hand.", { url: url.href });
      }
      const response = await get(url, signal);
      if (response.status >= 300 && response.status < 400 && response.headers.get("location")) {
        await response.body?.cancel();
        url = checkUrl(new URL(response.headers.get("location"), url).href); // every hop is checked again
        continue;
      }
      if (!response.ok) {
        const gone = response.status === 404 || response.status === 410;
        throw new ImportError(`The site answered with an error (${response.status}). The job may have closed.`, { gone, url: url.href });
      }
      if (!/html/i.test(response.headers.get("content-type") || "")) throw new ImportError("That link is not a web page.", { gone: true });
      return { url: url.href, html: await readText(response) };
    }
  } catch (error) {
    if (error instanceof ImportError) throw error;
    throw new ImportError("That page could not be reached. Check the link and try again.", { gone: !signal.aborted, url: url.href });
  }
  throw new ImportError("That link redirects too many times.", { gone: true });
}

const list = (value) => (Array.isArray(value) ? value : value ? [value] : []);
const text = (value) => (typeof value === "string" || typeof value === "number" ? String(value).trim() : "");
const named = (value) => text(value) || text(value?.name);

// Employers publish this block (schema.org JobPosting) so that search engines can list the job.
export function parseJobPosting(html, pageUrl) {
  const found = [];
  const visit = (node, depth = 0) => {
    if (!node || typeof node !== "object" || depth > 6) return;
    if (Array.isArray(node)) node.forEach((item) => visit(item, depth + 1));
    else if (list(node["@type"]).some((type) => /(^|\/)JobPosting$/.test(String(type)))) found.push(node);
    else ["@graph", "mainEntity", "itemListElement", "item"].forEach((key) => visit(node[key], depth + 1));
  };
  for (const match of String(html || "").matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      visit(JSON.parse(match[1].replace(/^\s*<!--|-->\s*$/g, "")));
    } catch {
      /* one broken block must not hide a good one */
    }
  }
  const job = found[0];
  if (!job || !text(job.title)) return null;

  const places = list(job.jobLocation).map((place) => place?.address || {});
  const location = places
    .map((address) => (typeof address === "string" ? address : [text(address.addressLocality), text(address.addressRegion), named(address.addressCountry)].filter(Boolean).join(", ")))
    .filter(Boolean)
    .slice(0, 4)
    .join(" / ");
  const remote = /TELECOMMUTE/i.test(list(job.jobLocationType).join(" "));
  const allowed = list(job.applicantLocationRequirements).map(named).filter(Boolean).join(", ");

  const pay = job.baseSalary?.value;
  const low = Number(pay?.minValue ?? pay?.value);
  const high = Number(pay?.maxValue ?? pay?.value);
  // The app shows salaries without a period, so an hourly or daily figure would mislead.
  const showPay = low > 0 && high >= low && /^(YEAR|MONTH)$/i.test(text(pay?.unitText));
  const day = (value) => (/^\d{4}-\d{2}-\d{2}/.test(text(value)) ? text(value).slice(0, 10) : "");

  return {
    title: htmlToText(text(job.title)).slice(0, 300),
    company: htmlToText(named(job.hiringOrganization)).slice(0, 300),
    location: (location || (remote ? ["Remote", allowed].filter(Boolean).join(", ") : "")).slice(0, 300),
    country: named(places[0]?.addressCountry).slice(0, 100),
    ...(remote ? { remote_type: "Remote" } : location ? { remote_type: "Onsite" } : {}),
    employment_type: employmentType(job.employmentType),
    ...(showPay ? { salary_min: low, salary_max: high, salary_currency: text(job.baseSalary?.currency || job.salaryCurrency) } : {}),
    description: htmlToText(job.description).slice(0, 15000),
    apply_email: findApplyEmail(text(job.description)),
    source: new URL(pageUrl).hostname.replace(/^www\./, ""),
    source_url: pageUrl,
    date_posted: day(job.datePosted),
    application_deadline: day(job.validThrough),
  };
}
