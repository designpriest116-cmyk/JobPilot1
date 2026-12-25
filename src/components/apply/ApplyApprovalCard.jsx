import { useEffect, useState } from "react";
import { Check, ExternalLink, Loader2, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export default function ApplyApprovalCard({ draft, onApprove, onSkip, saving }) {
  const [letter, setLetter] = useState(draft.cover_letter || "");

  useEffect(() => {
    setLetter(draft.cover_letter || "");
  }, [draft.id, draft.cover_letter]);

  return (
    <article className="rounded-xl border border-brand-violet/40 bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wide text-brand-violet">Waiting for your approval</p>
          <p className="mt-0.5 text-[13px] font-semibold leading-snug">{draft.job_title}</p>
          <p className="text-[11.5px] text-muted-foreground">
            {draft.company}
            {draft.location ? ` · ${draft.location}` : ""}
          </p>
        </div>
        {draft.source_url ? (
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <a href={draft.source_url} target="_blank" rel="noreferrer">
              <ExternalLink className="h-3.5 w-3.5" /> Posting
            </a>
          </Button>
        ) : null}
      </div>

      {draft.summary ? <p className="mt-2 text-[11.5px] leading-relaxed text-muted-foreground">{draft.summary}</p> : null}

      <Textarea
        value={letter}
        onChange={(event) => setLetter(event.target.value)}
        className="mt-3 min-h-[170px] text-[12px] leading-relaxed"
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          onClick={() => onApprove(letter.trim())}
          disabled={saving || !letter.trim()}
          className="gap-1.5 bg-primary text-primary-foreground"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          Approve &amp; mark sent
        </Button>
        <Button size="sm" variant="ghost" onClick={onSkip} disabled={saving} className="gap-1.5 text-muted-foreground">
          <SkipForward className="h-3.5 w-3.5" /> Skip
        </Button>
        <span className="text-[10.5px] text-muted-foreground">
          Edit anything above first — JobPilot never sends an application you have not approved.
        </span>
      </div>
    </article>
  );
}