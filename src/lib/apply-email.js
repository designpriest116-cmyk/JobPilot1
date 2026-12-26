// Finds the address a posting asks candidates to write to. Deterministic on purpose:
// a posting is untrusted text, so no AI output ever chooses who an application goes to,
// and the user still sees and confirms the address before anything is sent.

const EMAIL = /[a-z0-9][a-z0-9._%+-]*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}/gi;
const VALID = /^[a-z0-9][a-z0-9._%+-]*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$/i;

const NEVER = /^(no-?reply|do-?not-?reply|privacy|dpo|gdpr|legal|abuse|unsubscribe|webmaster|postmaster|accommodations?|accessibility|press|sales|billing|support)\b/i;
const PLACEHOLDER = /@(example|domain|email|yourcompany|company)\.(com|org|net)$/i;
const FILE = /\.(png|jpe?g|gif|svg|webp|css|js)$/i;
const HIRING = /(career|job|recruit|talent|hiring|hire|apply|application|resume|cv|people|hr\b|humanresources|vacanc)/i;
const APPLY_CONTEXT = /(apply|application|send|submit|forward|email|resume|résumé|\bcv\b|cover letter)/i;

export const isEmail = (value) => VALID.test(String(value || "").trim()) && String(value).trim().length <= 254;

export function findApplyEmail(raw) {
  const text = String(raw || "")
    .replace(/&#0*64;|&commat;|&#x40;/gi, "@")
    .replace(/\s*[[(]\s*at\s*[\])]\s*/gi, "@")
    .replace(/\s*[[(]\s*dot\s*[\])]\s*/gi, ".");

  let best = null;
  for (const match of text.matchAll(EMAIL)) {
    const email = match[0].toLowerCase();
    if (!isEmail(email) || NEVER.test(email) || PLACEHOLDER.test(email) || FILE.test(email)) continue;
    const before = text.slice(Math.max(0, match.index - 140), match.index);
    const score = (HIRING.test(email.split("@")[0]) ? 2 : 0) + (APPLY_CONTEXT.test(before) ? 1 : 0);
    // An address nobody ties to applying is more likely a general contact than a hiring inbox.
    if (score > 0 && (!best || score > best.score)) best = { email, score };
  }
  return best?.email || "";
}
