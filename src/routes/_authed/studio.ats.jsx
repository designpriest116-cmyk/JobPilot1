import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Save, Sparkles, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import AiNotice from "@/components/ai/AiNotice";
import PageHeader from "@/components/common/PageHeader";
import JobResumePicker from "@/components/studio/JobResumePicker";
import ScoreRing from "@/components/ai/ScoreRing";
import { Button } from "@/components/ui/button";
import { useStudioData } from "@/hooks/useStudioData";
import { analyzeAts } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/studio/ats")({
  head: () => ({ meta: [{ title: "ATS analysis — JobPilot" }] }),
  validateSearch: (search) => ({ job: typeof search.job === "string" ? search.job : undefined }),
  component: AtsPage,
});

function AtsPage() {
  const search = Route.useSearch();
  const { jobOptions, getJob, resumes, defaultResumeId, loading } = useStudioData();
  const runAts = useServerFn(analyzeAts);

  const [jobValue, setJobValue] = useState("");
  const [resumeId, setResumeId] = useState("");
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!resumeId && defaultResumeId) setResumeId(defaultResumeId);
  }, [defaultResumeId, resumeId]);

  useEffect(() => {
    if (search.job && !jobValue) {
      const match = jobOptions.find((option) => option.value === `job:${search.job}` || option.value === `application:${search.job}`);
      if (match) setJobValue(match.value);
    }
  }, [search.job, jobOptions, jobValue]);

  const job = getJob(jobValue);
  const resume = resumes.find((item) => item.id === resumeId);

  const run = async () => {
    setError("");
    if (!job) return setError("Choose a job first.");
    if (!resume?.text_content) return setError("Choose a résumé with text saved. Paste it in the Résumé Manager if needed.");
    setRunning(true);
    try {
      const data = await runAts({
        data: {
          job: {
            title: job.title,
            company: job.company,
            location: job.location,
            remoteType: job.remoteType,
            employmentType: job.employmentType,
            salary: job.salary,
            description: job.description,
          },
          resumeText: resume.text_content,
        },
      });
      setResult(data);
      await base44.entities.AIAnalysis.create({
        type: "ats",
        job_id: jobValue,
        job_title: job.title,
        company: job.company,
        resume_id: resumeId,
        score: Number(data.score) || 0,
        result: JSON.stringify(data),
      });
      toast.success("ATS analysis saved.");
    } catch (err) {
      setError(err?.message || "The analysis could not be completed.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Résumé ATS analysis"
        description="See how closely your résumé matches this job's language and requirements. No tool can guarantee ATS acceptance."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="rounded-2xl border border-border bg-card p-5">
            <JobResumePicker
              jobOptions={jobOptions}
              jobValue={jobValue}
              onJobChange={setJobValue}
              resumes={resumes}
              resumeValue={resumeId}
              onResumeChange={setResumeId}
            />
            {error ? (
              <p className="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
                {error}
              </p>
            ) : null}
            <Button onClick={run} disabled={running || loading} className="mt-4 w-full gap-1.5 bg-primary text-primary-foreground">
              {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {running ? "Analysing…" : "Run ATS analysis"}
            </Button>
          </section>

          {result ? (
            <>
              <AiNotice key={String(running)} feature="ats_analysis" />
              <section className="rounded-2xl border border-border bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <ScoreRing score={result.score} label="Overall compatibility" />
                  <div className="min-w-[200px] flex-1">
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="font-semibold">Keyword coverage</span>
                      <span className="font-bold text-brand-violet">{Math.round(Number(result.keyword_coverage) || 0)}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-brand-violet"
                        style={{ width: `${Math.min(100, Math.max(0, Number(result.keyword_coverage) || 0))}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-border/70 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">Skills match</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed">{result.skills_match}</p>
                  </div>
                  <div className="rounded-lg border border-border/70 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">Experience alignment</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed">{result.experience_alignment}</p>
                  </div>
                </div>
              </section>

              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  ["Formatting concerns", result.formatting_concerns, "warn"],
                  ["Missing requirements", result.missing_requirements, "warn"],
                  ["Actionable suggestions", result.suggestions, "good"],
                ].map(([title, list, tone]) => (
                  <section key={title} className="rounded-2xl border border-border bg-card p-5">
                    <h2 className="mb-2 text-[13px] font-bold">{title}</h2>
                    {!list?.length ? (
                      <p className="text-[11.5px] text-muted-foreground">Nothing flagged here.</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {list.map((item, index) => (
                          <li key={`${title}-${index}`} className="flex items-start gap-2 text-[11.5px] leading-relaxed">
                            <TriangleAlert
                              className={`mt-0.5 h-3 w-3 shrink-0 ${tone === "good" ? "text-brand-lime" : "text-chart-5"}`}
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                ))}
              </div>

              <p className="rounded-lg border border-border bg-secondary/40 px-3 py-2 text-[10.5px] leading-relaxed text-muted-foreground">
                {result.disclaimer ||
                  "No tool can guarantee that an applicant tracking system will accept or rank your résumé. Use this as guidance, not a prediction."}
              </p>
            </>
          ) : null}
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 flex items-center gap-1.5 text-[13px] font-bold">
              <Save className="h-3.5 w-3.5" /> Saved automatically
            </h2>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              Each run is saved to your analyses so you can compare versions over time in Career Insights.
            </p>
          </section>
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13px] font-bold">Reading the score</h2>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              Keyword coverage measures how much of the job's important language appears in your résumé. A high score
              helps a recruiter's search find you; it does not replace a strong, honest application.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}