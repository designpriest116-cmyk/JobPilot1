import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import { base44 } from "@/api/base44Client";
import ApplyApprovalCard from "@/components/apply/ApplyApprovalCard";
import ApplyPackDialog from "@/components/apply/ApplyPackDialog";
import ApplyQueueCard from "@/components/apply/ApplyQueueCard";
import EmptyState from "@/components/common/EmptyState";
import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { jobPayload, profileText } from "@/lib/applications";
import { findApplyEmail, isEmail } from "@/lib/apply-email";
import { items } from "@/lib/db";
import { rankJob } from "@/lib/job-ranking";
import { prepareApplication } from "@/lib/server-fns";
import { contactHeader, tailoredCvToText } from "@/lib/tailored-cv";

export const Route = createFileRoute("/_authed/apply")({
  head: () => ({ meta: [{ title: "Apply queue — JobPilot" }] }),
  validateSearch: (search) => ({ job: typeof search.job === "string" ? search.job : undefined }),
  component: ApplyQueuePage,
});

const OPEN = ["awaiting_approval", "unconfirmed", "sending"];
const MAX_TEXT = 16000;
const EMPTY = { jobs: [], applications: [], resumes: [], drafts: [], profile: null, preferences: null };

const roleKey = (company, title) => `${String(company || "").trim()}|${String(title || "").trim()}`.toLowerCase();
const strings = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === "string" && item.trim()) : []);

