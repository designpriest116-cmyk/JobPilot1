import { base44 } from "@/api/base44Client";
import { salaryText } from "@/lib/application-text";
import { items } from "@/lib/db";

export { jobPayload, profileText, salaryText } from "@/lib/application-text";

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
