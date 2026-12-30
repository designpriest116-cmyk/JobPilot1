import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Bookmark, BookmarkCheck, ExternalLink, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import EmptyState from "@/components/common/EmptyState";
import FullDescriptionForm from "@/components/jobs/FullDescriptionForm";
import AiNotice from "@/components/ai/AiNotice";
import MatchResult from "@/components/ai/MatchResult";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/hooks/useProfile";
import { analyzeJobMatch } from "@/lib/server-fns";
import { addJobToApplications, jobPayload, profileText } from "@/lib/applications";
import { formatDate, salaryRange } from "@/lib/format";
import { items } from "@/lib/db";

export const Route = createFileRoute("/_authed/jobs/$jobId")({
  head: () => ({ meta: [{ title: "Job details — JobPilot" }] }),
  component: JobDetailPage,
});

function JobDetailPage() {
  const { jobId } = Route.useParams();
  const navigate = useNavigate();
  const { profile, preferences } = useProfile();
  const runMatch = useServerFn(analyzeJobMatch);

  const [job, setJob] = useState(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [resumeText, setResumeText] = useState("");
  const [match, setMatch] = useState(null);
  const [matching, setMatching] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      base44.entities.Job.get(jobId).catch(() => null),
      base44.entities.SavedJob.filter({ job_id: jobId }, { limit: 1 }),
      base44.entities.Resume.filter({ is_default: true }, { limit: 1 }),
    ])
      .then(([jobRecord, savedRecords, resumes]) => {
        if (!active) return;
        if (!jobRecord) {
          setMissing(true);
          return;
        }
        setJob(jobRecord);
        setSaved(items(savedRecords).length > 0);
        setResumeText(items(resumes)[0]?.text_content || "");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [jobId]);

  const toggleSave = async () => {
    if (saved) {
      const existing = items(await base44.entities.SavedJob.filter({ job_id: job.id }, { limit: 1 }));
      if (existing[0]) await base44.entities.SavedJob.delete(existing[0].id);
      setSaved(false);
      toast.success("Removed from saved jobs.");
      return;
    }
    await base44.entities.SavedJob.create({
      job_id: job.id,
      job_title: job.title,
      company: job.company,
      location: job.location || "",
      source_url: job.source_url || "",
    });
    setSaved(true);
    toast.success("Job saved.");
  };

  const addToApplications = async () => {
    const result = await addJobToApplications(job);
    if (result.duplicate) {
      toast.message("You are already tracking this role.");
      return;
    }
    toast.success("Added to your applications.");
    navigate({ to: "/applications/$applicationId", params: { applicationId: result.application.id } });
  };

  const analyze = async () => {
    setMatching(true);
    setError("");
    try {
      const result = await runMatch({
        data: { job: jobPayload(job), profile: profileText(profile, preferences), resumeText },
      });
      setMatch(result);
      await base44.entities.AIAnalysis.create({
        type: "match",
        job_id: job.id,
        job_title: job.title,
        company: job.company,
        score: Number(result.score) || 0,
        result: JSON.stringify(result),
      });
      toast.success("Match analysis saved.");
    } catch (err) {
      setError(err?.message || "The analysis could not be completed. Please try again.");
    } finally {
      setMatching(false);
    }
  };

  if (loading) {
    return (
      <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
        <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
      </div>
    );
  }

  if (missing || !job) {
    return (
      <EmptyState
        icon={ArrowLeft}
        title="This job is not in your workspace"
        description="It may have been removed. Go back to your job board to keep searching."
        action={
          <Button asChild>
            <Link to="/jobs">Back to jobs</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <Link to="/jobs" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to jobs
      </Link>

      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-extrabold tracking-[-0.035em]">{job.title}</h1>
              {job.is_demo ? (
                <span className="rounded-full border border-chart-5/40 bg-chart-5/10 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-chart-5">
                  Demo listing
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {job.company} · {job.location || "Location not stated"}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {[job.remote_type, job.employment_type, job.career_level, job.industry].filter(Boolean).map((tag) => (
                <span key={tag} className="rounded-full bg-secondary px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground">
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={toggleSave} className="gap-1.5">
              {saved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
              {saved ? "Saved" : "Save job"}
            </Button>
            <Button onClick={addToApplications} className="bg-primary text-primary-foreground">
              Add to applications
            </Button>
            {job.source_url ? (
              <Button variant="outline" asChild className="gap-1.5">
                <a href={job.source_url} target="_blank" rel="noreferrer noopener">
                  Original <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            ) : null}
          </div>
        </div>

        <div className="mt-5 grid gap-3 border-t border-border/70 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">Salary</p>
            <p className="text-[12.5px] font-semibold">{salaryRange(job.salary_min, job.salary_max, job.salary_currency)}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">Posted</p>
            <p className="text-[12.5px] font-semibold">{formatDate(job.date_posted)}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">Deadline</p>
            <p className="text-[12.5px] font-semibold">{job.application_deadline ? formatDate(job.application_deadline) : "Not stated"}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">Source</p>
            <p className="text-[12.5px] font-semibold">
              {job.source || "Not stated"} · verified {formatDate(job.last_verified_date)}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[14px] font-bold">Job description</h2>
            {job.description ? (
              <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-foreground/90">{job.description}</p>
            ) : (
              <p className="text-[12.5px] text-muted-foreground">
                No description was saved for this listing. Add it so the AI tools can analyze the role properly.
              </p>
            )}
            {job.partial_description ? (
              <FullDescriptionForm job={job} onSaved={(fields) => setJob((current) => ({ ...current, ...fields }))} />
            ) : null}
          </section>

          {job.eligibility_info ? (
            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-2 text-[14px] font-bold">Eligibility information</h2>
              <p className="text-[12.5px] leading-relaxed text-foreground/90">{job.eligibility_info}</p>
            </section>
          ) : null}

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-bold">AI match and eligibility analysis</h2>
                <p className="text-[11px] text-muted-foreground">
                  Compares this role with your profile{resumeText ? " and résumé" : ""}.
                </p>
              </div>
              <Button onClick={analyze} disabled={matching} className="gap-1.5 bg-primary text-primary-foreground">
                {matching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                {match ? "Run again" : "Analyze my fit"}
              </Button>
            </div>

            {error ? (
              <p className="mb-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
                {error}
              </p>
            ) : null}

            {!resumeText ? (
              <p className="mb-3 rounded-lg border border-border bg-secondary/50 px-3 py-2 text-[11.5px] text-muted-foreground">
                No résumé text found.{" "}
                <Link to="/resumes" className="font-semibold text-brand-violet">
                  Add a résumé
                </Link>{" "}
                for a more accurate analysis.
              </p>
            ) : null}

            {match ? (
              <div className="space-y-3">
                <MatchResult result={match} />
                <AiNotice feature="job_match" />
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-[12px] text-muted-foreground">
                Run the analysis to see your match score, missing skills and eligibility concerns.
              </p>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13px] font-bold">Next steps</h2>
            <div className="space-y-2">
              {!job.is_demo && !job.partial_description ? (
                <Button asChild className="w-full justify-start bg-primary text-[12px] text-primary-foreground">
                  <Link to="/apply" search={{ job: job.id }}>
                    Prepare application
                  </Link>
                </Button>
              ) : null}
              <Button onClick={addToApplications} variant="outline" className="w-full justify-start text-[12px]">
                Track this application
              </Button>
              <Button asChild variant="outline" className="w-full justify-start text-[12px]">
                <Link to="/studio/cover-letter" search={{ job: job.id }}>
                  Generate a cover letter
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full justify-start text-[12px]">
                <Link to="/studio/tailor" search={{ job: job.id }}>
                  Tailor my résumé
                </Link>
              </Button>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13px] font-bold">About this listing</h2>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              {job.is_demo
                ? "This is sample data created to demonstrate JobPilot. It is not a real opening and no employer is associated with it."
                : "You added this listing yourself. Verify the details on the original posting before applying."}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}