import { base44 } from "@/api/base44Client";
import { salaryText } from "@/lib/application-text";
import { isSubmitted, STATUS_META } from "@/lib/constants";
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
    application_deadline: job.application_deadline || null,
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

// Moves an application to another stage and keeps the change in its history. Returns the
// fields that changed.
export async function changeApplicationStatus(application, status) {
  const now = new Date().toISOString();
  const changes = {
    status,
    last_activity_date: now,
    // Until now the date was only when the role was saved.
    ...(status === "applied" && !isSubmitted(application.status) ? { application_date: now } : {}),
  };
  await base44.entities.Application.update(application.id, changes);
  await logStatusChange(application, status);
  return changes;
}

export const logStatusChange = (application, status) =>
  logActivity(
    application.id,
    "status_change",
    `Status changed from ${STATUS_META[application.status]?.label || "no status"} to ${STATUS_META[status].label}.`,
    { from_status: application.status, to_status: status },
  );

// Removes an application with everything that belongs only to it.
export async function deleteApplicationRecords(id) {
  for (const entity of ["ChecklistItem", "Reminder", "ApplicationDocument", "ApplicationActivity"]) {
    await base44.entities[entity].deleteMany({ application_id: id });
  }
  await base44.entities.Application.delete(id);
}
