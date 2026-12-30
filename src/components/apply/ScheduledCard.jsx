import { useState } from "react";
import { Loader2 } from "lucide-react";

import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";

const when = (value) => new Date(value).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });

// An application that will go out by itself. It can be read here and stopped, but not edited:
// changing it means taking it back first, so nothing half-edited is ever sent.
export default function ScheduledCard({ draft, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const stop = async () => {
    setBusy(true);
    setProblem("");
    try {
      // Conditional, so it cannot undo a send that has already started.
      await base44.entities.ApplicationDraft.updateMany(
        { id: draft.id, status: "scheduled" },
        { $set: { status: "awaiting_approval", hold_reasons: ["You stopped it"] } },
      );
      await onChanged();
    } catch {
      setProblem("This could not be stopped. Please try again, or turn automatic sending off.");
      setBusy(false);
    }
  };

  return (
    <article className="rounded-xl border border-chart-4/40 bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wide text-chart-4">
            {Date.parse(draft.send_after) > Date.now() ? `Will be sent after ${when(draft.send_after)}` : "Will be sent shortly"}
          </p>
          <p className="mt-0.5 text-[13px] font-semibold leading-snug">{draft.job_title}</p>
          <p className="break-words text-[11.5px] text-muted-foreground">
            {draft.company} · {draft.apply_email} · {Math.round(draft.match_score)}% match
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={stop} disabled={busy}>
          {busy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
          Stop and review
        </Button>
      </div>
      <details className="mt-2 text-[11.5px]">
        <summary className="cursor-pointer font-semibold text-muted-foreground">Read what will be sent</summary>
        <p className="mt-2 font-semibold">{draft.email_subject}</p>
        <p className="mt-1 whitespace-pre-wrap leading-relaxed">{draft.cover_letter}</p>
        <p className="mt-3 font-semibold">CV</p>
        <p className="mt-1 whitespace-pre-wrap leading-relaxed">{draft.tailored_resume}</p>
      </details>
      {problem ? <p role="alert" className="mt-2 text-[12px] text-destructive">{problem}</p> : null}
    </article>
  );
}
