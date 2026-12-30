import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";

import AiNotice from "@/components/ai/AiNotice";
import PageHeader from "@/components/common/PageHeader";
import JobResumePicker from "@/components/studio/JobResumePicker";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useStudioData } from "@/hooks/useStudioData";
import { generateInterviewPrep } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/studio/interview")({
  head: () => ({ meta: [{ title: "Interview preparation — JobPilot" }] }),
  validateSearch: (search) => ({ job: typeof search.job === "string" ? search.job : undefined }),
  component: InterviewPage,
});

const SECTIONS = [
  ["likely_questions", "Likely questions"],
  ["behavioral_questions", "Behavioural questions"],
  ["technical_questions", "Technical and role-specific questions"],
];

function InterviewPage() {
  const search = Route.useSearch();
  const { jobOptions, getJob, resumes, profileText, defaultResumeId, loading } = useStudioData();
  const runPrep = useServerFn(generateInterviewPrep);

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
    setRunning(true);
    try {
      const data = await runPrep({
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
          resumeText: resume?.text_content || "",
        },
      });
      setResult(data);
      await base44.entities.AIAnalysis.create({
        type: "interview",
        job_id: jobValue,
        job_title: job.title,
        company: job.company,
        resume_id: resumeId,
        result: JSON.stringify(data),
      });
      toast.success("Interview prep saved.");
    } catch (err) {
      setError(err?.message || "Preparation could not be generated.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Interview preparation"
        description="Questions drawn from this job description, with answer frameworks built on your real projects."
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
              {running ? "Preparing…" : "Prepare my interview"}
            </Button>
          </section>

          {result ? (
            <>
              <AiNotice key={String(running)} feature="interview_prep" />
              {SECTIONS.map(([key, label]) => (
                <section key={key} className="rounded-2xl border border-border bg-card p-5">
                  <h2 className="mb-2 text-[13.5px] font-bold">{label}</h2>
                  <Accordion type="single" collapsible className="w-full">
                    {(result[key] || []).map((item, index) => (
                      <AccordionItem key={`${key}-${index}`} value={`${key}-${index}`} className="border-border/70">
                        <AccordionTrigger className="text-left text-[12.5px] font-medium hover:no-underline">
                          {item.question}
                        </AccordionTrigger>
                        <AccordionContent className="text-[12px] leading-relaxed text-muted-foreground">
                          {item.framework}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </section>
              ))}

              <section className="rounded-2xl border border-border bg-card p-5">
                <h2 className="mb-2 text-[13.5px] font-bold">Questions to ask them</h2>
                <ul className="space-y-1.5">
                  {(result.questions_to_ask || []).map((question, index) => (
                    <li key={index} className="flex items-start gap-2 text-[12px] leading-relaxed">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand-violet" />
                      {question}
                    </li>
                  ))}
                </ul>
              </section>
            </>
          ) : null}
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 flex items-center gap-1.5 text-[13px] font-bold">
              <Save className="h-3.5 w-3.5" /> Saved for later
            </h2>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              Each preparation set is saved so you can revisit it the night before the interview.
            </p>
          </section>
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13px] font-bold">Use it honestly</h2>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              Frameworks point to your own experience. If you do not have a directly relevant example, say what you
              learned and how you would approach it — do not borrow someone else's story.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}