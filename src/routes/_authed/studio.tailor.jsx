import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Save, Sparkles, X } from "lucide-react";
import { toast } from "sonner";

import AiNotice from "@/components/ai/AiNotice";
import PageHeader from "@/components/common/PageHeader";
import JobResumePicker from "@/components/studio/JobResumePicker";
import CopyButton from "@/components/common/CopyButton";
import { Button } from "@/components/ui/button";
import { useStudioData } from "@/hooks/useStudioData";
import { tailorResume } from "@/lib/server-fns";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/studio/tailor")({
  head: () => ({ meta: [{ title: "Résumé tailoring — JobPilot" }] }),
  validateSearch: (search) => ({ job: typeof search.job === "string" ? search.job : undefined }),
  component: TailorPage,
});

function TailorPage() {
  const search = Route.useSearch();
  const { jobOptions, getJob, resumes, profileText, defaultResumeId, loading } = useStudioData();
  const runTailor = useServerFn(tailorResume);

  const [jobValue, setJobValue] = useState("");
  const [resumeId, setResumeId] = useState("");
  const [result, setResult] = useState(null);
  const [accepted, setAccepted] = useState({});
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
    if (!resume?.text_content) return setError("Choose a résumé that has text saved. You can paste it in the Résumé Manager.");
    setRunning(true);
    try {
      const data = await runTailor({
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
          profile: profileText,
          resumeText: resume.text_content,
        },
      });
      setResult(data);
      const initial = {};
      (data.changes || []).forEach((_, index) => {
        initial[index] = true;
      });
      setAccepted(initial);
    } catch (err) {
      setError(err?.message || "The analysis could not be completed.");
    } finally {
      setRunning(false);
    }
  };

  const toggle = (index) => setAccepted((current) => ({ ...current, [index]: !current[index] }));
  const acceptedChanges = (result?.changes || []).filter((_, index) => accepted[index]);

  const saveResult = async () => {
    if (!result) return;
    await base44.entities.AIAnalysis.create({
      type: "tailor",
      job_id: jobValue,
      job_title: job?.title || "",
      company: job?.company || "",
      resume_id: resumeId,
      result: JSON.stringify({ ...result, accepted: acceptedChanges }),
    });
    toast.success("Tailoring suggestions saved.");
  };

  return (
    <div>
      <PageHeader
        title="Résumé tailoring"
        description="Only rewrites what already exists in your résumé. Nothing is added, invented or embellished."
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
              {running ? "Analysing…" : "Analyse and suggest changes"}
            </Button>
          </section>

          {result ? (
            <>
              <AiNotice key={String(running)} feature="resume_tailoring" />
              <section className="rounded-2xl border border-border bg-card p-5">
                <h2 className="mb-2 text-[13.5px] font-bold">Relevance notes</h2>
                <p className="text-[12.5px] leading-relaxed text-foreground/90">{result.relevance_notes}</p>

                {result.summary_suggestion ? (
                  <div className="mt-4 rounded-xl border border-brand-violet/30 bg-brand-violet/[0.06] p-3">
                    <div className="mb-1 flex items-center justify-between">
                      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-brand-violet">Suggested summary</p>
                      <CopyButton text={result.summary_suggestion} />
                    </div>
                    <p className="text-[12px] leading-relaxed">{result.summary_suggestion}</p>
                  </div>
                ) : null}

                {result.missing_keywords?.length ? (
                  <div className="mt-4">
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                      Missing keywords
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {result.missing_keywords.map((keyword) => (
                        <span key={keyword} className="rounded-full bg-chart-5/10 px-2 py-0.5 text-[10.5px] font-medium text-chart-5">
                          {keyword}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>

              <section className="space-y-3">
                {(result.changes || []).map((change, index) => (
                  <div
                    key={`${change.section}-${index}`}
                    className={cn(
                      "rounded-2xl border p-4 transition",
                      accepted[index] ? "border-brand-lime/40 bg-card" : "border-border bg-card/50 opacity-70",
                    )}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {change.section}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggle(index)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-semibold",
                          accepted[index]
                            ? "border-brand-lime/40 bg-brand-lime/10 text-brand-lime"
                            : "border-border text-muted-foreground",
                        )}
                      >
                        {accepted[index] ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                        {accepted[index] ? "Accepted" : "Rejected"}
                      </button>
                    </div>
                    <p className="text-[11.5px] leading-relaxed text-muted-foreground line-through decoration-destructive/40">
                      {change.original}
                    </p>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-foreground">{change.improved}</p>
                    <p className="mt-1.5 text-[10.5px] italic text-muted-foreground">{change.reason}</p>
                  </div>
                ))}
              </section>

              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={saveResult} variant="outline" className="gap-1.5">
                  <Save className="h-3.5 w-3.5" /> Save suggestions
                </Button>
                <CopyButton
                  label="Copy accepted changes"
                  text={acceptedChanges.map((change) => `${change.section}\n${change.improved}`).join("\n\n")}
                />
                <span className="text-[10.5px] text-muted-foreground">
                  {acceptedChanges.length} of {result.changes?.length || 0} changes accepted
                </span>
              </div>
            </>
          ) : null}
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13px] font-bold">What you get</h2>
            <ul className="space-y-2 text-[11.5px] leading-relaxed text-muted-foreground">
              <li>• A relevance read on your résumé against this job</li>
              <li>• Missing keywords, only where the résumé truly lacks them</li>
              <li>• Rewritten bullets you accept or reject one by one</li>
              <li>• A summary suggestion using only your real experience</li>
            </ul>
          </section>
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13px] font-bold">Honest limits</h2>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              JobPilot cannot add experience you do not have, and it will not invent metrics. If a change needs a fact
              you have not provided, the tool tells you instead of guessing.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}