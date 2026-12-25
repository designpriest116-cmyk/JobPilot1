// Daily reminder digest: the application follow-ups and reminders due today, sent as
// one in-app notification plus one email. It runs for the signed-in user on their own
// records, and never sends more than once a day.

const TZ_OFFSET_MS = 60 * 60 * 1000; // Africa/Lagos is UTC+1 all year, with no daylight saving.

const asList = (result) => (Array.isArray(result) ? result : result?.items || []);

// The calendar day a stored date belongs to, read in Africa/Lagos time.
export function lagosDay(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value || "").slice(0, 10);
  return new Date(date.getTime() + TZ_OFFSET_MS).toISOString().slice(0, 10);
}

export function todayWindow(now = new Date()) {
  const local = new Date(now.getTime() + TZ_OFFSET_MS);
  const startMs = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - TZ_OFFSET_MS;
  return {
    start: new Date(startMs).toISOString(),
    end: new Date(startMs + 24 * 60 * 60 * 1000).toISOString(),
    day: lagosDay(now),
  };
}

const applicationLabel = (application) => `${application.job_title} at ${application.company}`;

// `base44` must be the signed-in user's client, so the notification belongs to them.
export async function runDigestForUser(base44, user) {
  const { start, end, day } = todayWindow();

  // The digest notification of the day doubles as the guard against a second send.
  const alreadySent = asList(
    await base44.entities.Notification.filter(
      { type: "reminder_digest", created_date: { $gte: start, $lt: end } },
      { limit: 1 },
    ),
  );
  if (alreadySent.length) return { sent: false, total: 0 };

  const [applicationResult, reminderResult] = await Promise.all([
    base44.entities.Application.filter({ completed: { $ne: true } }, { limit: 200 }),
    base44.entities.Reminder.filter({ completed: { $ne: true } }, { limit: 200 }),
  ]);

  const followUps = asList(applicationResult).filter(
    (application) => application.next_follow_up_date && lagosDay(application.next_follow_up_date) === day,
  );
  const dueReminders = asList(reminderResult).filter(
    (reminder) => reminder.due_date && lagosDay(reminder.due_date) === day,
  );

  if (!followUps.length && !dueReminders.length) return { sent: false, total: 0 };

  const lines = [];
  if (followUps.length) {
    lines.push(`FOLLOW-UPS DUE TODAY (${followUps.length})`);
    followUps.forEach((application) => {
      lines.push(`- ${applicationLabel(application)}${application.recruiter_email ? ` · ${application.recruiter_email}` : ""}`);
    });
    lines.push("");
  }
  if (dueReminders.length) {
    lines.push(`REMINDERS DUE TODAY (${dueReminders.length})`);
    dueReminders.forEach((reminder) => {
      lines.push(`- ${reminder.title}${reminder.application_label ? ` — ${reminder.application_label}` : ""}`);
    });
    lines.push("");
  }

  const total = followUps.length + dueReminders.length;
  const notification = await base44.entities.Notification.create({
    title: `Today: ${total} ${total === 1 ? "task" : "tasks"} to handle`,
    message: [
      followUps.length ? `${followUps.length} follow-up${followUps.length === 1 ? "" : "s"}` : "",
      dueReminders.length ? `${dueReminders.length} reminder${dueReminders.length === 1 ? "" : "s"}` : "",
    ]
      .filter(Boolean)
      .join(" · "),
    link: dueReminders.length ? "/reminders" : `/applications/${followUps[0].id}`,
    type: "reminder_digest",
  });

  let emailed = false;
  try {
    await base44.asServiceRole.integrations.Core.SendEmail({
      to: user.email,
      subject: `JobPilot — ${total} ${total === 1 ? "task" : "tasks"} due today`,
      body: [
        `Good morning. Here is what needs you today, ${user.full_name || "there"}.`,
        "",
        ...lines,
        `Open JobPilot to handle them: ${notification.link}`,
      ].join("\n"),
    });
    emailed = true;
  } catch {
    /* the in-app notification is already saved; a refused email must not fail the run */
  }

  return { sent: true, total, emailed, link: notification.link };
}