import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import EmptyState from "@/components/common/EmptyState";
import StatusBadge from "@/components/common/StatusBadge";
import ApplicationChecklist from "@/components/applications/ApplicationChecklist";
import ApplicationDocuments from "@/components/applications/ApplicationDocuments";
import ActivityFeed from "@/components/applications/ActivityFeed";
import ApplicationFormDialog from "@/components/applications/ApplicationFormDialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { isSubmitted, STATUSES, STATUS_META, REMINDER_TYPES } from "@/lib/constants";
import { formatDate, toDateInput } from "@/lib/format";
import { items } from "@/lib/db";
import { changeApplicationStatus, deleteApplicationRecords, logActivity, logStatusChange } from "@/lib/applications";

export const Route = createFileRoute("/_authed/applications/$applicationId")({
  head: () => ({ meta: [{ title: "Application — JobPilot" }] }),
  component: ApplicationDetailPage,
});

function ApplicationDetailPage() {
  const { applicationId } = Route.useParams();
  const navigate = useNavigate();

  const [application, setApplication] = useState(null);
  const [activities, setActivities] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [followUp, setFollowUp] = useState({ title: "", type: "follow_up", due_date: "" });
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  const load = async () => {
    try {
      const record = await base44.entities.Application.get(applicationId);
      setApplication(record);
      setNotes(record.notes || "");
      const [activityResult, documentResult, reminderResult, resumeResult] = await Promise.all([
        base44.entities.ApplicationActivity.filter({ application_id: applicationId }, { limit: 100, sort: "-created_date" }),
        base44.entities.ApplicationDocument.filter({ application_id: applicationId }, { limit: 50 }),
        base44.entities.Reminder.filter({ application_id: applicationId }, { limit: 50 }),
        base44.entities.Resume.list({ limit: 50 }),
      ]);
      setActivities(items(activityResult));
      setDocuments(items(documentResult));
      setReminders(items(reminderResult).sort((a, b) => new Date(a.due_date) - new Date(b.due_date)));
      setResumes(items(resumeResult));
    } catch {
      setMissing(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applicationId]);

  const changeStatus = async (status) => {
    if (application.status === status) return;
    const changes = await changeApplicationStatus(application, status);
    setApplication({ ...application, ...changes });
    await load();
  };

  const toggleCompleted = async (value) => {
    const completed = value === true;
    await base44.entities.Application.update(application.id, { completed });
    await logActivity(application.id, "note", completed ? "Marked as completed." : "Reopened.");
    setApplication({ ...application, completed });
    toast.success(completed ? "Marked as completed." : "Application reopened.");
  };

  const saveApplication = async (payload) => {
    await base44.entities.Application.update(application.id, payload);
    if (payload.status !== application.status) await logStatusChange(application, payload.status);
    await logActivity(application.id, "note", "Application details updated.");
    toast.success("Application updated.");
    await load();
  };

  const saveNotes = async () => {
    setSavingNotes(true);
    try {
      await base44.entities.Application.update(application.id, { notes });
      await logActivity(application.id, "note", "Notes updated.");
      toast.success("Notes saved.");
      await load();
    } finally {
      setSavingNotes(false);
    }
  };

  const scheduleFollowUp = async (event) => {
    event.preventDefault();
    if (!followUp.due_date) {
      toast.error("Choose a date for the follow-up.");
      return;
    }
    setSavingFollowUp(true);
    try {
      const label = `${application.job_title} at ${application.company}`;
      await base44.entities.Reminder.create({
        title: followUp.title || `Follow up on ${application.company}`,
        type: followUp.type,
        due_date: followUp.due_date,
        application_id: application.id,
        application_label: label,
      });
      await base44.entities.Application.update(application.id, {
        next_follow_up_date: followUp.due_date,
        last_activity_date: new Date().toISOString(),
      });
      await base44.entities.Notification.create({
        title: "Follow-up scheduled",
        message: `${followUp.title || "Follow-up"} for ${application.company} on ${formatDate(followUp.due_date)}.`,
        link: `/applications/${application.id}`,
        type: "reminder",
      });
      await logActivity(application.id, "reminder", `Follow-up scheduled for ${formatDate(followUp.due_date)}.`);
      setFollowUp({ title: "", type: "follow_up", due_date: "" });
      toast.success("Follow-up scheduled.");
      await load();
    } finally {
      setSavingFollowUp(false);
    }
  };

  const deleteApplication = async () => {
    await deleteApplicationRecords(application.id);
    toast.success("Application deleted.");
    navigate({ to: "/applications", replace: true });
  };

  if (loading) {
    return (
      <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
        <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
      </div>
    );
  }

  if (missing || !application) {
    return (
      <EmptyState
        icon={ArrowLeft}
        title="Application not found"
        description="This application may have been deleted."
        action={<Button asChild><Link to="/applications">Back to applications</Link></Button>}
      />
    );
  }

  return (
    <div className="space-y-5">
      <Link to="/applications" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to applications
      </Link>

      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[21px] font-extrabold tracking-[-0.035em]">{application.job_title}</h1>
              <StatusBadge status={application.status} />
            </div>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {application.company}
              {application.location ? ` · ${application.location}` : ""}
              {application.salary ? ` · ${application.salary}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-[12px] font-semibold">
              <Checkbox
                checked={!!application.completed}
                onCheckedChange={toggleCompleted}
                aria-label="Mark application completed"
              />
              Completed
            </label>
            <Select value={application.status} onValueChange={changeStatus}>
              <SelectTrigger className="h-9 w-[140px] text-[12px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUSES.map((status) => <SelectItem key={status} value={status}>{STATUS_META[status].label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => setEditOpen(true)} className="gap-1.5">
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
            {application.job_url ? (
              <Button variant="outline" asChild className="gap-1.5">
                <a href={application.job_url} target="_blank" rel="noreferrer noopener">
                  Listing <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            ) : null}
            <Button variant="ghost" onClick={() => setDeleteOpen(true)} className="gap-1.5 text-destructive hover:bg-destructive/10">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 border-t border-border/70 pt-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            [isSubmitted(application.status) ? "Applied" : "Saved", formatDate(application.application_date)],
            ["Deadline", application.application_deadline ? formatDate(application.application_deadline) : "Not set"],
            ["Next follow-up", application.next_follow_up_date ? formatDate(application.next_follow_up_date) : "Not set"],
            ["Interview", application.interview_date ? formatDate(application.interview_date) : "Not scheduled"],
            ["Résumé used", application.resume_name || "Not specified"],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">{label}</p>
              <p className="text-[12.5px] font-semibold">{value}</p>
            </div>
          ))}
        </div>

        {application.recruiter_name || application.recruiter_email ? (
          <div className="mt-4 rounded-xl border border-border/70 bg-secondary/40 px-3 py-2.5">
            <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">Recruiter</p>
            <p className="text-[12.5px] font-semibold">
              {application.recruiter_name || "Name not saved"}
              {application.recruiter_email ? ` · ${application.recruiter_email}` : ""}
            </p>
          </div>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <ApplicationChecklist application={application} />

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[13.5px] font-bold">Notes</h2>
              <Button size="sm" onClick={saveNotes} disabled={savingNotes} variant="outline">
                {savingNotes ? <Loader2 className="mr-1.5 h-3 w-3 animate-spin" /> : null} Save notes
              </Button>
            </div>
            <Textarea
              rows={5}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Interview feedback, follow-up details, contacts…"
            />
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13.5px] font-bold">Job description</h2>
            {application.job_description ? (
              <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-foreground/90">
                {application.job_description}
              </p>
            ) : (
              <p className="text-[12px] text-muted-foreground">
                No description saved. Add one from Edit so the AI tools can analyse this role.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 text-[13.5px] font-bold">History</h2>
            <ActivityFeed activities={activities} />
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 text-[13.5px] font-bold">Schedule a follow-up</h2>
            <form onSubmit={scheduleFollowUp} className="space-y-2.5">
              <div className="space-y-1">
                <Label htmlFor="follow-title" className="text-[11px]">Title</Label>
                <Input
                  id="follow-title"
                  value={followUp.title}
                  onChange={(event) => setFollowUp((current) => ({ ...current, title: event.target.value }))}
                  placeholder={`Follow up with ${application.company}`}
                  className="h-9 text-[12px]"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Type</Label>
                <Select value={followUp.type} onValueChange={(value) => setFollowUp((current) => ({ ...current, type: value }))}>
                  <SelectTrigger className="h-9 text-[12px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {REMINDER_TYPES.map((type) => <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="follow-date" className="text-[11px]">Date</Label>
                <Input
                  id="follow-date"
                  type="date"
                  value={followUp.due_date}
                  onChange={(event) => setFollowUp((current) => ({ ...current, due_date: event.target.value }))}
                  className="h-9 text-[12px]"
                />
              </div>
              <Button type="submit" disabled={savingFollowUp} className="w-full gap-1.5 bg-primary text-primary-foreground">
                {savingFollowUp ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Schedule
              </Button>
            </form>

            {reminders.length ? (
              <ul className="mt-3 space-y-1.5 border-t border-border/70 pt-3">
                {reminders.slice(0, 4).map((reminder) => (
                  <li key={reminder.id} className="flex items-center justify-between text-[11px]">
                    <span className="truncate text-muted-foreground">{reminder.title}</span>
                    <span className={reminder.completed ? "text-muted-foreground" : "font-semibold text-brand-violet"}>
                      {formatDate(reminder.due_date)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <ApplicationDocuments applicationId={application.id} documents={documents} onChange={load} />

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13.5px] font-bold">AI tools for this role</h2>
            <div className="space-y-2">
              <Button asChild variant="outline" className="w-full justify-start text-[12px]">
                <Link to="/studio/cover-letter" search={{ job: application.id }}>Cover letter</Link>
              </Button>
              <Button asChild variant="outline" className="w-full justify-start text-[12px]">
                <Link to="/studio/tailor" search={{ job: application.id }}>Tailor résumé</Link>
              </Button>
              <Button asChild variant="outline" className="w-full justify-start text-[12px]">
                <Link to="/studio/ats" search={{ job: application.id }}>ATS analysis</Link>
              </Button>
              <Button asChild variant="outline" className="w-full justify-start text-[12px]">
                <Link to="/studio/interview" search={{ job: application.id }}>Interview prep</Link>
              </Button>
            </div>
          </section>
        </div>
      </div>

      <ApplicationFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        onSave={saveApplication}
        initial={application}
        resumes={resumes}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this application?</AlertDialogTitle>
            <AlertDialogDescription>
              {application.job_title} at {application.company} will be removed with its history, checklist, reminders and documents. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteApplication} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}