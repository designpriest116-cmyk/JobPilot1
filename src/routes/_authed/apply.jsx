import { base44 } from "@/api/base44Client";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import PageHeader from "@/components/common/PageHeader";
import EmptyState from "@/components/common/EmptyState";
import ApplyQueueCard from "@/components/apply/ApplyQueueCard";
import ApplyPackDialog from "@/components/apply/ApplyPackDialog";
import ApplyApprovalCard from "@/components/apply/ApplyApprovalCard";
import { Button } from "@/components/ui/button";
import { items } from "@/lib/db";

export const Route = createFileRoute("/_authed/apply")({
  head: () => ({ meta: [{ title: "Apply queue — JobPilot" }] }),
  component: ApplyQueuePage,
});

function ApplyQueuePage() {
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [profile, setProfile] = useState(null);
  const [drafts, setDrafts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [approving, setApproving] = useState("");

  const load = async () => {
    const [jobResult, applicationResult, resumeResult, profileResult, draftResult] = await Promise.all([
      base44.entities.Job.list({ limit: 120, sort: "-created_date" }),
      base44.entities.Application.list({ limit: 300 }),
      base44.entities.Resume.list({ limit: 20 }),
      base44.entities.UserProfile.list({ limit: 1 }),
      base44.entities.ApplicationDraft.filter({ status: "awaiting_approval" }, { limit: 20 }),
    ]);
    setJobs(items(jobResult));
    setApplications(items(applicationResult));
    setResumes(items(resumeResult));
    setProfile(items(profileResult)[0] || null);
    setDrafts(items(draftResult));
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const queue = useMemo(() => {
    const applied = new Set(
      applications
        .flatMap((application) => [
          application.job_id ? `id:${application.job_id}` : "",
          `role:${String(application.company || "").trim().toLowerCase()}|${String(application.job_title || "")
            .trim()
            .toLowerCase()}`,
        ])
        .filter(Boolean),
    );

    return jobs
      .filter((job) => !applied.has(`id:${job.id}`))
      .filter(
        (job) =>
          !applied.has(
            `role:${String(job.company || "").trim().toLowerCase()}|${String(job.title || "").trim().toLowerCase()}`,
          ),
      )
      .slice(0, 30);
  }, [jobs, applications]);

  const profileText = useMemo(() => {
    if (!profile) return "";
    return [
      profile.full_name,
      profile.current_title,
      profile.years_experience ? `${profile.years_experience} years of experience` : "",
      profile.industry,
      (profile.skills || []).join(", "),
      (profile.preferred_locations || []).join(", "),
    ]
      .filter(Boolean)
      .join("\n");
  }, [profile]);

  const markApplied = async ({ content, resumeId, job: target }) => {
    const job = target || selected;
    if (!job) return;
    const resume = resumes.find((item) => item.id === resumeId) || null;

    const letter = await base44.entities.CoverLetter.create({
      title: `${job.title} — ${job.company}`,
      job_id: job.id,
      job_title: job.title,
      company: job.company,
      tone: "Professional",
      content,
    });

    const followUp = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const application = await base44.entities.Application.create({
      company: job.company,
      job_title: job.title,
      job_url: job.source_url || "",
      job_source: job.source || "",
      job_description: job.description || "",
      job_id: job.id,
      location: job.location || "",
      industry: job.industry || "",
      status: "applied",
      application_date: new Date().toISOString(),
      resume_id: resume?.id || "",
      resume_name: resume?.name || "",
      cover_letter_id: letter.id,
      cover_letter_name: letter.title,
      next_follow_up_date: followUp,
      last_activity_date: new Date().toISOString(),
    });

    await base44.entities.ApplicationActivity.create({
      application_id: application.id,
      type: "created",
      description: `Application sent for ${job.title} at ${job.company}, prepared in JobPilot.`,
    });

    await base44.entities.Reminder.create({
      title: `Follow up with ${job.company}`,
      type: "follow_up",
      due_date: followUp,
      application_id: application.id,
      application_label: `${job.title} at ${job.company}`,
      notes: "Created when you applied from the apply queue.",
    });

    toast.success("Application logged and a follow-up reminder set for a week from now.");
    setSelected(null);
    await load();
    return application;
  };

  // The pack is saved with its letter so it can be read, edited and approved later, even
  // after closing the app. Nothing is recorded as sent until the user approves it.
  const saveDraft = async ({ content, resumeId, pack }) => {
    const job = selected;
    if (!job) return;

    const resume = resumes.find((item) => item.id === resumeId) || null;
    const letter = await base44.entities.CoverLetter.create({
      title: `${job.title} — ${job.company}`,
      job_id: job.id,
      job_title: job.title,
      company: job.company,
      tone: "Professional",
      content,
    });

    await base44.entities.ApplicationDraft.create({
      job_id: job.id,
      job_title: job.title,
      company: job.company,
      location: job.location || "",
      source_url: job.source_url || "",
      source: job.source || "",
      cover_letter: content,
      cover_letter_id: letter.id,
      resume_id: resume?.id || "",
      resume_name: resume?.name || "",
      summary: pack?.summary || "",
      requirements: pack?.requirements || [],
      checklist: pack?.checklist || [],
      status: "awaiting_approval",
    });

    await base44.entities.Notification.create({
      title: `Ready for your approval: ${job.title}`,
      message: `${job.company} — read the letter, change anything you want, then approve it.`,
      link: "/apply",
      type: "application_approval",
    });

    toast.success("Saved for approval. It is waiting at the top of your apply queue.");
    setSelected(null);
    await load();
  };

  const approveDraft = async (draft, content) => {
    setApproving(draft.id);
    try {
      await markApplied({
        job: {
          id: draft.job_id,
          title: draft.job_title,
          company: draft.company,
          source_url: draft.source_url,
          source: draft.source,
          location: draft.location,
        },
        content,
        resumeId: draft.resume_id,
      });
      await base44.entities.ApplicationDraft.update(draft.id, {
        status: "sent",
        cover_letter: content,
        approved_at: new Date().toISOString(),
        sent_at: new Date().toISOString(),
      });
      await load();
    } finally {
      setApproving("");
    }
  };

  const skipDraft = async (draft) => {
    await base44.entities.ApplicationDraft.update(draft.id, { status: "skipped" });
    setDrafts((current) => current.filter((item) => item.id !== draft.id));
  };

  return (
    <div>
      <PageHeader
        title="Apply queue"
        description="Roles from your feeds that you have not applied to yet. JobPilot prepares the letter, the résumé and the employer's checklist, then waits for your approval."
      />

      {drafts.length ? (
        <section className="mb-5 space-y-3">
          <p className="text-[11.5px] font-semibold text-muted-foreground">
            {drafts.length} application{drafts.length === 1 ? "" : "s"} waiting for your approval
          </p>
          {drafts.map((draft) => (
            <ApplyApprovalCard
              key={draft.id}
              draft={draft}
              saving={approving === draft.id}
              onApprove={(content) => approveDraft(draft, content)}
              onSkip={() => skipDraft(draft)}
            />
          ))}
        </section>
      ) : null}

      {loading ? (
        <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
          <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
        </div>
      ) : queue.length === 0 ? (
        <EmptyState
          icon={Send}
          title="Nothing waiting to apply"
          description="New roles from the job feeds land here. Refresh the feeds from Find jobs, or add a role yourself."
          action={
            <Button asChild className="bg-primary text-primary-foreground">
              <Link to="/jobs">Find jobs</Link>
            </Button>
          }
        />
      ) : (
        <>
          <p className="mb-3 text-[11.5px] text-muted-foreground">
            {queue.length} role{queue.length === 1 ? "" : "s"} ready to prepare
          </p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {queue.map((job) => (
              <ApplyQueueCard key={job.id} job={job} onPrepare={setSelected} />
            ))}
          </div>
        </>
      )}

      <ApplyPackDialog
        open={Boolean(selected)}
        onOpenChange={(next) => {
          if (!next) setSelected(null);
        }}
        job={selected}
        resumes={resumes}
        profileText={profileText}
        candidateName={profile?.full_name || ""}
        onMarkApplied={markApplied}
        onSaveDraft={saveDraft}
      />
    </div>
  );
}