import { useState } from "react";
import { Loader2 } from "lucide-react";

import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { findApplyEmail } from "@/lib/apply-email";

// Search results only carry a short extract. A CV tailored to that would be guesswork, so
// the user adds the real posting first.
export default function FullDescriptionForm({ job, onSaved }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setSaving(true);
    setError("");
    const description = text.trim();
    const fields = { description, partial_description: false, apply_email: job.apply_email || findApplyEmail(description) };
    try {
      await base44.entities.Job.update(job.id, fields);
      onSaved(fields);
    } catch {
      setError("This could not be saved. Please try again.");
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 space-y-2 rounded-lg border border-chart-5/40 bg-chart-5/10 p-3">
      <Label htmlFor="full-description">This is only an extract. Open the original posting and paste the full description here.</Label>
      <Textarea id="full-description" rows={6} value={text} maxLength={15000} onChange={(event) => setText(event.target.value)} />
      {error ? <p role="alert" className="text-[12px] text-destructive">{error}</p> : null}
      <Button size="sm" onClick={save} disabled={saving || text.trim().length < 100}>
        {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
        Save description
      </Button>
    </div>
  );
}
