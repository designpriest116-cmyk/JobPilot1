import { NOT_SUBMITTED, REMINDER_TYPES } from "./constants.js";
import { toDate } from "./format.js";

const DAY = 24 * 60 * 60 * 1000;
const roleOf = (application) => `${application.job_title} at ${application.company}`;

// Everything with a date that still needs the user, soonest first: reminders, deadlines of
// roles not applied to yet, and checklist steps.
export function upcomingActions({ reminders = [], applications = [], checklist = [] }, now = Date.now()) {
  const deadlines = applications.filter(
    (item) =>
      item.application_deadline &&
      !item.completed &&
      NOT_SUBMITTED.includes(item.status) &&
      toDate(item.application_deadline) > now - 7 * DAY, // long gone, nothing left to do
  );
  return [
    ...reminders.map((item) => ({
      id: item.id,
      title: item.title,
      kind: REMINDER_TYPES.find((type) => type.value === item.type)?.label || "Reminder",
      about: item.application_label,
      due: item.due_date,
      applicationId: item.application_id,
    })),
    ...deadlines.map((item) => ({
      id: `${item.id}-deadline`,
      title: `Apply to ${item.company}`,
      kind: "Application deadline",
      about: roleOf(item),
      due: item.application_deadline,
      applicationId: item.id,
    })),
    ...checklist
      .filter((item) => item.due_date && !item.done)
      .map((item) => ({
        id: item.id,
        title: item.label,
        kind: "Checklist",
        about: item.application_label,
        due: item.due_date,
        applicationId: item.application_id,
      })),
  ].sort((a, b) => toDate(a.due) - toDate(b.due));
}
