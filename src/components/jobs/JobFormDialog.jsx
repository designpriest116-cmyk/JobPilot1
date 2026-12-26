import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { findApplyEmail, isEmail } from "@/lib/apply-email";
import { CURRENCIES, EMPLOYMENT_TYPES, INDUSTRIES, JOB_LEVELS, REMOTE_TYPES } from "@/lib/constants";
import { importJobFromLink } from "@/lib/server-fns";

const EMPTY = {
  title: "",
  company: "",
  location: "",
  country: "",
  remote_type: "Remote",
  employment_type: "Full-time",
  career_level: "Mid level",
  salary_min: "",
  salary_max: "",
  salary_currency: "NGN",
  industry: "",
  source: "Manually added",
  source_url: "",
  apply_email: "",
  date_posted: "",
  application_deadline: "",
  description: "",
  eligibility_info: "",
};

export default function JobFormDialog({ open, onOpenChange, onSave, initial }) {
  const [form, setForm] = useState({ ...EMPTY, ...(initial || {}) });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const runImport = useServerFn(importJobFromLink);
  const [link, setLink] = useState("");
  const [reading, setReading] = useState(false);
  const [readNote, setReadNote] = useState("");
  const [linkError, setLinkError] = useState("");

  const readLink = async () => {
    setReading(true);
    setLinkError("");
    setReadNote("");
    try {
      const job = await runImport({ data: { url: link } });
      const filled = Object.fromEntries(Object.entries(job).filter(([, value]) => value !== ""));
      // Start from a clean form, so nothing from an earlier link is mixed into this job.
      setForm({ ...EMPTY, ...filled });
      setReadNote("Details filled in from the page. Check them before you save.");
    } catch (err) {
      setLinkError(err?.message || "That page could not be read. Copy the details in by hand.");
    } finally {
      setReading(false);
    }
  };

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!form.title.trim() || !form.company.trim()) {
      setError("Job title and company are required.");
      return;
    }
    const applyEmail = String(form.apply_email || "").trim();
    if (applyEmail && !isEmail(applyEmail)) {
      setError("Enter one valid application email, or leave it empty.");
      return;
    }
    setSaving(true);
    try {
      await onSave({
        ...form,
        apply_email: applyEmail || findApplyEmail(form.description),
        salary_min: form.salary_min === "" ? null : Number(form.salary_min),
        salary_max: form.salary_max === "" ? null : Number(form.salary_max),
        date_posted: form.date_posted || new Date().toISOString(),
        last_verified_date: new Date().toISOString(),
      });
      setForm(EMPTY);
      setLink("");
      setReadNote("");
      onOpenChange(false);
    } catch {
      setError("We could not save this job. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-[640px] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add a job</DialogTitle>
          <DialogDescription>
            Paste a link to the job and let JobPilot read it, or fill in the details yourself.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="job-link">Link to the job</Label>
            <div className="flex gap-2">
              <Input
                id="job-link"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault(); // Enter here reads the link; it must not save the form.
                  if (link.trim() && !reading) readLink();
                }}
                placeholder="https://company.com/careers/product-designer"
              />
              <Button type="button" variant="outline" onClick={readLink} disabled={reading || !link.trim()}>
                {reading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                Read page
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {readNote || "Works on many company career pages. LinkedIn, Indeed and Glassdoor do not allow it."}
            </p>
            {linkError ? <p role="alert" className="text-[12px] text-destructive">{linkError}</p> : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="job-title">Job title *</Label>
              <Input id="job-title" value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="Product Designer" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-company">Company *</Label>
              <Input id="job-company" value={form.company} onChange={(e) => update("company", e.target.value)} placeholder="Lumen Health" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-location">Location</Label>
              <Input id="job-location" value={form.location} onChange={(e) => update("location", e.target.value)} placeholder="Lagos, Nigeria" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-country">Country</Label>
              <Input id="job-country" value={form.country} onChange={(e) => update("country", e.target.value)} placeholder="Nigeria" />
            </div>

            <div className="space-y-1.5">
              <Label>Work arrangement</Label>
              <Select value={form.remote_type} onValueChange={(value) => update("remote_type", value)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REMOTE_TYPES.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Employment type</Label>
              <Select value={form.employment_type} onValueChange={(value) => update("employment_type", value)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EMPLOYMENT_TYPES.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Career level</Label>
              <Select value={form.career_level} onValueChange={(value) => update("career_level", value)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {JOB_LEVELS.map((level) => <SelectItem key={level} value={level}>{level}</SelectItem>)}
                </SelectContent>
              </Select>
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

            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
              <div className="space-y-1.5">
                <Label htmlFor="salary-min">Salary min</Label>
                <Input id="salary-min" type="number" value={form.salary_min} onChange={(e) => update("salary_min", e.target.value)} placeholder="700000" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="salary-max">Salary max</Label>
                <Input id="salary-max" type="number" value={form.salary_max} onChange={(e) => update("salary_max", e.target.value)} placeholder="950000" />
              </div>
              <div className="space-y-1.5">
                <Label>Currency</Label>
                <Select value={form.salary_currency} onValueChange={(value) => update("salary_currency", value)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((currency) => <SelectItem key={currency} value={currency}>{currency}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="source-url">Original listing URL</Label>
              <Input id="source-url" value={form.source_url} onChange={(e) => update("source_url", e.target.value)} placeholder="https://…" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="apply-email">Application email (if stated)</Label>
              <Input id="apply-email" type="email" value={form.apply_email || ""} onChange={(e) => update("apply_email", e.target.value)} placeholder="careers@company.com" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="source">Source</Label>
              <Input id="source" value={form.source} onChange={(e) => update("source", e.target.value)} placeholder="Company careers page" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deadline">Application deadline</Label>
              <Input id="deadline" type="date" value={form.application_deadline} onChange={(e) => update("application_deadline", e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Job description</Label>
            <Textarea
              id="description"
              rows={6}
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
              placeholder="Paste the responsibilities, requirements and anything about eligibility."
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="eligibility">Eligibility information (optional)</Label>
            <Textarea
              id="eligibility"
              rows={2}
              value={form.eligibility_info}
              onChange={(e) => update("eligibility_info", e.target.value)}
              placeholder="Visa sponsorship, work authorisation, time zone requirements…"
            />
          </div>

          {error ? <p className="text-[12px] text-destructive">{error}</p> : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">
              {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              Save job
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}