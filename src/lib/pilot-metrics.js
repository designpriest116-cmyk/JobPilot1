import { isSubmitted } from "./constants.js";

const DAY = 24 * 60 * 60 * 1000;
const time = (record) => new Date(record.created_date).getTime();
const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : null);

// The pilot measures named in the product requirements, worked out from ordinary records.
export function pilotMetrics(data, now = Date.now()) {
  const { users = [], profiles = [], resumes = [], applications = [], activities = [], usage = [], feedback = [] } = data;
  const owners = (records) => new Set(records.map((record) => record.created_by_id));
  const month = usage.filter((record) => time(record) > now - 30 * DAY);

  // Activated: finished the profile, and added a résumé and a first job.
  const [withProfile, withResume, withJob] = [
    owners(profiles.filter((profile) => profile.onboarding_completed)),
    owners(resumes),
    owners(applications),
  ];
  const activated = users.filter(({ id }) => withProfile.has(id) && withResume.has(id) && withJob.has(id));

  const work = [...applications, ...activities];
  const activeBetween = (from, to) => owners(work.filter((record) => time(record) > from && time(record) <= to)).size;

  // Came back: used JobPilot in the second week after joining. Only people that old count.
  const everything = [...work, ...usage, ...resumes];
  const seasoned = users.filter((user) => time(user) <= now - 14 * DAY);
  const returned = seasoned.filter((user) =>
    everything.some(
      (record) =>
        record.created_by_id === user.id && time(record) > time(user) + 7 * DAY && time(record) <= time(user) + 14 * DAY,
    ),
  );

  const submitted = applications.filter((application) => isSubmitted(application.status));
  const good = feedback.filter((record) => record.rating === "good").length;
  const aiUsers = owners(month).size;

  return {
    users: users.length,
    activated: activated.length,
    activation: percent(activated.length, users.length),
    activeThisWeek: activeBetween(now - 7 * DAY, now),
    activeLastWeek: activeBetween(now - 14 * DAY, now - 7 * DAY),
    applications: applications.length,
    submitted: submitted.length,
    completion: percent(submitted.length, applications.length),
    withMaterials: percent(
      submitted.filter((application) => application.resume_id || application.cover_letter_id).length,
      submitted.length,
    ),
    seasoned: seasoned.length,
    retention: percent(returned.length, seasoned.length),
    ratings: feedback.length,
    quality: percent(good, feedback.length),
    generations: month.length,
    perAiUser: aiUsers ? Math.round((month.length / aiUsers) * 10) / 10 : 0,
  };
}
