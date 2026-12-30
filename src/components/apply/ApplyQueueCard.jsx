import { Link } from "@tanstack/react-router";
import { ExternalLink, FileText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";

export default function ApplyQueueCard({ job, fit, disabled, onPrepare }) {
  return (
    <article className="flex h-full flex-col rounded-xl border border-border bg-card p-4">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold leading-snug">{job.title}</p>
        <p className="text-[11.5px] text-muted-foreground">
          {job.company}
          {job.location ? ` · ${job.location}` : ""}
        </p>

        <p className="mt-1.5 flex flex-wrap gap-1.5 text-[9.5px] font-semibold uppercase tracking-wide text-muted-foreground">
          {job.remote_type ? (
            <span className="rounded-full border border-border px-1.5 py-0.5">{job.remote_type}</span>
          ) : null}
          {job.apply_email ? (
            <span className="rounded-full border border-brand-violet/40 px-1.5 py-0.5 text-brand-violet">Apply by email</span>
          ) : null}
          {job.source ? <span className="rounded-full border border-border px-1.5 py-0.5">{job.source}</span> : null}
          {job.found_by && job.partial_description ? (
            <span className="rounded-full border border-chart-5/40 px-1.5 py-0.5 text-chart-5">Not verified</span>
          ) : null}
          {job.date_posted ? (
            <span className="rounded-full border border-border px-1.5 py-0.5">{formatDate(job.date_posted)}</span>
          ) : null}
        </p>

        {fit?.matched.length ? (
          <p className="mt-2 text-[11px] font-medium text-brand-violet">Mentions your {fit.matched.slice(0, 4).join(", ")}</p>
        ) : null}

        {job.description ? (
          <p className="mt-2 line-clamp-3 text-[11.5px] leading-relaxed text-muted-foreground">{job.description}</p>
        ) : null}
      </div>

      {job.found_by ? (
        <p className="mt-2 text-[11px] text-muted-foreground">
          {job.partial_description
            ? "Found on the web. JobPilot could not check the page, so open it and add the full description."
            : "Found on the web. Check the employer is genuine, and never pay to apply."}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        {job.partial_description ? (
          <Button asChild size="sm" className="gap-1.5 bg-primary text-primary-foreground">
            <Link to="/jobs/$jobId" params={{ jobId: job.id }}>
              <FileText className="h-3.5 w-3.5" /> Add full description
            </Link>
          </Button>
        ) : (
          <Button size="sm" onClick={() => onPrepare(job)} disabled={disabled} className="gap-1.5 bg-primary text-primary-foreground">
            <Sparkles className="h-3.5 w-3.5" /> Prepare application
          </Button>
        )}
        {job.source_url ? (
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <a href={job.source_url} target="_blank" rel="noreferrer">
              <ExternalLink className="h-3.5 w-3.5" /> Posting
            </a>
          </Button>
        ) : null}
      </div>
    </article>
  );
}