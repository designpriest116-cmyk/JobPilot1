// Where jobs come from. Every source is a public feed or an API meant for this use; nothing
// here scrapes a job board. Shared by the app and the scheduled refresh, so it must stay
// plain JavaScript with no app imports.
import { findApplyEmail } from "./apply-email.js";

const HOUR = 60 * 60 * 1000;
const TIMEOUT_MS = 10000;
const MAX_JOBS = 400;
const MAX_DESCRIPTION = 8000;

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", bull: "•", hellip: "…", eacute: "é" };

const decodeEntities = (value) =>
  value.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]+));/gi, (whole, dec, hex, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? whole;
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

export function htmlToText(value) {
  let html = String(value || "");
  // Greenhouse sends its HTML escaped, so the tags only appear after one decode.
  if (!/<[a-z/]/i.test(html) && /&lt;\/?[a-z]/i.test(html)) html = decodeEntities(html);
  return decodeEntities(
    html
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<li\b[^>]*>/gi, "\n- ")
      .replace(/<br\s*\/?>|<\/(p|div|h[1-6]|ul|ol|tr|section)>/gi, "\n")
      .replace(/<\/?[a-z][^>]*>/gi, " "),
  )
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function employmentType(value) {
  const text = String((Array.isArray(value) ? value[0] : value) || "").toLowerCase().replace(/[_-]/g, " ");
  if (text.includes("part")) return "Part-time";
  if (text.includes("contract") || text.includes("temp")) return "Contract";
  if (/\bintern/.test(text)) return "Internship";
  if (text.includes("freelance")) return "Freelance";
  return "Full-time";
}

const isoDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : "";
};

const webUrl = (value) => {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
};

const arrangement = (hint, location) => {
  const text = `${hint || ""}`.toLowerCase().replace(/[^a-z]/g, "");
  if (text === "hybrid") return "Hybrid";
  if (text === "remote") return "Remote";
  if (text === "onsite") return "Onsite";
  if (/hybrid/i.test(location || "")) return "Hybrid";
  return /remote|anywhere/i.test(location || "") ? "Remote" : "";
};

const countryName = (code) => {
  try {
    return /^[a-z]{2}$/i.test(code || "") ? new Intl.DisplayNames(["en"], { type: "region" }).of(code.toUpperCase()) : "";
  } catch {
    return "";
  }
};

// ---------------------------------------------------------------------------
// Sources. `complete` means one answer lists every open role, so a role that has
// disappeared from it is closed. `hours` is how long an answer stays fresh.
// ---------------------------------------------------------------------------

const array = (value, name) => {
  if (!Array.isArray(value)) throw new Error(`${name} sent an unexpected answer`);
  return value;
};

