// Plain descriptions of a job and a candidate, used in prompts and checks on both sides.

export function salaryText(job) {
  if (!job.salary_min && !job.salary_max) return "";
  const format = (value) => Number(value).toLocaleString("en-US");
  const currency = job.salary_currency ? `${job.salary_currency} ` : "";
  if (job.salary_min && job.salary_max) return `${currency}${format(job.salary_min)} – ${format(job.salary_max)}`;
  return `${currency}${format(job.salary_min || job.salary_max)}`;
}

const MAX_PROFILE = 8000; // the most the AI functions accept

const historyText = (heading, entries, place) =>
  (entries || [])
    .filter((entry) => entry?.title || entry?.[place])
    .map((entry, index) =>
      [
        index === 0 ? `\n${heading}:` : "",
        `- ${[entry.title, entry[place], entry.dates].filter(Boolean).join(" | ")}`,
        entry.details ? `  ${entry.details}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    );

export function profileText(profile, preferences) {
  if (!profile) return "";
  const lines = [
    profile.full_name && `Name: ${profile.full_name}`,
    profile.current_title && `Current title: ${profile.current_title}`,
    profile.desired_title && `Desired title: ${profile.desired_title}`,
    profile.years_experience != null && `Years of experience: ${profile.years_experience}`,
    profile.career_level && `Career level: ${profile.career_level}`,
    profile.industry && `Industry: ${profile.industry}`,
    profile.employment_type && `Preferred employment type: ${profile.employment_type}`,
    profile.work_arrangement && `Preferred work arrangement: ${profile.work_arrangement}`,
    profile.preferred_locations?.length && `Preferred locations: ${profile.preferred_locations.join(", ")}`,
    profile.skills?.length && `Skills: ${profile.skills.join(", ")}`,
    profile.country && `Based in: ${[profile.city, profile.country].filter(Boolean).join(", ")}`,
    preferences?.min_salary && `Minimum salary: ${preferences.salary_currency || ""} ${preferences.min_salary}`,
    preferences?.visa_sponsorship && `Visa sponsorship: ${preferences.visa_sponsorship}`,
    preferences?.keywords?.length && `Keywords: ${preferences.keywords.join(", ")}`,
    ...historyText("Work history", profile.work_history, "employer"),
    ...historyText("Education", profile.education, "institution"),
  ];
  return lines.filter(Boolean).join("\n").slice(0, MAX_PROFILE);
}

export function jobPayload(job) {
  return {
    title: job.title || "",
    company: job.company || "",
    location: job.location || "",
    remoteType: job.remote_type || "",
    employmentType: job.employment_type || "",
    salary: salaryText(job),
    description: job.description || "",
  };
}
