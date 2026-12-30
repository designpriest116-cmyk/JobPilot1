// Where the extension may fill a form. Kept apart from the popup so it can be tested.

export const MAX_AGE_MS = 4 * 60 * 60 * 1000;

const FORBIDDEN = /(^|\.)(linkedin|indeed|glassdoor)\.[a-z.]+$/;
const BOARDS = /(^|\.)(greenhouse\.io|lever\.co|ashbyhq\.com)$/;

const host = (value) => {
  try {
    return new URL(value).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
};

//   ok | check | forbidden | unsupported
export function siteStatus(tabUrl, postingUrl) {
  if (!/^https:\/\//i.test(tabUrl || "")) return { status: "unsupported", host: "" };
  const here = host(tabUrl);
  if (FORBIDDEN.test(here)) return { status: "forbidden", host: here };
  const posting = host(postingUrl);
  const same = here === posting || here.endsWith(`.${posting}`) || posting.endsWith(`.${here}`);
  // A shared job board hosts every company, so the company in the address has to match too.
  if (same && BOARDS.test(here)) {
    const company = (url) => new URL(url).pathname.split("/")[1]?.toLowerCase();
    return { status: company(tabUrl) === company(postingUrl) ? "ok" : "check", host: here };
  }
  return { status: same ? "ok" : "check", host: here };
}

export const isExpired = (pack, now = Date.now()) => !pack?.savedAt || now - pack.savedAt > MAX_AGE_MS;
