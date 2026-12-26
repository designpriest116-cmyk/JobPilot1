import { Loader2, TriangleAlert } from "lucide-react";

import ApplicationReview from "@/components/apply/ApplicationReview";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// Shows a pack while it is prepared, then the same review the approval list uses. The pack is
// already saved by then, so closing this never loses it.
export default function ApplyPackDialog({ job, draft, error, onClose, ...review }) {
  return (
    <Dialog open={Boolean(job)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[720px]">
        <DialogHeader>
          <DialogTitle className="text-[15px]">{job ? `${job.title} — ${job.company}` : ""}</DialogTitle>
          <DialogDescription className="text-[12px]">
            JobPilot prepares everything. Nothing reaches the employer until you approve it.
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <p className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-[12px] text-destructive">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
          </p>
        ) : draft ? (
          <ApplicationReview key={draft.id} draft={draft} {...review} />
        ) : (
          <p className="flex items-center justify-center gap-2 py-12 text-[12px] text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-brand-violet" /> Matching the role, tailoring your CV and writing the
            letter…
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