const PROVIDERS = {
  remotive: {
    hours: 6,
    request: () => ["https://remotive.com/api/remote-jobs?limit=100"],
    map: (raw) =>
      array(raw?.jobs, "Remotive").map((job) => ({
        title: job.title,
        company: job.company_name,
        location: job.candidate_required_location || "Remote",
        remote_type: "Remote",
        employment_type: employmentType(job.job_type),
        html: job.description,
        source_url: job.url,
        company_logo_url: job.company_logo_url,
        date_posted: job.publication_date,
      })),
  },
  arbeitnow: {
    hours: 6,
    request: () => ["https://www.arbeitnow.com/api/job-board-api"],
    map: (raw) =>
      array(raw?.data, "Arbeitnow").map((job) => ({
        title: job.title,
        company: job.company_name,
        location: job.location,
        remote_type: job.remote ? "Remote" : "Onsite",
        employment_type: employmentType(job.job_types),
        html: job.description,
        source_url: job.url,
        date_posted: job.created_at ? job.created_at * 1000 : "",
      })),
  },
  remoteok: {
    hours: 6,
    request: () => ["https://remoteok.com/api"],
    map: (raw) =>
      array(raw, "RemoteOK")
        .filter((job) => job?.position)
        .map((job) => ({
          title: job.position,
          company: job.company,
          location: job.location || "Remote",
          remote_type: "Remote",
          employment_type: "Full-time",
          html: job.description,
          source_url: job.url || (job.slug ? `https://remoteok.com/remote-jobs/${job.slug}` : ""),
          company_logo_url: job.company_logo,
          date_posted: job.date,
        })),
  },
  greenhouse: {
    label: "Greenhouse",
    hours: 12,
    complete: true,
    request: ({ token }) => [`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`],
    map: (raw, source) =>
      array(raw?.jobs, "Greenhouse").map((job) => ({
        title: job.title,
        company: job.company_name || source.company,
        location: job.location?.name,
        remote_type: arrangement("", job.location?.name),
        employment_type: "",
        html: job.content,
        source_url: job.absolute_url,
        date_posted: job.first_published || job.updated_at,
      })),
  },
  lever: {
    label: "Lever",
    hours: 12,
    complete: true,
    request: ({ token, region }) => [
      `https://api.${region === "eu" ? "eu." : ""}lever.co/v0/postings/${encodeURIComponent(token)}?mode=json&limit=${MAX_JOBS}`,
    ],
    map: (raw, source) =>
      array(raw, "Lever").map((job) => ({
        title: job.text,
        company: source.company,
        location: (job.categories?.allLocations || []).join(", ") || job.categories?.location,
        country: countryName(job.country),
        remote_type: arrangement(job.workplaceType, job.categories?.location),
        employment_type: job.categories?.commitment ? employmentType(job.categories.commitment) : "",
        html: [
          job.description || job.descriptionPlain,
          ...(job.lists || []).map((list) => `<p>${list.text}</p><ul>${list.content}</ul>`),
          job.additional || job.additionalPlain,
        ].join("<br>"),
        salary: job.salaryRange,
        source_url: job.hostedUrl,
        date_posted: job.createdAt,
      })),
  },
  ashby: {
    label: "Ashby",
    hours: 12,
    complete: true,
    request: ({ token }) => [`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}`],
    map: (raw, source) =>
      array(raw?.jobs, "Ashby")
        .filter((job) => job.isListed !== false)
        .map((job) => ({
          title: job.title,
          company: source.company,
          location: job.location,
          // isRemote is also true for hybrid roles, so the workplace type decides when present.
          remote_type: arrangement(job.workplaceType || (job.isRemote ? "remote" : ""), job.location),
          employment_type: job.employmentType ? employmentType(job.employmentType) : "",
          html: job.descriptionHtml || job.descriptionPlain,
          source_url: job.jobUrl,
          date_posted: job.publishedAt,
        })),
  },
  // Keys are issued per country site and have a small request allowance, so each saved
  // search costs one request a day. Jooble only returns a short extract of each posting.
  jooble: {
    label: "Jooble",
    hours: 24,
    partial: true,
    request: ({ keywords, location }, { joobleKey, joobleHost }) => {
      if (!joobleKey) throw new Error("The JOOBLE_API_KEY secret is not set");
      const host = joobleHost || "jooble.org";
      if (!/^([a-z]{2}\.)?jooble\.org$/.test(host)) throw new Error("JOOBLE_HOST must look like ng.jooble.org");
      return [
        `https://${host}/api/${encodeURIComponent(joobleKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ keywords, location: location || "", page: 1, ResultOnPage: 100 }),
        },
      ];
    },
    map: (raw) =>
      array(raw?.jobs, "Jooble").map((job) => ({
        title: htmlToText(job.title),
        company: job.company,
        location: job.location,
        remote_type: arrangement("", job.location),
        employment_type: job.type ? employmentType(job.type) : "",
        html: job.snippet,
        source_url: job.link,
        date_posted: job.updated,
      })),
  },
};

export const PUBLIC_FEEDS = [
  { source_key: "remotive", provider: "remotive", company: "Remotive" },
  { source_key: "arbeitnow", provider: "arbeitnow", company: "Arbeitnow" },
  { source_key: "remoteok", provider: "remoteok", company: "RemoteOK" },
];

export const isComplete = (source) => Boolean(PROVIDERS[source.provider]?.complete);
export const isDue = (source, now = Date.now()) =>
  Boolean(PROVIDERS[source.provider]) &&
  now - (Date.parse(source.last_checked_at) || 0) >= PROVIDERS[source.provider].hours * HOUR;

export async function fetchSource(source, secrets = {}) {
  const provider = PROVIDERS[source.provider];
  if (!provider) throw new Error("Unknown job source");
  const name = provider.label || source.company;

  const [url, init = {}] = provider.request(source, secrets);
  let raw;
  try {
    const response = await fetch(url, {
      ...init,
      headers: { Accept: "application/json", "User-Agent": "JobPilot/1.0", ...init.headers },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw Object.assign(new Error(`${name} answered ${response.status}`), { status: response.status });
    raw = await response.json();
  } catch (error) {
    // A network error can quote the URL, and Jooble's URL holds the key.
    if (error?.status) throw error;
    throw new Error(`${name} could not be reached`);
  }

  const seen = new Set();
  return provider
    .map(raw, source)
    .map(({ html, salary, ...job }) => ({
      title: String(job.title || "").trim().slice(0, 300),
      company: String(job.company || "").trim().slice(0, 300),
      location: String(job.location || "").trim().slice(0, 300),
      country: job.country || "",
      description: htmlToText(html).slice(0, MAX_DESCRIPTION),
      apply_email: findApplyEmail(html),
      source: provider.label || source.company,
      source_url: webUrl(job.source_url),
      company_logo_url: webUrl(job.company_logo_url),
      date_posted: isoDate(job.date_posted),
      partial_description: Boolean(provider.partial),
      // Enum fields are left out when unknown, because an empty string is not a valid choice.
      ...(job.remote_type ? { remote_type: job.remote_type } : {}),
      ...(job.employment_type ? { employment_type: job.employment_type } : {}),
      ...(salary?.min && salary?.max
        ? { salary_min: Number(salary.min), salary_max: Number(salary.max), salary_currency: String(salary.currency || "") }
        : {}),
    }))
    .filter((job) => {
      if (!job.title || !job.company || !job.source_url || seen.has(job.source_url)) return false;
      seen.add(job.source_url);
      return true;
    })
    .sort((a, b) => b.date_posted.localeCompare(a.date_posted))
    .slice(0, MAX_JOBS);
}

// ---------------------------------------------------------------------------
// Company career pages
// ---------------------------------------------------------------------------

const BOARDS = [
  // Embedded boards name the company in ?for=, hosted ones in the path.
  { provider: "greenhouse", pattern: /(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/embed\/job_(?:board|app)[^"'\s<>]*?[?&;]for=([\w-]+)/i },
  { provider: "greenhouse", pattern: /(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/(?!embed\b)([\w-]+)/i },
  { provider: "greenhouse", pattern: /boards-api\.greenhouse\.io\/v1\/boards\/([\w-]+)/i },
  { provider: "lever", region: "eu", pattern: /(?:jobs\.eu\.lever\.co|api\.eu\.lever\.co\/v0\/postings)\/([\w.-]+)/i },
  { provider: "lever", pattern: /(?:jobs\.lever\.co|api\.lever\.co\/v0\/postings)\/([\w.-]+)/i },
  { provider: "ashby", pattern: /(?:jobs\.ashbyhq\.com|api\.ashbyhq\.com\/posting-api\/job-board)\/([\w.%-]+)/i },
];

const prettyName = (token) =>
  token
    .replace(/[-_]+/g, " ")
    .replace(/\b\p{Ll}/gu, (letter) => letter.toUpperCase())
    .trim();

// Works on a pasted link and on the HTML of a company's own careers page.
export function detectBoard(text) {
  for (const { provider, region = "", pattern } of BOARDS) {
    const match = String(text || "").match(pattern);
    if (!match) continue;
    let token = match[1];
    try {
      token = decodeURIComponent(token);
    } catch {
      continue;
    }
    if (!/^[\w][\w .&-]{0,79}$/.test(token)) continue;
    return {
      provider,
      region,
      token,
      source_key: `${provider}${region ? `-${region}` : ""}:${token.toLowerCase()}`,
      company: prettyName(token),
    };
  }
  return null;
}
