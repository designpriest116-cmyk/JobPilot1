import { Link } from "@tanstack/react-router";
import { Bookmark, BookmarkCheck, ExternalLink, MapPin } from "lucide-react";
import { formatDate, salaryRange, truncate } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function JobCard({ job, saved, onToggleSave, onAddToApplications }) {
  return (
    <article className="flex flex-col rounded-2xl border border-border bg-card p-5 transition hover:border-brand-violet/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link to="/jobs/$jobId" params={{ jobId: job.id }} className="text-[14px] font-bold hover:text-brand-violet">
              {job.title}
            </Link>
            {job.is_demo ? (
              <span className="rounded-full border border-chart-5/40 bg-chart-5/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-chart-5">
                Demo listing
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-[12px] text-muted-foreground">{job.company}</p>
        </div>
        <button
          type="button"
          onClick={() => onToggleSave(job)}
          aria-label={saved ? "Remove from saved jobs" : "Save job"}
          className={cn(
            "grid h-8 w-8 shrink-0 place-items-center rounded-lg border transition",
            saved
              ? "border-brand-violet/40 bg-brand-violet/10 text-brand-violet"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {job.remote_type ? (
          <span className="rounded-full bg-brand-violet/10 px-2 py-0.5 text-[10px] font-semibold text-brand-violet">
            {job.remote_type}
          </span>
        ) : null}
        {job.employment_type ? (
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            {job.employment_type}
          </span>
        ) : null}
        {job.career_level ? (
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            {job.career_level}
          </span>
        ) : null}
      </div>

      <p className="mt-3 text-[12px] font-medium">{salaryRange(job.salary_min, job.salary_max, job.salary_currency)}</p>
      <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
        <MapPin className="h-3 w-3" /> {job.location || "Location not stated"}
      </p>

      {job.description ? (
        <p className="mt-2.5 line-clamp-3 text-[11.5px] leading-relaxed text-muted-foreground">
          {truncate(job.description, 190)}
        </p>
      ) : null}

      <div className="mt-3 border-t border-border/60 pt-2.5 text-[10px] text-muted-foreground">
        Source: {job.source || "Not stated"} · Verified {formatDate(job.last_verified_date)}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Link
          to="/jobs/$jobId"
          params={{ jobId: job.id }}
          className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-semibold transition hover:bg-secondary"
        >
          View details
        </Link>
        <button
          type="button"
          onClick={() => onAddToApplications(job)}
          className="rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-semibold text-primary-foreground transition hover:brightness-110"
        >
          Add to applications
        </button>
        {job.source_url ? (
          <a
            href={job.source_url}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
          >
            Original <ExternalLink className="h-3 w-3" />
          </a>
        ) : null}
      </div>
    </article>
  );
}