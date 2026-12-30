import { toDateInput } from "./format.js";

export const DATE_FIELDS = [
  { value: "application_date", label: "Saved or applied" },
  { value: "application_deadline", label: "Deadline" },
  { value: "next_follow_up_date", label: "Follow-up" },
  { value: "interview_date", label: "Interview" },
];

// Keeps applications whose date falls between two days, both included. Either end may be empty.
export function withinDates(applications, field, from, to) {
  if (!field || (!from && !to)) return applications;
  return applications.filter((application) => {
    const day = toDateInput(application[field]);
    return day && (!from || day >= from) && (!to || day <= to);
  });
}
