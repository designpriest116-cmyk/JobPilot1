import { useState } from "react";
import { ChevronDown } from "lucide-react";

import ApplicationReview from "@/components/apply/ApplicationReview";
import { cn } from "@/lib/utils";

export default function ApplyApprovalCard({ draft, ...review }) {
  const uncertain = draft.status !== "awaiting_approval";
  const [open, setOpen] = useState(uncertain);

  return (
    <article className="rounded-xl border border-brand-violet/40 bg-card p-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-start justify-between gap-3 text-left">
        <span className="min-w-0">
          <span className="block text-[10px] font-bold uppercase tracking-wide text-brand-violet">
            {uncertain ? "Needs your check" : "Waiting for your approval"}
          </span>
          <span className="mt-0.5 block text-[13px] font-semibold leading-snug">{draft.job_title}</span>
          <span className="block text-[11.5px] text-muted-foreground">
            {draft.company}
            {draft.location ? ` · ${draft.location}` : ""}
            {draft.apply_email ? ` · ${draft.apply_email}` : " · apply on the employer's site"}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-muted-foreground">
          {open ? "Close" : "Review"}
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
        </span>
      </button>
      {open ? (
        <div className="mt-4">
          <ApplicationReview key={draft.status} draft={draft} {...review} />
        </div>
      ) : null}
    </article>
  );
}
