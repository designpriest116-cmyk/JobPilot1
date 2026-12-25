import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, ExternalLink, Loader2, Send, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { prepareApplication } from "@/lib/server-fns";

const salaryText = (job) => {
  if (!job.salary_min) return "";
  const range = job.salary_max ? `${job.salary_min}–${job.salary_max}` : `${job.salary_min}`;
  return `${job.salary_currency || ""} ${range}`.trim();
};

export default function ApplyPackDialog({
  open,
  onOpenChange,
  job,
  resumes,
  profileText,
  candidateName,
  onMarkApplied,
  onSaveDraft,
}) {
  const runPrepare = useServerFn(prepareApplication);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pack, setPack] = useState(null);
  const [letter, setLetter] = useState("");
  const [resumeId, setResumeId] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  useEffect(() => {
    if (!open || !job) return undefined;
    let active = true;
    const preferred = resumes.find((resume) => resume.is_default) || resumes[0] || null;

    setPack(null);
    setError("");
    setLetter("");
    setSaving(false);
    setResumeId(preferred?.id || "");
    setLoading(true);

    runPrepare({
      data: {
        job: {
          title: job.title,
          company: job.company,
          location: job.location || "",
          remoteType: job.remote_type || "",
          employmentType: job.employment_type || "",
          salary: salaryText(job),
          description: job.description || "",
        },
        profile: profileText || "",
        resumeText: preferred?.text_content || "",
        candidateName: candidateName || "",
      },
    })
      .then((result) => {
        if (!active) return;
        setPack(result);
        setLetter(result?.cover_letter || "");
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || "The application pack could not be prepared. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, job?.id]);

  const markApplied = async () => {
    if (!letter.trim()) {
      toast.message("Add the cover letter before marking this applied.");
      return;
    }
    setSaving(true);
    try {
      await onMarkApplied({ content: letter.trim(), resumeId });
    } finally {
      setSaving(false);
    }
  };

  const saveForApproval = async () => {
    if (!letter.trim()) {
      toast.message("Add the cover letter before saving it for approval.");
      return;
    }
    setSavingDraft(true);
    try {
      await onSaveDraft({ content: letter.trim(), resumeId, pack });
    } finally {
      setSavingDraft(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[620px]">
        <DialogHeader>
          <DialogTitle className="text-[15px]">{job ? `${job.title} — ${job.company}` : "Application pack"}</DialogTitle>
          <DialogDescription className="text-[12px]">
            JobPilot prepares everything; sending stays with you, because job boards forbid automated submissions.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="grid place-items-center py-12">
            <span className="flex items-center gap-2 text-[12px] text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-brand-violet" /> Preparing your pack…
            </span>
          </div>
        ) : error ? (
          <p className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-[12px] text-destructive">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
          </p>
        ) : (
          <div className="space-y-4">
            {pack?.summary ? <p className="text-[12px] leading-relaxed text-muted-foreground">{pack.summary}</p> : null}

            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                What the employer asks for
              </p>
              {pack?.requirements?.length ? (
                <ul className="space-y-1 text-[12px] leading-relaxed">
                  {pack.requirements.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand-violet" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[12px] text-muted-foreground">
                  This posting does not state extra documents or questions.
                </p>
              )}
            </div>

            {pack?.checklist?.length ? (
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  Before you send
                </p>
                <ol className="list-decimal space-y-1 pl-4 text-[12px] leading-relaxed">
                  {pack.checklist.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ol>
              </div>
            ) : null}

            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Cover letter (editable)
              </p>
              <Textarea
                value={letter}
                onChange={(event) => setLetter(event.target.value)}
                className="min-h-[200px] text-[12px] leading-relaxed"
              />
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Résumé to attach
              </p>
              {resumes.length ? (
                <Select value={resumeId} onValueChange={setResumeId}>
                  <SelectTrigger className="h-9 text-[12px]">
                    <SelectValue placeholder="Choose a résumé" />
                  </SelectTrigger>
                  <SelectContent>
                    {resumes.map((resume) => (
                      <SelectItem key={resume.id} value={resume.id}>
                        {resume.name}
                        {resume.category ? ` · ${resume.category}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-[12px] text-muted-foreground">
                  No résumé in your library yet — add one in Résumé Manager so it can be attached.
                </p>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="gap-2">
          {job?.source_url ? (
            <Button asChild variant="outline" className="gap-1.5">
              <a href={job.source_url} target="_blank" rel="noreferrer">
                <ExternalLink className="h-3.5 w-3.5" /> Open posting
              </a>
            </Button>
          ) : null}
          <Button
            variant="outline"
            onClick={saveForApproval}
            disabled={loading || savingDraft || Boolean(error) || !letter.trim()}
            className="gap-1.5"
          >
            {savingDraft ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Save for approval
          </Button>
          <Button
            onClick={markApplied}
            disabled={loading || saving || Boolean(error) || !letter.trim()}
            className="gap-1.5 bg-primary text-primary-foreground"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Mark as applied
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}