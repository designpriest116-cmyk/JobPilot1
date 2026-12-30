import { base44 } from "@/api/base44Client";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Mail, Plus, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import PageHeader from "@/components/common/PageHeader";
import EmptyState from "@/components/common/EmptyState";
import LogEmailDialog from "@/components/gmail/LogEmailDialog";
import GmailConnectionCard from "@/components/gmail/GmailConnectionCard";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EMAIL_CATEGORIES, emailCategoryLabel } from "@/lib/constants";
import { classifyEmail, syncGmail } from "@/lib/server-fns";
import { formatDate } from "@/lib/format";
import { GMAIL_CONNECTOR_ID } from "@/lib/connectors";
import { items } from "@/lib/db";
import { logActivity } from "@/lib/applications";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/gmail")({
  head: () => ({ meta: [{ title: "Gmail & communications — JobPilot" }] }),
  component: GmailPage,
});

const ALL = "all";

function GmailPage() {
  const runClassify = useServerFn(classifyEmail);
  const runSync = useServerFn(syncGmail);

  const [connection, setConnection] = useState(null);
  const [messages, setMessages] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [email, setEmail] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [filter, setFilter] = useState(ALL);
  const [logOpen, setLogOpen] = useState(false);
  const [classifying, setClassifying] = useState(false);

  const loadRecords = async () => {
    const [connectionResult, messageResult, applicationResult] = await Promise.all([
      base44.entities.GmailConnection.list({ limit: 1 }),
      base44.entities.EmailMessage.list({ limit: 100, sort: "-created_date" }),
      base44.entities.Application.list({ limit: 200, sort: "-created_date" }),
    ]);
    setConnection(items(connectionResult)[0] || null);
    setMessages(items(messageResult));
    setApplications(items(applicationResult));
  };

  // Doubles as the connection check: the server reports { connected: false } when this
  // user has not connected Gmail, and returns the synced mail otherwise.
  const sync = async ({ quiet = false } = {}) => {
    setSyncing(true);
    setSyncError("");
    try {
      const result = await runSync();
      setConnected(Boolean(result?.connected));
      setEmail(result?.email || "");
      if (!quiet && result?.connected && result?.added) {
        toast.success(`${result.added} new email${result.added === 1 ? "" : "s"} synced from Gmail.`);
      }
      if (!quiet && result?.notified) {
        toast.success(
          `${result.notified} employer repl${result.notified === 1 ? "y" : "ies"} flagged — also emailed to you.`,
        );
      }
    } catch (error) {
      setSyncError(error?.message || "Gmail could not be reached. Your connection is unchanged.");
    } finally {
      await loadRecords();
      setSyncing(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    sync({ quiet: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const connect = async () => {
    setConnecting(true);
    setSyncError("");
    try {
      const url = await base44.connectors.connectAppUser(GMAIL_CONNECTOR_ID);
      const popup = window.open(url, "_blank");
      if (!popup) {
        window.location.href = url;
        return;
      }
      const timer = setInterval(() => {
        if (popup.closed) {
          clearInterval(timer);
          setConnecting(false);
          sync();
        }
      }, 800);
    } catch {
      setSyncError("Could not start the Google sign-in. Please try again.");
      setConnecting(false);
    }
  };

  const disconnect = async () => {
    try {
      await base44.connectors.disconnectAppUser(GMAIL_CONNECTOR_ID);
    } catch {
      toast.error("Google could not be reached. Your connection is unchanged.");
      return;
    }
    if (connection) {
      await base44.entities.GmailConnection.update(connection.id, { status: "disconnected", email: "" });
    }
    setConnected(false);
    setEmail("");
    await loadRecords();
    toast.success("Gmail disconnected. Messages already synced stay in your centre until you delete them.");
  };

  const filtered = useMemo(
    () => (filter === ALL ? messages : messages.filter((message) => message.category === filter)),
    [messages, filter],
  );

  const logEmail = async (payload) => {
    const application = applications.find((item) => item.id === payload.application_id);
    const created = await base44.entities.EmailMessage.create({
      subject: payload.subject,
      from_address: payload.from_address,
      body: payload.body,
      snippet: payload.body.slice(0, 180),
      received_date: payload.received_date || new Date().toISOString(),
      direction: "inbound",
      source: "manual",
      application_id: payload.application_id || "",
      application_label: application ? `${application.job_title} at ${application.company}` : "",
      category: "other",
      confidence: 0,
      confirmed: false,
      classified_by: "ai",
    });

    setClassifying(true);
    try {
      const result = await runClassify({
        data: { subject: payload.subject, from: payload.from_address, body: payload.body },
      });
      const confident = Number(result.confidence) >= 0.7;
      await base44.entities.EmailMessage.update(created.id, {
        category: result.category || "other",
        confidence: Number(result.confidence) || 0,
        snippet: result.summary || payload.body.slice(0, 180),
        confirmed: confident,
      });
      if (application) {
        await logActivity(application.id, "email", `Email logged: ${payload.subject}`);
      }
      toast.success(
        confident
          ? `Classified as ${emailCategoryLabel(result.category)}.`
          : "Classified with low confidence — please review it.",
      );
    } catch {
      toast.message("Saved, but classification was unavailable. Set the category yourself.");
    } finally {
      setClassifying(false);
      await loadRecords();
    }
  };

  const correctCategory = async (message, category) => {
    await base44.entities.EmailMessage.update(message.id, {
      category,
      confirmed: true,
      classified_by: "user",
    });
    toast.success("Category updated. Thank you for correcting it.");
    await loadRecords();
  };

  const removeMessage = async (message) => {
    await base44.entities.EmailMessage.delete(message.id);
    setMessages((current) => current.filter((item) => item.id !== message.id));
    toast.success("Email removed from your communication center.");
  };

  return (
    <div>
      <PageHeader
        title="Gmail & communications"
        description="One place for recruiter replies, interview invitations and rejections — linked to the application they belong to."
        actions={
          <Button onClick={() => setLogOpen(true)} className="gap-1.5 bg-primary text-primary-foreground">
            <Plus className="h-3.5 w-3.5" /> Log an email
          </Button>
        }
      />

      <GmailConnectionCard
        connected={connected}
        email={email}
        syncing={syncing}
        connecting={connecting}
        onConnect={connect}
        onDisconnect={disconnect}
        onSync={() => sync()}
        error={syncError}
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setFilter(ALL)}
          className={cn(
            "rounded-full border px-2.5 py-1 text-[10.5px] font-semibold",
            filter === ALL ? "border-brand-violet bg-brand-violet/10 text-brand-violet" : "border-border bg-card text-muted-foreground",
          )}
        >
          All {messages.length}
        </button>
        {EMAIL_CATEGORIES.map((category) => {
          const count = messages.filter((message) => message.category === category.value).length;
          return (
            <button
              key={category.value}
              type="button"
              onClick={() => setFilter(category.value)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[10.5px] font-semibold",
                filter === category.value
                  ? "border-brand-violet bg-brand-violet/10 text-brand-violet"
                  : "border-border bg-card text-muted-foreground",
              )}
            >
              {category.label} {count}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
          <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Mail}
          title={messages.length ? "No emails in this category" : "No emails yet"}
          description={
            connected
              ? "Nothing career-related has arrived yet. Sync again later, or log an email by hand."
              : "Connect Gmail to pull recruiter replies automatically, or log an email by hand."
          }
          action={
            <Button onClick={() => setLogOpen(true)} className="bg-primary text-primary-foreground">
              Log an email
            </Button>
          }
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((message) => (
            <article key={message.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold">{message.subject}</p>
                  <p className="text-[10.5px] text-muted-foreground">
                    {message.direction === "outbound" ? message.snippet : message.from_address || "Unknown sender"} · {formatDate(message.received_date)}
                    {message.application_label ? ` · ${message.application_label}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {!message.confirmed ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-chart-5/40 bg-chart-5/10 px-2 py-0.5 text-[9.5px] font-semibold text-chart-5">
                      <TriangleAlert className="h-2.5 w-2.5" /> Needs review
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-brand-lime/40 bg-brand-lime/10 px-2 py-0.5 text-[9.5px] font-semibold text-brand-lime">
                      <Check className="h-2.5 w-2.5" /> Confirmed
                    </span>
                  )}

                  <Select value={message.category || "other"} onValueChange={(value) => correctCategory(message, value)}>
                    <SelectTrigger className="h-7 w-[178px] text-[11px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EMAIL_CATEGORIES.map((category) => (
                        <SelectItem key={category.value} value={category.value}>{category.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <button
                    type="button"
                    onClick={() => removeMessage(message)}
                    aria-label="Remove email"
                    className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {message.snippet ? (
                <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-muted-foreground">{message.snippet}</p>
              ) : null}

              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted-foreground">
                <span className="rounded-full border border-border px-1.5 py-0.5 font-semibold uppercase tracking-wide">
                  {message.source === "gmail" ? "Gmail" : "Logged"}
                </span>
                <span>
                  {message.classified_by === "user"
                    ? "Category set by you"
                    : message.classified_by === "ai"
                      ? `AI suggestion · ${Math.round((message.confidence || 0) * 100)}% confidence`
                      : "Not classified yet — set a category above"}
                </span>
              </p>
            </article>
          ))}
        </div>
      )}

      <LogEmailDialog open={logOpen} onOpenChange={setLogOpen} onSave={logEmail} applications={applications} />

      {classifying ? (
        <div className="fixed bottom-4 right-4 flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[11.5px] shadow-soft">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-violet" /> Classifying your email…
        </div>
      ) : null}
    </div>
  );
}