import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function LogEmailDialog({ open, onOpenChange, onSave, applications = [] }) {
  const [form, setForm] = useState({ subject: "", from_address: "", body: "", received_date: "", application_id: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm({
      subject: "",
      from_address: "",
      body: "",
      received_date: new Date().toISOString().slice(0, 10),
      application_id: "",
    });
    setError("");
  }, [open]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!form.subject.trim()) {
      setError("Add the email subject.");
      return;
    }
    setSaving(true);
    try {
      await onSave(form);
      onOpenChange(false);
    } catch {
      setError("This email could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Log a career email</DialogTitle>
          <DialogDescription>
            Paste an email you received. JobPilot will suggest a category, which you can correct before it counts.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="email-subject">Subject *</Label>
            <Input id="email-subject" value={form.subject} onChange={(event) => update("subject", event.target.value)} placeholder="Interview invitation — Product Designer" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="email-from">From</Label>
              <Input id="email-from" value={form.from_address} onChange={(event) => update("from_address", event.target.value)} placeholder="recruiter@company.com" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email-date">Received</Label>
              <Input id="email-date" type="date" value={form.received_date} onChange={(event) => update("received_date", event.target.value)} />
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
            <Label htmlFor="email-body">Email body</Label>
            <Textarea id="email-body" rows={6} value={form.body} onChange={(event) => update("body", event.target.value)} placeholder="Paste the email text so it can be classified accurately." />
          </div>

          {error ? <p className="text-[12px] text-destructive">{error}</p> : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">
              {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              Save and classify
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}