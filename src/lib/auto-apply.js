// Decides whether an application may go out without the user reading it first. Every rule
// errs towards asking: anything unclear is held for the user, with the reason shown.
import { findApplyEmail, isEmail } from "./apply-email.js";
import { isSubmitted } from "./constants.js";
import { rankJob } from "./job-ranking.js";
import { WEB_FEATURE } from "./web-search.js";
import { placeholdersIn, unprintable, unsupportedClaims, unsupportedNumbers } from "./tailored-cv.js";

const DAY = 24 * 60 * 60 * 1000;

export const AUTO_DEFAULTS = { enabled: false, min_score: 85, daily_limit: 3, delay_minutes: 60, blocked_companies: [] };
export const MIN_SCORES = [75, 80, 85, 90, 95];
export const DAILY_LIMITS = [1, 2, 3, 5, 10];
export const DELAYS = [
  { value: 15, label: "15 minutes" },
  { value: 60, label: "1 hour" },
  { value: 240, label: "4 hours" },
  { value: 1440, label: "1 day" },
];

const MAX_JOB_AGE = 30 * DAY;
const MIN_FIT = 40; // the free word match a role needs before an AI generation is spent on it
const STALE = 3 * DAY;

const FREE_MAIL = /@(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|aol|icloud|me|proton|protonmail|gmx|mail|zoho|yandex)\.[a-z.]+$/i;

