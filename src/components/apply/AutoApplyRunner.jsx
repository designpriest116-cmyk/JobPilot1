import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { base44 } from "@/api/base44Client";
import { cvPdf, letterPdf } from "@/lib/application-pdf";
import { profileText } from "@/lib/application-text";
import { AUTO_DEFAULTS, autoCandidates, autoPreparedSince, autoSentSince, dayAgo, timing } from "@/lib/auto-apply";
import { draftsChanged, onSettingsChanged, settingsChanged } from "@/lib/auto-apply-events";
import { items } from "@/lib/db";
import { prepareDraft } from "@/lib/prepare-draft";
import { findWebJobs, prepareApplication, scheduleAutoApplication, sendAutoApplication } from "@/lib/server-fns";
import { headerOf } from "@/lib/tailored-cv";

const EVERY_MS = 60000;
const FIRST_MS = 3000;
// After a failed preparation, wait: retrying at once could use up AI generations.
const FAILED_KEY = "jobpilot_auto_apply_failed_at";
const SEARCH_CHECK_KEY = "jobpilot_web_search_checked_at";
const RETRY_MS = 6 * 60 * 60 * 1000;

const read = async (entity, options) => items(await base44.entities[entity].list(options));

// Works through automatic applications while JobPilot is open, one step a minute: it sends
// what is due, or else prepares the next role. The server applies every limit again.
export default function AutoApplyRunner() {
  const runPrepare = useServerFn(prepareApplication);
  const runSearch = useServerFn(findWebJobs);
  const runSchedule = useServerFn(scheduleAutoApplication);
  const runSend = useServerFn(sendAutoApplication);

  useEffect(() => {
    let stopped = false;
    let busy = false;

    const sendDue = async (drafts) => {
      const draft = drafts.find((item) => item.status === "scheduled" && timing(item) !== "waiting");
      if (!draft) return false;
      const [resumePdf, letterFile] = await Promise.all([
        cvPdf(draft.tailored_resume),
        letterPdf(draft.cover_letter, headerOf(draft.tailored_resume)),
      ]);
      if (stopped) return true;
      const { outcome } = await runSend({ data: { draftId: draft.id, resumePdf, letterPdf: letterFile } });
      if (outcome === "sent") toast.success(`Application sent automatically to ${draft.company}.`);
      if (outcome === "unknown") toast.message(`Check your apply queue: the email to ${draft.company} could not be confirmed.`);
      if (outcome === "held") toast.message(`Your application to ${draft.company} needs your check before it is sent.`);
      if (["reconnect", "no_permission", "rejected"].includes(outcome)) {
        toast.error("Automatic sending is off because Gmail did not accept the message.");
        settingsChanged();
      }
      draftsChanged();
      return true;
    };

    const prepareNext = async (drafts, settings) => {
      if (Date.now() - Number(localStorage.getItem(FAILED_KEY) || 0) < RETRY_MS) return;

      const [jobs, applications, resumes, profiles, preferenceList] = await Promise.all([
        read("Job", { limit: 200, sort: "-created_date" }),
        read("Application", { limit: 2000, sort: "-created_date" }),
        read("Resume", { limit: 50 }),
        read("UserProfile", { limit: 1 }),
        read("CareerPreferences", { limit: 1 }),
      ]);
      const resume = resumes.find((item) => item.is_default) || resumes[0];
      if (!resume?.text_content?.trim()) return;
      const profile = profiles[0] || null;
      const preferences = preferenceList[0] || null;
      const [job] = autoCandidates(jobs, { settings, profile, preferences, applications, drafts });
      if (stopped) return;
      if (!job) {
        // Nothing suitable in hand, so see whether a web search is due.
        if (Date.now() - Number(localStorage.getItem(SEARCH_CHECK_KEY) || 0) < RETRY_MS) return;
        localStorage.setItem(SEARCH_CHECK_KEY, String(Date.now()));
        const found = await runSearch({ data: { auto: true } });
        if (found.ids?.length) draftsChanged();
        return;
      }

      let draft;
      try {
        draft = await prepareDraft({ runPrepare, job, resume, profile, candidate: profileText(profile, preferences), auto: true });
      } catch (error) {
        localStorage.setItem(FAILED_KEY, String(Date.now()));
        toast.message("Automatic applying is taking a break.", { description: error?.message });
        return;
      }
      const { outcome } = await runSchedule({ data: { draftId: draft.id } });
      toast.message(
        outcome === "scheduled"
          ? `Application to ${job.company} is scheduled. You can still stop it in your apply queue.`
          : `An application to ${job.company} is ready for you to check.`,
      );
      draftsChanged();
    };

    const step = async () => {
      const settings = { ...AUTO_DEFAULTS, ...(await read("AutoApplySettings", { limit: 1, sort: "created_date" }))[0] };
      if (!settings.enabled || stopped) return;
      const drafts = await read("ApplicationDraft", { limit: 1000, sort: "-created_date" });
      const since = dayAgo();
      if (autoSentSince(drafts, since) < settings.daily_limit && (await sendDue(drafts))) return;
      // Preparing is held to the same daily number, which also caps the AI generations used.
      if (autoPreparedSince(drafts, since) < settings.daily_limit) await prepareNext(drafts, settings);
    };

    const tick = async () => {
      if (busy || stopped) return;
      busy = true;
      try {
        // One tab at a time. Without lock support the server's own checks still hold.
        if (navigator.locks) {
          await navigator.locks.request("jobpilot-auto-apply", { ifAvailable: true }, (lock) => (lock ? step() : undefined));
        } else {
          await step();
        }
      } catch {
        /* offline or a server hiccup: the next tick tries again */
      } finally {
        busy = false;
      }
    };

    const first = setTimeout(tick, FIRST_MS);
    const timer = setInterval(tick, EVERY_MS);
    const off = onSettingsChanged(tick);
    return () => {
      stopped = true;
      clearTimeout(first);
      clearInterval(timer);
      off();
    };
  }, [runPrepare, runSearch, runSchedule, runSend]);

  return null;
}
