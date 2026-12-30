// The server side of automatic sending. It re-reads everything and applies every rule itself,
// both when an application is scheduled and again at the moment it is sent.
import { profileText } from "@/lib/application-text";
import { AUTO_DEFAULTS, autoSentSince, dayAgo, draftReasons, jobReasons, timing } from "@/lib/auto-apply";

const asList = (result) => (Array.isArray(result) ? result : result?.items || []);

export async function readSettings(base44) {
  const record = asList(await base44.entities.AutoApplySettings.list({ limit: 1, sort: "created_date" }))[0];
  return { ...AUTO_DEFAULTS, ...record };
}

const readDrafts = async (base44) =>
  asList(await base44.entities.ApplicationDraft.list({ limit: 1000, sort: "-created_date" }));

export async function reviewDraft(base44, draft, settings) {
  const [job, resume, profiles, preferences, applications, drafts] = await Promise.all([
    draft.job_id ? base44.entities.Job.get(draft.job_id).catch(() => null) : null,
    draft.resume_id ? base44.entities.Resume.get(draft.resume_id).catch(() => null) : null,
    base44.entities.UserProfile.list({ limit: 1 }),
    base44.entities.CareerPreferences.list({ limit: 1 }),
    base44.entities.Application.list({ limit: 2000, fields: ["id", "company", "status"] }),
    readDrafts(base44),
  ]);
  const context = {
    settings,
    profile: asList(profiles)[0] || null,
    preferences: asList(preferences)[0] || null,
    applications: asList(applications),
    drafts,
    draftId: draft.id,
  };
  const text = resume?.text_content?.trim();
  const sourceText = text ? `${text}\n${profileText(context.profile, context.preferences)}` : "";
  return {
    reasons: [...jobReasons(job, context), ...draftReasons(draft, { settings, job, sourceText })],
    sentToday: autoSentSince(drafts, dayAgo()),
  };
}

// Puts a scheduled application back in the user's hands. Conditional, so it never disturbs
// one that was cancelled, edited or sent in the meantime.
export const hold = (base44, draft, reasons, from = "scheduled") =>
  base44.entities.ApplicationDraft.updateMany(
    { id: draft.id, status: from },
    { $set: { status: "awaiting_approval", hold_reasons: reasons.slice(0, 12).map((reason) => reason.slice(0, 300)) } },
  );

export async function scheduleDraft(base44, draft) {
  const settings = await readSettings(base44);
  if (!settings.enabled) return { outcome: "off" };
  if (!draft.auto || draft.status !== "awaiting_approval") return { outcome: "already_handled" };

  const { reasons } = await reviewDraft(base44, draft, settings);
  if (reasons.length) {
    await hold(base44, draft, reasons, "awaiting_approval");
    return { outcome: "held" };
  }
  const sendAfter = new Date(Date.now() + settings.delay_minutes * 60000).toISOString();
  const claim = await base44.entities.ApplicationDraft.updateMany(
    { id: draft.id, status: "awaiting_approval" },
    { $set: { status: "scheduled", send_after: sendAfter, hold_reasons: [] } },
  );
  if (claim?.updated !== 1) return { outcome: "already_handled" };
  await base44.entities.Notification.create({
    title: `Application to ${draft.company} is ready to send`,
    message: `${draft.job_title}. JobPilot sends it after your waiting time, unless you stop it.`,
    link: "/apply",
    type: "auto_apply",
  }).catch(() => {});
  return { outcome: "scheduled", sendAfter };
}

// Everything that must be true at the moment of sending. Returns "ready" or why not.
export async function checkBeforeSending(base44, draft) {
  const settings = await readSettings(base44);
  if (!settings.enabled) return "off";
  if (draft.status !== "scheduled" || !draft.auto) return "already_handled";
  const when = timing(draft);
  if (when === "waiting") return "waiting";
  if (when === "stale") {
    await hold(base44, draft, ["It waited more than 3 days, so check the job is still open"]);
    return "held";
  }
  const { reasons, sentToday } = await reviewDraft(base44, draft, settings);
  if (reasons.length) {
    await hold(base44, draft, reasons);
    return "held";
  }
  return sentToday >= settings.daily_limit ? "limit" : "ready";
}

// Two devices can pass the check above together, so look again once the draft is claimed and
// step back if the limit, the one-per-company rule or the switch now says no.
export async function stillAllowed(base44, draft) {
  const settings = await readSettings(base44);
  if (!settings.enabled) return false;
  const { reasons, sentToday } = await reviewDraft(base44, draft, settings);
  return !reasons.length && sentToday <= settings.daily_limit;
}

export async function saveSettings(base44, values) {
  const records = asList(await base44.entities.AutoApplySettings.list({ limit: 1, sort: "created_date" }));
  const saved = records[0]
    ? await base44.entities.AutoApplySettings.update(records[0].id, values)
    : await base44.entities.AutoApplySettings.create({ ...AUTO_DEFAULTS, ...values });
  if (values.enabled === false) {
    await base44.entities.ApplicationDraft.updateMany(
      { status: "scheduled" },
      { $set: { status: "awaiting_approval", hold_reasons: [values.paused_reason || "You turned automatic sending off"] } },
    );
  }
  return { ...AUTO_DEFAULTS, ...saved };
}
