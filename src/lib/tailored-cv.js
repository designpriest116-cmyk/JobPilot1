// The tailored CV is plain text the user can read and edit, and the PDF is drawn from
// exactly that text:
//   Name on the first line, contact details under it
//   ## Section
//   ### Job title | Employer | Dates
//   - bullet

const clean = (value) =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .replace(/^[#\-•\s]+/, "")
    .trim();
const list = (value) => (Array.isArray(value) ? value : []);

export function contactHeader(profile, resumeText = "") {
  const links = [
    ...new Set(String(resumeText).match(/(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in|github\.com|behance\.net|dribbble\.com)\/[\w\-./%]+/gi) || []),
  ].slice(0, 3);
  const contact = [profile?.email, profile?.phone, [profile?.city, profile?.country].filter(Boolean).join(", "), ...links]
    .map(clean)
    .filter(Boolean);
  return [clean(profile?.full_name), contact.join(" | ")].filter(Boolean).join("\n");
}

const entry = (item, bullets) => {
  const heading = [item?.title, item?.organisation, item?.dates]
    .map((part) => clean(part).replace(/\|/g, "/"))
    .filter(Boolean)
    .join(" | ");
  return [heading ? `### ${heading}` : "", ...list(bullets).map(clean).filter(Boolean).map((line) => `- ${line}`)].filter(Boolean);
};

export function tailoredCvToText(cv, header = "") {
  if (!cv || typeof cv !== "object") return "";
  const blocks = [];
  if (clean(cv.summary)) blocks.push(["## Summary", clean(cv.summary)]);
  const skills = list(cv.skills).map(clean).filter(Boolean);
  if (skills.length) blocks.push(["## Skills", skills.join(", ")]);
  const experience = list(cv.experience).flatMap((item) => entry(item, item?.bullets));
  if (experience.length) blocks.push(["## Experience", ...experience]);
  const education = list(cv.education).flatMap((item) => entry(item, item?.details));
  if (education.length) blocks.push(["## Education", ...education]);
  for (const section of list(cv.other_sections)) {
    const lines = list(section?.items).map(clean).filter(Boolean);
    if (clean(section?.title) && lines.length) blocks.push([`## ${clean(section.title)}`, ...lines.map((line) => `- ${line}`)]);
  }
  if (!blocks.length) return "";
  return [header, ...blocks.map((block) => block.join("\n"))].filter(Boolean).join("\n\n");
}

const fold = (value) =>
  String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#]+/gu, " ")
    .trim();

const numbersIn = (value) =>
  (String(value || "").match(/\d+(?:[.,]\d+)*/g) || []).map((number) => number.replace(/[,.](?=\d{3}\b)/g, ""));

// Compares the CV with the candidate's own material and lists what cannot be found there.
// It catches invented employers, titles, dates, skills and figures. It cannot judge wording,
// so it supports the user's review and does not replace it.
export function unsupportedClaims(cvText, sourceText) {
  const source = ` ${fold(sourceText)} `;
  const sourceNumbers = new Set(numbersIn(sourceText));
  const found = new Set();
  const check = (part) => {
    const value = clean(part);
    if (value && !source.includes(` ${fold(value)} `)) found.add(value);
  };

  let section = "";
  let body = false;
  for (const line of String(cvText || "").split("\n")) {
    if (line.startsWith("## ")) {
      section = fold(line.slice(3));
      body = true;
    } else if (!body) {
      continue; // name and contact details come from the profile, not from the AI
    } else if (line.startsWith("### ")) {
      line.slice(4).split("|").forEach(check);
    } else if (section === "skills") {
      line.split(",").forEach(check);
    } else {
      for (const number of numbersIn(line)) if (!sourceNumbers.has(number)) found.add(number);
    }
  }
  return [...found];
}

// "[Your phone number]" and similar left in a document would go straight to the employer.
export const placeholdersIn = (text) => [...new Set(String(text || "").match(/\[[^\]\n]{2,60}\]|\{\{[^}\n]+\}\}/g) || [])];

// Characters the embedded font has no drawing for, such as emoji, Arabic or Chinese.
export const unprintable = (text) => [
  ...new Set(
    String(text || "").match(
      /[^\n\r\t\u0020-\u058f\u1d00-\u1fff\u2000-\u206f\u2070-\u209f\u20a0-\u20bf\u2100-\u214f\u2212]/gu,
    ) || [],
  ),
];

// Figures in a letter that appear in neither the candidate's material nor the posting.
export function unsupportedNumbers(text, sourceText) {
  const known = new Set(numbersIn(sourceText));
  return [...new Set(numbersIn(text).filter((number) => !known.has(number)))];
}

// The name and contact lines at the top of the CV, reused as the letterhead.
export const headerOf = (cv) => String(cv || "").split(/\n\s*\n|\n## /)[0].trim();
