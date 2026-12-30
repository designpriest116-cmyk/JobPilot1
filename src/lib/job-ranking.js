// A free, instant ordering of the apply queue. It only compares words, so it costs no AI
// generation; the real match score is produced when an application is prepared.

export const fold = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim();

const contains = (haystack, phrase) => Boolean(phrase) && ` ${haystack} `.includes(` ${phrase} `);

const unique = (values) => [...new Set(values.map((value) => String(value || "").trim()).filter(Boolean))];

export function rankJob(job, profile, preferences) {
  const title = fold(job?.title);
  const everything = `${title} ${fold(job?.description)}`;

  if ((preferences?.excluded_keywords || []).some((word) => contains(everything, fold(word)))) {
    return { score: 0, matched: [], excluded: true, relevant: false };
  }

  const titleWords = unique(
    `${fold(profile?.desired_title)} ${fold(profile?.current_title)}`.split(" ").filter((word) => word.length > 2),
  );
  const titleHits = titleWords.filter((word) => contains(title, word)).length;

  const terms = unique([...(profile?.skills || []), ...(preferences?.keywords || [])]);
  const matched = terms.filter((term) => contains(everything, fold(term)));

  let score = 0;
  if (titleWords.length) score += 45 * (titleHits / titleWords.length);
  if (terms.length) score += 40 * Math.min(1, matched.length / Math.min(terms.length, 6));
  if (profile?.work_arrangement && (profile.work_arrangement === "Flexible" || profile.work_arrangement === job?.remote_type)) {
    score += 8;
  }
  const place = fold(`${job?.location} ${job?.country}`);
  if ([...(profile?.preferred_locations || []), profile?.country].some((item) => contains(place, fold(item)))) score += 7;

  // Location and work style alone never make a role relevant. With nothing to compare, any role may be.
  const relevant = titleHits > 0 || matched.length > 0 || (!titleWords.length && !terms.length);
  return { score: Math.round(score), matched, excluded: false, relevant };
}
