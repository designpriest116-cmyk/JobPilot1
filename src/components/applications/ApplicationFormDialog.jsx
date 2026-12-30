import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { INDUSTRIES, STATUSES, STATUS_META } from "@/lib/constants";
import { toDateInput } from "@/lib/format";

const EMPTY = {
  company: "",
  job_title: "",
  status: "saved",
  application_date: "",
  location: "",
  salary: "",
  industry: "",
  job_url: "",
  job_source: "",
  job_description: "",
  recruiter_name: "",
  recruiter_email: "",
  resume_id: "",
  notes: "",
  application_deadline: "",
  next_follow_up_date: "",
  interview_date: "",
};

export default function ApplicationFormDialog({ open, onOpenChange, onSave, initial, resumes = [] }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm({
      ...EMPTY,
      ...(initial || {}),
      application_date: toDateInput(initial?.application_date) || "",
      application_deadline: toDateInput(initial?.application_deadline),
      next_follow_up_date: toDateInput(initial?.next_follow_up_date),
      interview_date: toDateInput(initial?.interview_date),
      resume_id: initial?.resume_id || "",
    });
  }, [open, initial]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!form.company.trim() || !form.job_title.trim()) {
      setError("Company and job title are required.");
      return;
    }
    setSaving(true);
    try {
      const resume = resumes.find((item) => item.id === form.resume_id);
      await onSave({
        ...form,
        application_date: form.application_date || new Date().toISOString(),
        application_deadline: form.application_deadline || null,
        next_follow_up_date: form.next_follow_up_date || null,
        interview_date: form.interview_date || null,
        resume_id: form.resume_id || "",
        resume_name: resume?.name || initial?.resume_name || "",
      });
      onOpenChange(false);
    } catch {
      setError("We could not save this application. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-[640px] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial?.id ? "Edit application" : "Add an application"}</DialogTitle>
          <DialogDescription>
            Track a role you have saved, applied to, or heard back from. You can change anything later.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="company">Company *</Label>
              <Input id="company" value={form.company} onChange={(e) => update("company", e.target.value)} placeholder="Lumen Health" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-title">Job title *</Label>
              <Input id="job-title" value={form.job_title} onChange={(e) => update("job_title", e.target.value)} placeholder="Product Designer" />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(value) => update("status", value)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>{STATUS_META[status].label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="applied">Date saved or applied</Label>
              <Input id="applied" type="date" value={form.application_date} onChange={(e) => update("application_date", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="location">Location</Label>
              <Input id="location" value={form.location} onChange={(e) => update("location", e.target.value)} placeholder="Lagos, Nigeria" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="salary">Salary</Label>
              <Input id="salary" value={form.salary} onChange={(e) => update("salary", e.target.value)} placeholder="NGN 700,000" />
            </div>
            <div className="space-y-1.5">
              <Label>Industry</Label>
              <Select value={form.industry || undefined} onValueChange={(value) => update("industry", value)}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  {INDUSTRIES.map((industry) => <SelectItem key={industry} value={industry}>{industry}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Résumé used</Label>
              <Select value={form.resume_id || "none"} onValueChange={(value) => update("resume_id", value === "none" ? "" : value)}>
                <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not specified</SelectItem>
                  {resumes.map((resume) => (
                    <SelectItem key={resume.id} value={resume.id}>{resume.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-url">Job URL</Label>
              <Input id="job-url" value={form.job_url} onChange={(e) => update("job_url", e.target.value)} placeholder="https://…" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-source">Source</Label>
              <Input id="job-source" value={form.job_source} onChange={(e) => update("job_source", e.target.value)} placeholder="Company careers page" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="recruiter">Recruiter name</Label>
              <Input id="recruiter" value={form.recruiter_name} onChange={(e) => update("recruiter_name", e.target.value)} placeholder="Amaka Nwosu" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="recruiter-email">Recruiter email</Label>
              <Input id="recruiter-email" type="email" value={form.recruiter_email} onChange={(e) => update("recruiter_email", e.target.value)} placeholder="recruiter@company.com" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deadline">Application deadline</Label>
              <Input id="deadline" type="date" value={form.application_deadline} onChange={(e) => update("application_deadline", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="follow-up">Next follow-up</Label>
              <Input id="follow-up" type="date" value={form.next_follow_up_date} onChange={(e) => update("next_follow_up_date", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="interview">Interview date</Label>
              <Input id="interview" type="date" value={form.interview_date} onChange={(e) => update("interview_date", e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Job description</Label>
            <Textarea id="description" rows={4} value={form.job_description} onChange={(e) => update("job_description", e.target.value)} placeholder="Paste the description so the AI tools can work with it." />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" rows={3} value={form.notes} onChange={(e) => update("notes", e.target.value)} placeholder="Referral contact, portfolio link, anything worth remembering." />
          </div>

          {error ? <p className="text-[12px] text-destructive">{error}</p> : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">
              {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              {initial?.id ? "Save changes" : "Add application"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}