function ApplyQueuePage() {
  const search = Route.useSearch();
  const runPrepare = useServerFn(prepareApplication);
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [resumeId, setResumeId] = useState("");
  const [current, setCurrent] = useState(null); // { job, draft, error } shown in the dialog
  const preparing = useRef(new Set());
  const { jobs, applications, resumes, drafts, profile, preferences } = data;

  const load = async () => {
    const [jobResult, applicationResult, resumeResult, profileResult, preferenceResult, draftResult] = await Promise.all([
      base44.entities.Job.list({ limit: 200, sort: "-created_date" }),
      base44.entities.Application.list({ limit: 300, sort: "-created_date" }),
      base44.entities.Resume.list({ limit: 50 }),
      base44.entities.UserProfile.list({ limit: 1 }),
      base44.entities.CareerPreferences.list({ limit: 1 }),
      base44.entities.ApplicationDraft.list({ limit: 300, sort: "-created_date" }),
    ]);
    setData({
      jobs: items(jobResult),
      applications: items(applicationResult),
      resumes: items(resumeResult),
      profile: items(profileResult)[0] || null,
      preferences: items(preferenceResult)[0] || null,
      drafts: items(draftResult),
    });
  };

  useEffect(() => {
    load()
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  const resume =
    resumes.find((item) => item.id === resumeId) || resumes.find((item) => item.is_default) || resumes[0] || null;
  const openDrafts = drafts.filter((draft) => OPEN.includes(draft.status));

  const queue = useMemo(() => {
    // A role that is only saved still needs applying to; one with a pack is already in hand.
    const handled = [
      ...applications.filter((application) => application.status !== "saved"),
      ...drafts,
    ];
    const ids = new Set(handled.map((item) => item.job_id).filter(Boolean));
    const roles = new Set(handled.map((item) => roleKey(item.company, item.job_title)));
    return jobs
      .filter((job) => !job.is_demo && !ids.has(job.id) && !roles.has(roleKey(job.company, job.title)))
      .map((job) => ({ job, fit: rankJob(job, profile, preferences) }))
      .filter(({ job, fit }) => !fit.excluded || job.id === search.job)
      .sort((a, b) => (b.job.id === search.job) - (a.job.id === search.job) || b.fit.score - a.fit.score)
      .slice(0, 30);
  }, [jobs, applications, drafts, profile, preferences, search.job]);

  const candidate = profileText(profile, preferences);
  // The résumé a pack was made from, not whichever one is selected now.
  const sourceFor = (draft) =>
    `${resumes.find((item) => item.id === draft.resume_id)?.text_content || ""}\n${candidate}`;

  const prepare = async (job) => {
    if (preparing.current.has(job.id)) {
      setCurrent({ job });
      return;
    }
    preparing.current.add(job.id);
    setCurrent({ job });
    // Only touch the dialog if it still shows this job: the user may have closed it and moved on.
    const show = (next) => setCurrent((shown) => (shown?.job.id === job.id ? { job, ...next } : shown));
    try {
      const resumeText = resume.text_content.trim().slice(0, MAX_TEXT);
      const payload = jobPayload(job);
      const pack = await runPrepare({
        data: {
          job: { ...payload, description: payload.description.slice(0, MAX_TEXT) },
          profile: candidate.slice(0, 8000),
          resumeText,
          candidateName: profile?.full_name || "",
        },
      });
      const cv = tailoredCvToText(pack?.tailored_cv, contactHeader(profile, resumeText));
      const letter = String(pack?.cover_letter || "").trim();
      if (!cv || !letter) throw new Error("The AI returned an incomplete application. Please try again.");

      const score = Number(pack.match_score);
      const draft = await base44.entities.ApplicationDraft.create({
        job_id: job.id,
        job_title: job.title,
        company: job.company,
        location: job.location || "",
        source_url: job.source_url || "",
        source: job.source || "",
        apply_email: isEmail(job.apply_email) ? job.apply_email : findApplyEmail(job.description),
        email_subject:
          String(pack.email_subject || "").replace(/\s+/g, " ").trim().slice(0, 200) ||
          `Application for ${job.title}${profile?.full_name ? ` - ${profile.full_name}` : ""}`.slice(0, 200),
        tailored_resume: cv,
        cover_letter: letter,
        resume_id: resume.id,
        resume_name: resume.name || "",
        ...(Number.isFinite(score) ? { match_score: Math.min(100, Math.max(0, score)) } : {}),
        match_reason: String(pack.match_reason || ""),
        concerns: strings(pack.concerns),
        summary: String(pack.summary || ""),
        requirements: strings(pack.requirements),
        checklist: strings(pack.checklist),
        status: "awaiting_approval",
      });
      setData((state) => ({ ...state, drafts: [draft, ...state.drafts] }));
      show({ draft });
    } catch (error) {
      show({ error: error?.message || "The application could not be prepared. Please try again." });
    } finally {
      preparing.current.delete(job.id);
    }
  };

  const reviewProps = (draft) => ({
    draft,
    sourceText: sourceFor(draft),
    onEdit: (fields) =>
      setData((state) => ({
        ...state,
        drafts: state.drafts.map((item) => (item.id === draft.id ? { ...item, ...fields } : item)),
      })),
    onDone: async () => {
      setCurrent(null);
      await load().catch(() => toast.error("The queue could not be refreshed. Reload the page."));
    },
    onSkip: async () => {
      try {
        await base44.entities.ApplicationDraft.update(draft.id, { status: "skipped" });
      } catch {
        toast.error("This could not be skipped. Please try again.");
        return;
      }
      setCurrent(null);
      setData((state) => ({
        ...state,
        drafts: state.drafts.map((item) => (item.id === draft.id ? { ...item, status: "skipped" } : item)),
      }));
    },
  });

  const readable = Boolean(resume?.text_content?.trim());

  return (
    <div>
      <PageHeader
        title="Apply queue"
        description="Roles you have not applied to yet, best fit first. JobPilot tailors your CV and writes the letter, and sends them only when you approve."
      />

      {loading ? (
        <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
          <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
        </div>
      ) : loadError ? (
        <EmptyState icon={Send} title="Your queue could not be loaded" description="Check your connection and reload the page." />
      ) : (
        <>
          {openDrafts.length ? (
            <section className="mb-6 space-y-3">
              <p className="text-[11.5px] font-semibold text-muted-foreground">
                {openDrafts.length} application{openDrafts.length === 1 ? "" : "s"} waiting for you
              </p>
              {openDrafts.map((draft) => (
                // While a pack is open in the dialog, its card stays closed so edits live in one place.
                <ApplyApprovalCard key={`${draft.id}:${draft.status}:${draft.id === current?.draft?.id}`} {...reviewProps(draft)} />
              ))}
            </section>
          ) : null}

          {queue.length === 0 ? (
            <EmptyState
              icon={Send}
              title="Nothing waiting to apply"
              description="New roles that match your profile land here. Check for new jobs on Find jobs, follow a company, or add a role yourself."
              action={
                <Button asChild className="bg-primary text-primary-foreground">
                  <Link to="/jobs">Find jobs</Link>
                </Button>
              }
            />
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11.5px] text-muted-foreground">
                  {queue.length} role{queue.length === 1 ? "" : "s"} ready to prepare
                </p>
                {resumes.length > 1 ? (
                  <Select value={resume?.id} onValueChange={setResumeId}>
                    <SelectTrigger aria-label="Résumé to tailor" className="h-8 w-[240px] text-[11.5px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {resumes.map((item) => (
                        <SelectItem key={item.id} value={item.id}>Tailor from: {item.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
              </div>
              {!readable ? (
                <p className="mb-3 rounded-lg border border-chart-5/40 bg-chart-5/10 p-3 text-[12px]">
                  {resume ? `"${resume.name}" has no readable text to tailor. ` : "Add your résumé first, so there is something to tailor. "}
                  <Link to="/resumes" className="font-semibold text-brand-violet">Open Résumé Manager</Link>
                </p>
              ) : null}
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {queue.map(({ job, fit }) => (
                  <ApplyQueueCard key={job.id} job={job} fit={fit} disabled={!readable} onPrepare={prepare} />
                ))}
              </div>
            </>
          )}
        </>
      )}

      <ApplyPackDialog
        job={current?.job}
        error={current?.error}
        onClose={() => setCurrent(null)}
        {...(current?.draft ? reviewProps(current.draft) : {})}
      />
    </div>
  );
}
