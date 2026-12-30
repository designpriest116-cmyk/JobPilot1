import { base44 } from "@/api/base44Client";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Trash2 } from "lucide-react";

import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/AuthContext";
import { CALENDAR_CONNECTOR_ID, GMAIL_CONNECTOR_ID } from "@/lib/connectors";
import { deleteMyAccount } from "@/lib/server-fns";

export default function DeleteAccount() {
  const { logout } = useAuth();
  const runDelete = useServerFn(deleteMyAccount);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      // Fails when Google was never connected, which is fine.
      await Promise.allSettled(
        [GMAIL_CONNECTOR_ID, CALENDAR_CONNECTOR_ID].map((id) => base44.connectors.disconnectAppUser(id)),
      );
      const { complete } = await runDelete({ data: { confirm } });
      if (complete) {
        logout();
        return;
      }
      setError("Some of your data could not be removed. Your request is recorded. Please try again to finish.");
    } catch {
      setError("Your data could not be fully removed. Please try again.");
    }
    setBusy(false);
  };

  return (
    <section className="rounded-2xl border border-destructive/30 bg-card p-5">
      <h2 className="mb-2 text-[14px] font-bold">Delete my account</h2>
      <p className="text-[11.5px] leading-relaxed text-muted-foreground">
        Removes your profile, résumés, applications, letters, emails and reminders from JobPilot, and disconnects Google.
        An administrator then removes your sign-in, uploaded files and remaining copies. To keep a record, export your
        applications first.
      </p>
      <AlertDialog
        onOpenChange={() => {
          setConfirm("");
          setError("");
        }}
      >
        <AlertDialogTrigger asChild>
          <Button variant="outline" className="mt-4 gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive">
            <Trash2 className="h-3.5 w-3.5" /> Delete my account
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account and data?</AlertDialogTitle>
            <AlertDialogDescription>
              You will not be able to get your data back. Applications already sent to employers stay with them. Type
              DELETE to confirm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input
            aria-label="Type DELETE to confirm"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="off"
            disabled={busy}
          />
          {error ? <p role="alert" className="text-[12px] text-destructive">{error}</p> : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <Button variant="destructive" onClick={remove} disabled={busy || confirm !== "DELETE"} className="gap-1.5">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {busy ? "Deleting…" : "Delete everything"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
