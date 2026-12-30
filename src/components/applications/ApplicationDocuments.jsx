import { base44 } from "@/api/base44Client";
import { useState } from "react";
import { Download, FileText, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import { logActivity } from "@/lib/applications";
import { DOCUMENT_ACCEPT, MAX_UPLOAD_MB, uploadProblem } from "@/lib/uploads";

export default function ApplicationDocuments({ applicationId, documents, onChange }) {
  const [uploading, setUploading] = useState(false);

  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const problem = uploadProblem(file, DOCUMENT_ACCEPT);
    if (problem) {
      toast.error(problem);
      event.target.value = "";
      return;
    }
    setUploading(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      await base44.entities.ApplicationDocument.create({
        application_id: applicationId,
        name: file.name.replace(/\.[^.]+$/, ""),
        file_name: file.name,
        file_uri,
        size_kb: Math.round(file.size / 1024),
      });
      await logActivity(applicationId, "document", `Uploaded ${file.name}.`);
      await onChange();
      toast.success("Document attached.");
    } catch {
      toast.error("That file could not be uploaded.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const download = async (document) => {
    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: document.file_uri });
      window.open(signed_url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("This file could not be opened right now.");
    }
  };

  const remove = async (document) => {
    await base44.entities.ApplicationDocument.delete(document.id);
    await onChange();
    toast.success("Document removed.");
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[13.5px] font-bold">Documents</h2>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-semibold hover:bg-secondary">
          <input type="file" className="hidden" onChange={upload} accept={DOCUMENT_ACCEPT} />
          {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
          Upload
        </label>
      </div>

      <p className="mb-3 text-[10.5px] text-muted-foreground">PDF, Word or image files, up to {MAX_UPLOAD_MB} MB. Stored privately.</p>

      {documents.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-5 text-center text-[11.5px] text-muted-foreground">
          No documents attached yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {documents.map((document) => (
            <li key={document.id} className="flex items-center gap-2 rounded-lg border border-border/70 px-2.5 py-2">
              <FileText className="h-3.5 w-3.5 shrink-0 text-brand-violet" />
              <span className="min-w-0 flex-1 truncate text-[11.5px]">{document.file_name || document.name}</span>
              <button
                type="button"
                onClick={() => download(document)}
                aria-label="Download document"
                className="grid h-6 w-6 place-items-center rounded text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => remove(document)}
                aria-label="Remove document"
                className="grid h-6 w-6 place-items-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}