import { Link } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import { salaryRange, truncate } from "@/lib/format";

export default function RecommendedJobs({ jobs }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[14px] font-bold">Recommended jobs</h2>
        <Link to="/jobs" className="text-[11.5px] font-semibold text-brand-violet">
          Find jobs
        </Link>
      </div>

      {jobs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
          <p className="text-[12px] text-muted-foreground">
            Add roles to your job board and JobPilot will surface the closest fits here.
          </p>
          <Link
            to="/jobs?add=1"
            className="mt-3 inline-flex rounded-lg bg-primary px-3 py-1.5 text-[11.5px] font-semibold text-primary-foreground"
          >
            Add a job
          </Link>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {jobs.map((job) => (
            <li key={job.id}>
              <Link
                to="/jobs/$jobId"
                params={{ jobId: job.id }}
                className="block rounded-xl border border-border/70 px-3 py-2.5 transition hover:border-brand-violet/40 hover:bg-secondary/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px] font-semibold">{job.title}</span>
                    <span className="block truncate text-[10.5px] text-muted-foreground">{job.company}</span>
                  </span>
                  {job.remote_type ? (
                    <span className="shrink-0 rounded-full bg-brand-violet/10 px-2 py-0.5 text-[9.5px] font-semibold text-brand-violet">
                      {job.remote_type}
                    </span>
                  ) : null}
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-[10px] text-muted-foreground">
                  <MapPin className="h-3 w-3" />
                  <span className="truncate">{job.location || "Location not stated"}</span>
                  <span className="text-border">|</span>
                  <span className="truncate">{salaryRange(job.salary_min, job.salary_max, job.salary_currency)}</span>
                </div>
                {job.description ? (
                  <p className="mt-1.5 line-clamp-2 text-[10.5px] leading-relaxed text-muted-foreground">
                    {truncate(job.description, 110)}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}