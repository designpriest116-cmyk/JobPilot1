import { Loader2, Mail, RefreshCw, ShieldCheck, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function GmailConnectionCard({
  connected,
  email,
  syncing,
  connecting,
  onConnect,
  onDisconnect,
  onSync,
  error,
}) {
  return (
    <section className="mb-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-violet/10 text-brand-violet">
            <Mail className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-2 text-[14px] font-bold">
              Gmail
              <span
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide",
                  connected
                    ? "border-brand-lime/40 bg-brand-lime/10 text-brand-lime"
                    : "border-border bg-secondary text-muted-foreground",
                )}
              >
                {connected ? "Connected" : "Not connected"}
              </span>
            </h2>
            <p className="mt-1 max-w-[560px] text-[11.5px] leading-relaxed text-muted-foreground">
              {connected
                ? `Connected as ${email || "your Google account"}. JobPilot reads only career-related mail from the last 60 days — applications, interviews, assessments, recruiter replies and offers — and sends only applications you approve or allow in your automatic sending limits. It never deletes or changes your mail.`
                : "Connect your own inbox to pull recruiter replies, interview invitations and rejections into your communication centre, and to send the applications you approve or allow in your automatic sending limits. No one else can see your mail."}
            </p>
            {error ? <p className="mt-1.5 text-[11px] font-medium text-destructive">{error}</p> : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {connected ? (
            <>
              <Button variant="outline" onClick={onSync} disabled={syncing} className="gap-1.5">
                {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                Sync now
              </Button>
              <Button variant="ghost" onClick={onDisconnect} className="gap-1.5 text-muted-foreground">
                <Unplug className="h-3.5 w-3.5" /> Disconnect
              </Button>
            </>
          ) : (
            <Button onClick={onConnect} disabled={connecting} className="gap-1.5 bg-primary text-primary-foreground">
              {connecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              Connect Gmail
            </Button>
          )}
        </div>
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
        <ShieldCheck className="h-3 w-3 text-brand-lime" />
        Google OAuth: read career mail and send applications you approve or allow. You can disconnect and revoke access at any time.
      </p>
    </section>
  );
}