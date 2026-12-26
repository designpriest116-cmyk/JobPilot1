import { base44 } from "@/api/base44Client";
import { items } from "@/lib/db";

export function salaryText(job) {
  if (!job.salary_min && !job.salary_max) return "";
  const format = (value) => Number(value).toLocaleString("en-US");
  const currency = job.salary_currency ? `${job.salary_currency} ` : "";
  if (job.salary_min && job.salary_max) return `${currency}${format(job.salary_min)} – ${format(job.salary_max)}`;
  return `${currency}${format(job.salary_min || job.salary_max)}`;
}

export async function addJobToApplications(job) {
  const existing = items(
    await base44.entities.Application.filter({ company: job.company, job_title: job.title }, { limit: 1 }),
  );
  if (existing.length) return { duplicate: true, application: existing[0] };

  const application = await base44.entities.Application.create({
    company: job.company,
    job_title: job.title,
    job_url: job.source_url || "",
    job_source: job.source || "",
    job_description: job.description || "",
    job_id: job.id || "",
    application_date: new Date().toISOString(),
    status: "saved",
    salary: salaryText(job),
    location: job.location || "",
    industry: job.industry || "",
    last_activity_date: new Date().toISOString(),
  });

  await base44.entities.ApplicationActivity.create({
    application_id: application.id,
    type: "created",
    description: `Added ${job.title} at ${job.company} to the pipeline.`,
  });

  return { duplicate: false, application };
}

export async function logActivity(applicationId, type, description, extra = {}) {
  return base44.entities.ApplicationActivity.create({
    application_id: applicationId,
    type,
    description,
    ...extra,
  });
}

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
  ];
  return lines.filter(Boolean).join("\n");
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