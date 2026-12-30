import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Download, Loader2, Save, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";

import AiNotice from "@/components/ai/AiNotice";
import PageHeader from "@/components/common/PageHeader";
import JobResumePicker from "@/components/studio/JobResumePicker";
import CopyButton from "@/components/common/CopyButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TONES } from "@/lib/constants";
import { useStudioData } from "@/hooks/useStudioData";
import { generateCoverLetter } from "@/lib/server-fns";
import { downloadTextAsPdf } from "@/lib/pdf";
import { items } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authed/studio/cover-letter")({
  head: () => ({ meta: [{ title: "Cover letter — JobPilot" }] }),
  validateSearch: (search) => ({ job: typeof search.job === "string" ? search.job : undefined }),
  component: CoverLetterPage,
});

function CoverLetterPage() {
  const search = Route.useSearch();
  const { jobOptions, getJob, resumes, profileText, defaultResumeId, loading } = useStudioData();
  const runGenerate = useServerFn(generateCoverLetter);

  const [jobValue, setJobValue] = useState("");
  const [resumeId, setResumeId] = useState("");
  const [tone, setTone] = useState("Professional");
  const [instructions, setInstructions] = useState("");
  const [letter, setLetter] = useState("");
  const [title, setTitle] = useState("");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState([]);

  useEffect(() => {
    if (!resumeId && defaultResumeId) setResumeId(defaultResumeId);
  }, [defaultResumeId, resumeId]);

  useEffect(() => {
    if (search.job && !jobValue) {
      const match = jobOptions.find((option) => option.value === `job:${search.job}` || option.value === `application:${search.job}`);
      if (match) setJobValue(match.value);
    }
  }, [search.job, jobOptions, jobValue]);

  const loadSaved = async () => {
    const result = await base44.entities.CoverLetter.list({ limit: 20, sort: "-created_date" });
    setSaved(items(result));
  };

  useEffect(() => {
    loadSaved().catch(() => {});
  }, []);

  const selectedResume = resumes.find((resume) => resume.id === resumeId);
  const job = getJob(jobValue);

  const generate = async () => {
    setError("");
    if (!job) {
      setError("Choose a job first.");
      return;
    }
    if (!job.description) {
      setError("This job has no description saved. Add one so the letter can be specific to the role.");
      return;
    }
    setGenerating(true);
    try {
      const result = await runGenerate({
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
          resumeText: selectedResume?.text_content || "",
          tone,
          instructions,
        },
      });
      setLetter(result.letter || "");
      setTitle(`Cover letter — ${job.company}`);
      toast.success("Cover letter drafted. Review and edit before sending.");
    } catch (err) {
      setError(err?.message || "The letter could not be generated. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  const save = async () => {
    if (!letter.trim()) return;
    setSaving(true);
    try {
      await base44.entities.CoverLetter.create({
        title: title || `Cover letter — ${job?.company || "untitled"}`,
        job_id: jobValue,
        job_title: job?.title || "",
        company: job?.company || "",
        tone,
        content: letter,
      });
      toast.success("Cover letter saved.");
      await loadSaved();
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    await base44.entities.CoverLetter.delete(id);
    await loadSaved();
    toast.success("Letter deleted.");
  };

  return (
    <div>
      <PageHeader
        title="Cover letter generator"
        description="Grounded in your résumé and the job description. Edit every sentence — you are the author of record."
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

            <div className="mt-3 grid gap-3 sm:grid-cols-[160px_1fr]">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold">Tone</Label>
                <Select value={tone} onValueChange={setTone}>
                  <SelectTrigger className="h-10 text-[12.5px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TONES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold">Additional instructions</Label>
                <Input
                  value={instructions}
                  onChange={(event) => setInstructions(event.target.value)}
                  placeholder="Mention my design system work and that I am available immediately"
                  className="h-10 text-[12.5px]"
                />
              </div>
            </div>

            {error ? (
              <p className="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
                {error}
              </p>
            ) : null}

            <Button onClick={generate} disabled={generating || loading} className="mt-4 w-full gap-1.5 bg-primary text-primary-foreground">
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {generating ? "Writing…" : "Generate cover letter"}
            </Button>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[13.5px] font-bold">Your letter</h2>
              <div className="flex items-center gap-1.5">
                <CopyButton text={letter} />
                <button
                  type="button"
                  onClick={() => letter && downloadTextAsPdf(`${(title || "cover-letter").replace(/\s+/g, "-").toLowerCase()}.pdf`, title || "Cover letter", letter)}
                  disabled={!letter}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-[10.5px] font-semibold text-muted-foreground disabled:opacity-40"
                >
                  <Download className="h-3 w-3" /> PDF
                </button>
              </div>
            </div>

            {letter ? (
              <>
                <Input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="mb-2 h-9 text-[12.5px]"
                  placeholder="Letter title"
                />
                <Textarea rows={16} value={letter} onChange={(event) => setLetter(event.target.value)} className="text-[12.5px] leading-relaxed" />
                <AiNotice key={String(generating)} feature="cover_letter" />
                <Button onClick={save} disabled={saving} variant="outline" className="mt-3 w-full gap-1.5">
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save this version
                </Button>
              </>
            ) : (
              <p className="rounded-lg border border-dashed border-border px-3 py-10 text-center text-[12px] text-muted-foreground">
                Your generated letter will appear here, fully editable.
              </p>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 text-[13.5px] font-bold">Saved versions</h2>
            {saved.length === 0 ? (
              <p className="text-[11.5px] text-muted-foreground">No saved letters yet.</p>
            ) : (
              <ul className="space-y-2">
                {saved.map((item) => (
                  <li key={item.id} className="rounded-lg border border-border/70 px-2.5 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLetter(item.content || "");
                          setTitle(item.title || "Cover letter");
                        }}
                        className="min-w-0 text-left"
                      >
                        <span className="block truncate text-[11.5px] font-semibold">{item.title || "Cover letter"}</span>
                        <span className="block text-[10px] text-muted-foreground">
                          {item.company || "No company"} · {formatDate(item.created_date)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(item.id)}
                        aria-label="Delete letter"
                        className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13px] font-bold">How this works</h2>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              The model is instructed to use only your résumé and profile, to open with something specific to the
              employer, and never to invent achievements. Read it critically before sending.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}