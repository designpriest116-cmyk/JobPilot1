import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { Loader2, Upload, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RESUME_CATEGORIES } from "@/lib/constants";
import { extractResumeText } from "@/lib/server-fns";
import { MAX_UPLOAD_MB, RESUME_ACCEPT, uploadProblem } from "@/lib/uploads";
import { useServerFn } from "@tanstack/react-start";

export default function ResumeDialog({ open, onOpenChange, onSave, initial }) {
  const runExtract = useServerFn(extractResumeText);
  const [form, setForm] = useState({ name: "", category: "General", text_content: "", file_uri: "", file_name: "", file_type: "", size_kb: 0 });
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm({
      name: initial?.name || "",
      category: initial?.category || "General",
      text_content: initial?.text_content || "",
      file_uri: initial?.file_uri || "",
      file_name: initial?.file_name || "",
      file_type: initial?.file_type || "",
      size_kb: initial?.size_kb || 0,
    });
    setError("");
  }, [open, initial]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const problem = uploadProblem(file, RESUME_ACCEPT);
    if (problem) {
      setError(problem);
      event.target.value = "";
      return;
    }
    setUploading(true);
    setError("");
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      setForm((current) => ({
        ...current,
        file_uri,
        file_name: file.name,
        file_type: file.type || file.name.split(".").pop(),
        size_kb: Math.round(file.size / 1024),
        name: current.name || file.name.replace(/\.[^.]+$/, ""),
      }));
      toast.success("File uploaded. It is stored privately.");
    } catch {
      setError("That file could not be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  const extract = async () => {
    if (!form.file_uri) {
      setError("Upload a file first, or paste your résumé text.");
      return;
    }
    setExtracting(true);
    try {
      const result = await runExtract({ data: { file_url: form.file_uri } });
      if (result.text) {
        setForm((current) => ({ ...current, text_content: result.text }));
        toast.success("Text extracted. Review and edit it below.");
      } else {
        toast.message(result.error || "No text could be extracted. Paste it manually.");
      }
    } finally {
      setExtracting(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!form.name.trim()) {
      setError("Give this résumé a name.");
      return;
    }
    if (!form.file_uri && !initial?.file_uri && !form.text_content.trim()) {
      setError("Upload a file or paste your résumé text.");
      return;
    }
    setSaving(true);
    try {
      await onSave(form);
      onOpenChange(false);
    } catch {
      setError("This résumé could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-[620px] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial?.id ? "Edit résumé" : "Add a résumé"}</DialogTitle>
          <DialogDescription>
            PDF or DOCX. Your file is stored privately and never shared through a public link.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="resume-name">Name *</Label>
              <Input id="resume-name" value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Product Design — 2026" />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(value) => update("category", value)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {RESUME_CATEGORIES.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary/40 px-4 py-6 text-center transition hover:border-brand-violet/50">
            <input type="file" className="hidden" accept={RESUME_ACCEPT} onChange={handleFile} />
            {uploading ? <Loader2 className="mb-2 h-4 w-4 animate-spin text-brand-violet" /> : <Upload className="mb-2 h-4 w-4 text-brand-violet" />}
            <span className="text-[12px] font-semibold">{form.file_name || "Choose a file"}</span>
            <span className="mt-0.5 text-[10.5px] text-muted-foreground">PDF, DOC or DOCX, up to {MAX_UPLOAD_MB} MB · stored privately</span>
          </label>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <Label htmlFor="resume-text" className="text-[12px] font-semibold">Résumé text</Label>
              <button
                type="button"
                onClick={extract}
                disabled={extracting}
                className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[10.5px] font-semibold text-muted-foreground hover:text-foreground"
              >
                {extracting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}
                Extract from file
              </button>
            </div>
            <Textarea
              id="resume-text"
              rows={8}
              value={form.text_content}
              onChange={(event) => update("text_content", event.target.value)}
              placeholder="Paste the text of your résumé. The AI tools read this."
            />
            <p className="mt-1 text-[10.5px] text-muted-foreground">
              Extraction works best with PDFs. You can always paste and edit the text yourself.
            </p>
          </div>

          {error ? <p className="text-[12px] text-destructive">{error}</p> : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">
              {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              {initial?.id ? "Save changes" : "Add résumé"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}