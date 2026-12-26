import { base44 } from "@/api/base44Client";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Check, Clock, Loader2, Mail, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import PageHeader from "@/components/common/PageHeader";
import EmptyState from "@/components/common/EmptyState";
import ReminderDialog from "@/components/reminders/ReminderDialog";
import CalendarSyncCard from "@/components/reminders/CalendarSyncCard";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { REMINDER_TYPES } from "@/lib/constants";
import { formatDateTime, relativeDay, daysFromNow } from "@/lib/format";
import { items } from "@/lib/db";
import { sendReminderEmail } from "@/lib/server-fns";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/reminders")({
  head: () => ({ meta: [{ title: "Reminders — JobPilot" }] }),
  validateSearch: (search) => ({ add: search.add ? Number(search.add) : undefined }),
  component: RemindersPage,
});

const TABS = [
  { value: "open", label: "Open" },
  { value: "completed", label: "Completed" },
  { value: "all", label: "All" },
];

function RemindersPage() {
  const search = Route.useSearch();
  const runSendEmail = useServerFn(sendReminderEmail);

  const [reminders, setReminders] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("open");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [emailing, setEmailing] = useState("");

  useEffect(() => {
    if (search.add === 1) setDialogOpen(true);
  }, [search.add]);

  const load = async () => {
    try {
      const [reminderResult, applicationResult] = await Promise.all([
        base44.entities.Reminder.list({ limit: 200 }),
        base44.entities.Application.list({ limit: 200, sort: "-created_date" }),
      ]);
      setReminders(items(reminderResult).sort((a, b) => new Date(a.due_date) - new Date(b.due_date)));
      setApplications(items(applicationResult));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const visible = useMemo(() => {
    if (tab === "open") return reminders.filter((reminder) => !reminder.completed);
    if (tab === "completed") return reminders.filter((reminder) => reminder.completed);
    return reminders;
  }, [reminders, tab]);

  const saveReminder = async (payload) => {
    if (editing?.id) {
      await base44.entities.Reminder.update(editing.id, payload);
      toast.success("Reminder updated.");
    } else {
      const created = await base44.entities.Reminder.create(payload);
      await base44.entities.Notification.create({
        title: "Reminder created",
        message: `${payload.title} — ${formatDateTime(payload.due_date)}`,
        link: "/reminders",
        type: "reminder",
      });
      toast.success("Reminder created.");
      return created;
    }
    await load();
  };

  const toggleComplete = async (reminder) => {
    await base44.entities.Reminder.update(reminder.id, { completed: !reminder.completed });
    setReminders((current) =>
      current.map((item) => (item.id === reminder.id ? { ...item, completed: !item.completed } : item)),
    );
  };

  const snooze = async (reminder) => {
    const base = reminder.due_date ? new Date(reminder.due_date) : new Date();
    const next = new Date(Math.max(base.getTime(), Date.now()) + 24 * 60 * 60 * 1000);
    await base44.entities.Reminder.update(reminder.id, { due_date: next.toISOString(), snoozed_until: next.toISOString() });
    toast.success("Snoozed for one day.");
    await load();
  };

  const sendEmail = async (reminder) => {
    setEmailing(reminder.id);
    try {
      const result = await runSendEmail({ data: { reminderId: reminder.id } });
      toast.success(`Reminder emailed to ${result.email}.`);
      await load();
    } catch (error) {
      toast.error(error?.message || "The email could not be sent.");
    } finally {
      setEmailing("");
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    await base44.entities.Reminder.delete(pendingDelete.id);
    setReminders((current) => current.filter((item) => item.id !== pendingDelete.id));
    setPendingDelete(null);
    toast.success("Reminder deleted.");
  };

  return (
    <div>
      <PageHeader
        title="Reminders"
        description="Interviews, assessment deadlines and follow-ups — so silence never turns into a missed opportunity."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
            className="gap-1.5 bg-primary text-primary-foreground"
          >
            <Plus className="h-3.5 w-3.5" /> New reminder
          </Button>
        }
      />

      <div className="mb-4 flex gap-1.5">
        {TABS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setTab(item.value)}
            className={cn(
              "rounded-full border px-3 py-1 text-[11px] font-semibold transition",
              tab === item.value
                ? "border-brand-violet bg-brand-violet/10 text-brand-violet"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <CalendarSyncCard />

      {loading ? (
        <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
          <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={tab === "completed" ? "Nothing completed yet" : "No reminders"}
          description="Create a reminder for a follow-up, interview or deadline. You can also email it to yourself."
          action={
            <Button onClick={() => setDialogOpen(true)} className="bg-primary text-primary-foreground">
              Create a reminder
            </Button>
          }
        />
      ) : (
        <div className="space-y-2">
          {visible.map((reminder) => {
            const overdue = !reminder.completed && daysFromNow(reminder.due_date) < 0;
            return (
              <div
                key={reminder.id}
                className={cn(
                  "flex flex-wrap items-start gap-3 rounded-xl border bg-card p-3.5",
                  overdue ? "border-destructive/40" : "border-border",
                  reminder.completed && "opacity-60",
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleComplete(reminder)}
                  aria-label={reminder.completed ? "Mark as open" : "Mark as complete"}
                  className={cn(
                    "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border",
                    reminder.completed ? "border-brand-lime bg-brand-lime/20 text-brand-lime" : "border-border text-transparent hover:border-brand-violet",
                  )}
                >
                  <Check className="h-3 w-3" />
                </button>

                <div className="min-w-0 flex-1">
                  <p className={cn("text-[12.5px] font-semibold", reminder.completed && "line-through")}>{reminder.title}</p>
                  <p className="text-[10.5px] text-muted-foreground">
                    {REMINDER_TYPES.find((type) => type.value === reminder.type)?.label || "Reminder"}
                    {reminder.application_label ? ` · ${reminder.application_label}` : ""}
                  </p>
                  {reminder.notes ? <p className="mt-1 text-[11px] text-muted-foreground">{reminder.notes}</p> : null}
                </div>

                <div className="flex flex-col items-end gap-1">
                  <span className={cn("text-[11px] font-semibold", overdue ? "text-destructive" : "text-brand-violet")}>
                    {formatDateTime(reminder.due_date)}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{relativeDay(reminder.due_date)}</span>
                </div>

                <div className="flex items-center gap-0.5">
                  {!reminder.completed ? (
                    <button
                      type="button"
                      onClick={() => snooze(reminder)}
                      title="Snooze one day"
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      <Clock className="h-3 w-3" /> Snooze
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => sendEmail(reminder)}
                    disabled={emailing === reminder.id}
                    title="Email me this reminder"
                    className="grid h-6 w-6 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    {emailing === reminder.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Mail className="h-3 w-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(reminder);
                      setDialogOpen(true);
                    }}
                    aria-label="Edit reminder"
                    className="grid h-6 w-6 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(reminder)}
                    aria-label="Delete reminder"
                    className="grid h-6 w-6 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ReminderDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSave={saveReminder}
        applications={applications}
        initial={editing}
      />

      <AlertDialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this reminder?</AlertDialogTitle>
            <AlertDialogDescription>{pendingDelete?.title} will be removed. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}