const fold = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const companyKey = (value) =>
  fold(value)
    .replace(/\b(inc|incorporated|ltd|limited|llc|plc|gmbh|corp|corporation|co|company|group|nigeria)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim() || fold(value);

const sameCompany = (a, b) => Boolean(companyKey(a)) && companyKey(a) === companyKey(b);
const isBlocked = (company, blocked) =>
  (blocked || []).some((name) => fold(name) && ` ${fold(company)} `.includes(` ${fold(name)} `));

const SENT = new Set(["sending", "unconfirmed", "sent"]);

export const dayAgo = (now = Date.now()) => new Date(now - DAY).toISOString();
// Automatic sends in the last 24 hours, including any whose result is still unclear.
export const autoSentSince = (drafts, since) =>
  drafts.filter((draft) => draft.auto && SENT.has(draft.status) && (draft.claimed_at || "") >= since).length;
export const autoPreparedSince = (drafts, since) =>
  drafts.filter((draft) => draft.auto && (draft.created_date || "") >= since).length;

// Rules about the role itself. They run before any AI is used, and again before sending.
export function jobReasons(job, { settings, profile, preferences, applications = [], drafts = [], draftId = "", now = Date.now() }) {
  if (!job) return ["The job listing is no longer in your jobs"];
  const reasons = [];
  const email = String(job.apply_email || findApplyEmail(job.description)).toLowerCase();

  if (job.is_demo) reasons.push("This is a demo listing");
  if (job.partial_description) reasons.push("Only an extract of the job description is available");
  if (!isEmail(email)) reasons.push("The posting gives no application email");
  else if (FREE_MAIL.test(email)) reasons.push("The application email is a personal address, which is common in job scams");
  if (isBlocked(job.company, settings?.blocked_companies)) reasons.push("This company is on your blocked list");
  if (rankJob(job, profile, preferences).excluded) reasons.push("The posting contains one of your excluded keywords");

  const deadline = Date.parse(job.application_deadline || "");
  if (deadline && deadline + DAY < now) reasons.push("The application deadline has passed");
  const posted = Date.parse(job.date_posted || "");
  if (posted && now - posted > MAX_JOB_AGE) reasons.push("The posting is more than 30 days old");

  const minimum = Number(preferences?.min_salary) || 0;
  const offered = Number(job.salary_max || job.salary_min) || 0;
  if (minimum && offered) {
    if (!job.salary_currency || !preferences.salary_currency || job.salary_currency !== preferences.salary_currency) {
      reasons.push("The salary is in a different currency from your minimum");
    } else if (offered < minimum) reasons.push("The salary is below your minimum");
  }
  if (preferences?.visa_sponsorship === "Required" && !/sponsor/i.test(job.description || "")) {
    reasons.push("You need visa sponsorship and the posting does not mention it");
  }

  const others = drafts.filter((draft) => draft.id !== draftId && SENT.has(draft.status));
  if (
    applications.some((item) => isSubmitted(item.status) && sameCompany(item.company, job.company)) ||
    others.some((draft) => sameCompany(draft.company, job.company))
  ) {
    reasons.push("You have already applied to this company");
  } else if (others.some((draft) => email && String(draft.apply_email || "").toLowerCase() === email)) {
    reasons.push("You have already sent an application to this address");
  }
  return reasons;
}

// The roles worth an AI generation, best first.
export function autoCandidates(jobs, context) {
  const handled = [...(context.applications || []).filter((item) => isSubmitted(item.status)), ...(context.drafts || [])];
  const ids = new Set(handled.map((item) => item.job_id).filter(Boolean));
  const role = (company, title) => `${companyKey(company)}|${fold(title)}`;
  const roles = new Set(handled.map((item) => role(item.company, item.job_title)));
  return jobs
    .filter((job) => !ids.has(job.id) && !roles.has(role(job.company, job.title)))
    .map((job) => ({ job, fit: rankJob(job, context.profile, context.preferences) }))
    .filter(({ job, fit }) => fit.score >= MIN_FIT && !jobReasons(job, context).length)
    .sort((a, b) => b.fit.score - a.fit.score)
    .map(({ job }) => job);
}

// A posting that asks only for a CV and a letter leaves nothing over once these words are gone.
const PLAIN_WORDS = new Set(
  "a an the and or of in to by via with as for your you their applicants candidates must should please send submit attach include provide email apply cv resume curriculum vitae cover letter application motivation updated current detailed tailored pdf format copy".split(" "),
);
const asksForMore = (requirement) =>
  fold(String(requirement || "").replace(/[^\s@]+@[^\s@]+/g, " "))
    .split(" ")
    .filter(Boolean)
    .some((word) => !PLAIN_WORDS.has(word));

// Rules about the finished application.
export function draftReasons(draft, { settings, job, sourceText }) {
  const reasons = [];
  const score = Number(draft.match_score);
  if (draft.match_score == null || !Number.isFinite(score)) reasons.push("There is no match score");
  else if (score < settings.min_score) reasons.push(`The match score is ${Math.round(score)}%, below your ${settings.min_score}%`);

  const posted = String(job?.apply_email || findApplyEmail(job?.description)).toLowerCase();
  if (!isEmail(draft.apply_email) || String(draft.apply_email).toLowerCase() !== posted) {
    reasons.push("The address does not match the one in the posting");
  }
  (draft.concerns || []).forEach((concern) => reasons.push(String(concern)));
  (draft.requirements || []).filter(asksForMore).forEach((item) => reasons.push(`The employer asks for: ${item}`));

  if (job?.found_by === WEB_FEATURE) {
    reasons.push("JobPilot found this job on the web, so check the employer is genuine before you send it");
  }

  if (!draft.tailored_resume?.trim() || !draft.cover_letter?.trim() || !draft.email_subject?.trim()) {
    reasons.push("Part of the application is missing");
  }
  if (!sourceText?.trim()) reasons.push("The résumé it was made from is no longer available");
  const claims = [
    ...unsupportedClaims(draft.tailored_resume, sourceText),
    ...unsupportedNumbers(draft.cover_letter, `${sourceText}\n${job?.title}\n${job?.description}`),
  ];
  if (claims.length) reasons.push(`Not found in your résumé or profile: ${[...new Set(claims)].slice(0, 6).join(", ")}`);
  const everything = `${draft.tailored_resume}\n${draft.cover_letter}\n${draft.email_subject}`;
  if (placeholdersIn(everything).length) reasons.push("Some text still needs filling in");
  if (unprintable(everything).length) reasons.push("Some characters cannot be shown in the PDF");
  return reasons;
}

export function timing(draft, now = Date.now()) {
  const due = Date.parse(draft.send_after || "");
  if (!due) return "stale";
  if (now < due) return "waiting";
  return now - due > STALE ? "stale" : "due";
}
