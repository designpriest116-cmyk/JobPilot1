// Records an application that has just gone out: the tracker entry, its history, the letter
// and a follow-up reminder. `base44` must be the signed-in user's client.

import { NOT_SUBMITTED } from "@/lib/constants";

const asList = (result) => (Array.isArray(result) ? result : result?.items || []);
const FOLLOW_UP_MS = 7 * 24 * 60 * 60 * 1000;

export async function recordApplication(base44, draft, { letter, recruiterEmail, how }) {
  const now = new Date().toISOString();
  const followUp = new Date(Date.now() + FOLLOW_UP_MS).toISOString();
  const label = `${draft.job_title} at ${draft.company}`;

  const letterFields = {
    title: `${draft.job_title} — ${draft.company}`,
    job_id: draft.job_id || "",
    job_title: draft.job_title,
    company: draft.company,
    tone: "Professional",
    content: letter,
  };
  const savedLetter = draft.cover_letter_id
    ? await base44.entities.CoverLetter.update(draft.cover_letter_id, letterFields)
    : await base44.entities.CoverLetter.create(letterFields);

  const fields = {
    status: "applied",
    application_date: now,
    last_activity_date: now,
    next_follow_up_date: followUp,
    resume_id: draft.resume_id || "",
    resume_name: draft.resume_name ? `${draft.resume_name} (tailored)` : "",
    cover_letter_id: savedLetter?.id || draft.cover_letter_id || "",
    cover_letter_name: letterFields.title,
    ...(recruiterEmail ? { recruiter_email: recruiterEmail } : {}),
  };

  // A role the user had only saved or was preparing moves to "applied" instead of appearing twice.
  const tracked = asList(
    await base44.entities.Application.filter(
      { company: draft.company, job_title: draft.job_title, status: { $in: NOT_SUBMITTED } },
      { limit: 1 },
    ),
  )[0];

  let application;
  if (tracked) {
    await base44.entities.Application.update(tracked.id, fields);
    application = { ...tracked, ...fields };
  } else {
    const job = draft.job_id ? await base44.entities.Job.get(draft.job_id).catch(() => null) : null;
    application = await base44.entities.Application.create({
      company: draft.company,
      job_title: draft.job_title,
      job_url: draft.source_url || "",
      job_source: draft.source || "",
      job_description: job?.description || "",
      job_id: draft.job_id || "",
      location: draft.location || "",
      industry: job?.industry || "",
      application_deadline: job?.application_deadline || null,
      ...fields,
    });
  }

  await Promise.all([
    base44.entities.ApplicationDraft.update(draft.id, { application_id: application.id }),
    base44.entities.ApplicationActivity.create({
      application_id: application.id,
      type: tracked ? "status_change" : "created",
      description: `Applied for ${label}. ${how}`,
      ...(tracked ? { from_status: tracked.status, to_status: "applied" } : {}),
    }),
    base44.entities.Reminder.create({
      title: `Follow up with ${draft.company}`,
      type: "follow_up",
      due_date: followUp,
      application_id: application.id,
      application_label: label,
      notes: "Created when you applied from the apply queue.",
    }),
  ]);
  return application;
}
