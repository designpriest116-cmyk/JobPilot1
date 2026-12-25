import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { REMINDER_TYPES } from "@/lib/constants";
import { toDateTimeInput } from "@/lib/format";

export default function ReminderDialog({ open, onOpenChange, onSave, applications = [], initial }) {
  const [form, setForm] = useState({ title: "", type: "follow_up", due_date: "", notes: "", application_id: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm({
      title: initial?.title || "",
      type: initial?.type || "follow_up",
      due_date: toDateTimeInput(initial?.due_date) || "",
      notes: initial?.notes || "",
      application_id: initial?.application_id || "",
    });
    setError("");
  }, [open, initial]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!form.title.trim()) {
      setError("Give the reminder a title.");
      return;
    }
    if (!form.due_date) {
      setError("Choose when this reminder is due.");
      return;
    }
    setSaving(true);
    try {
      const application = applications.find((item) => item.id === form.application_id);
      await onSave({
        ...form,
        application_label: application ? `${application.job_title} at ${application.company}` : "",
      });
      onOpenChange(false);
    } catch {
      setError("This reminder could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[520px]">
        <DialogHeader>
          <DialogTitle>{initial?.id ? "Edit reminder" : "New reminder"}</DialogTitle>
          <DialogDescription>Interviews, deadlines and follow-ups you do not want to forget.</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="reminder-title">Title *</Label>
            <Input id="reminder-title" value={form.title} onChange={(event) => update("title", event.target.value)} placeholder="Follow up with Lumen Health" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={form.type} onValueChange={(value) => update("type", value)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REMINDER_TYPES.map((type) => <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reminder-date">Due *</Label>
              <Input id="reminder-date" type="datetime-local" value={form.due_date} onChange={(event) => update("due_date", event.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Related application</Label>
            <Select value={form.application_id || "none"} onValueChange={(value) => update("application_id", value === "none" ? "" : value)}>
              <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No application</SelectItem>
                {applications.map((application) => (
                  <SelectItem key={application.id} value={application.id}>
                    {application.company} — {application.job_title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reminder-notes">Notes</Label>
            <Textarea id="reminder-notes" rows={3} value={form.notes} onChange={(event) => update("notes", event.target.value)} placeholder="Anything you need at that moment." />
          </div>

          {error ? <p className="text-[12px] text-destructive">{error}</p> : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">
              {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              {initial?.id ? "Save changes" : "Create reminder"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}