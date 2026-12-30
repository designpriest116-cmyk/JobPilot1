import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Check, Download, FormInput, ExternalLink, Loader2, Send, SkipForward, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { base44 } from "@/api/base44Client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cvPdf, letterPdf, savePdf } from "@/lib/application-pdf";
import { isEmail } from "@/lib/apply-email";
import AiNotice from "@/components/ai/AiNotice";
import { matchBand } from "@/lib/constants";
import { extensionPack, hasExtension, sendToExtension } from "@/lib/extension";
import { markApplicationSubmitted, sendApplication } from "@/lib/server-fns";
import { headerOf, placeholdersIn, unprintable, unsupportedClaims } from "@/lib/tailored-cv";
import { cn } from "@/lib/utils";

function Notice({ title, items, children }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-chart-5/40 bg-chart-5/10 p-3 text-[11.5px] leading-relaxed">
      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-chart-5" />
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        {items?.length ? <p className="mt-0.5 break-words text-muted-foreground">{items.slice(0, 12).join(" · ")}</p> : null}
        {children}
      </div>
    </div>
  );
}

function Points({ title, items }) {
  if (!items?.length) return null;
  return (
    <div>
      <p className="mb-1 text-[10.5px] font-bold uppercase tracking-wide text-muted-foreground">{title}</p>
      <ul className="list-disc space-y-0.5 pl-4 text-[11.5px] leading-relaxed">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

// Everything the user reads, edits and approves for one application. `sourceText` is their
// own résumé and profile, which the tailored CV is checked against.
export default function ApplicationReview({ draft, profile, sourceText, onEdit, onDone, onSkip }) {
  const runSend = useServerFn(sendApplication);
  const runMark = useServerFn(markApplicationSubmitted);
  const [cv, setCv] = useState(draft.tailored_resume || "");
  const [letter, setLetter] = useState(draft.cover_letter || "");
  const [to, setTo] = useState(draft.apply_email || "");
  const [subject, setSubject] = useState(draft.email_subject || "");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");

  // Edits save themselves shortly after typing stops, and again on closing, so nothing is lost.
  const fields = { tailored_resume: cv, cover_letter: letter, apply_email: to.trim(), email_subject: subject.trim() };
  const latest = useRef(fields);
  const saved = useRef(JSON.stringify(fields));
  latest.current = fields;

  const persist = async () => {
    const next = latest.current;
    const key = JSON.stringify(next);
    if (key === saved.current || !next.cover_letter.trim()) return;
    const previous = saved.current;
    saved.current = key;
    onEdit(next);
    try {
      await base44.entities.ApplicationDraft.update(draft.id, next);
    } catch (error) {
      saved.current = previous;
      throw error;
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => persist().catch(() => {}), 1000);
    return () => clearTimeout(timer);
  }, [cv, letter, to, subject]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      persist().catch(() => toast.error("Your last edits could not be saved."));
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const claims = useMemo(() => unsupportedClaims(cv, sourceText), [cv, sourceText]);
  const placeholders = useMemo(() => placeholdersIn(`${cv}\n${letter}\n${subject}`), [cv, letter, subject]);
  const missingGlyphs = useMemo(() => unprintable(`${cv}\n${letter}`), [cv, letter]);
  const band = matchBand(draft.match_score);
  const uncertain = draft.status === "unconfirmed" || draft.status === "sending";
  const recipientReady = isEmail(to);
  const complete = Boolean(cv.trim() && letter.trim());
  const canSend = complete && recipientReady && Boolean(subject.trim()) && !placeholders.length && !missingGlyphs.length && !busy;

  const run = async (name, action) => {
    setBusy(name);
    setProblem("");
    try {
      await action();
    } catch (error) {
      setProblem(error?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy("");
    }
  };

  const save = () =>
    run("save", async () => {
      await persist();
      toast.success("Saved. This application is waiting in your apply queue.");
    });

  const download = () =>
    run("download", async () => {
      const name = `${draft.company} - ${draft.job_title}`.replace(/[\\/:*?"<>|]+/g, " ");
      savePdf(await cvPdf(cv), `CV - ${name}.pdf`);
      savePdf(await letterPdf(letter, headerOf(cv)), `Cover letter - ${name}.pdf`);
    });

  const fillForm = () =>
    run("fill", async () => {
      await persist();
      const [cvFile, letterFile] = await Promise.all([cvPdf(cv), letterPdf(letter, headerOf(cv))]);
      const ok = await sendToExtension(extensionPack({ draft, profile, cv, letter, cvPdf: cvFile, letterPdf: letterFile }));
      if (!ok) throw new Error("The JobPilot extension did not answer. Reload this page and try again, or download the PDFs.");
      toast.success("The employer's page is opening. Click the JobPilot icon in your browser there to fill the form.");
    });

  const send = () =>
    run("send", async () => {
      const [resumePdf, letterFile] = await Promise.all([cvPdf(cv), letterPdf(letter, headerOf(cv))]);
      let result;
      try {
        result = await runSend({
          data: { draftId: draft.id, to: to.trim(), subject: subject.trim(), letter, resumeText: cv, resumePdf, letterPdf: letterFile },
        });
      } catch {
        // The connection dropped mid-request, so ask the saved record what happened.
        await onDone();
        toast.message("The connection dropped while sending. Check this application's status in your queue.");
        return;
      }

      if (result.outcome === "sent") {
        toast.success(`Application sent to ${to.trim()}. A follow-up reminder is set for a week from now.`);
        if (!result.recorded) {
          toast.message("It was sent, but part of the tracking entry could not be saved. Check My applications.");
        }
        await onDone();
      } else if (result.outcome === "reconnect" || result.outcome === "no_permission") {
        setProblem(result.outcome);
      } else if (result.outcome === "rejected") {
        setProblem("Gmail refused this message, so nothing was sent. Check the address, or try again later.");
      } else {
        await onDone(); // unknown, already_handled or not_found: the reloaded queue shows the truth
      }
    });

  const markSubmitted = () =>
    run("mark", async () => {
      const result = await runMark({ data: { draftId: draft.id, letter, resumeText: cv } });
      if (result.outcome === "recorded") {
        toast.success("Application logged and a follow-up reminder set for a week from now.");
      }
      await onDone();
    });

  const notSent = () =>
    run("reopen", async () => {
      await base44.entities.ApplicationDraft.update(draft.id, { status: "awaiting_approval" });
      await onDone();
    });

  const spinner = (name, Icon) =>
    busy === name ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />;

  if (uncertain) {
    return (
      <Notice title="We could not confirm whether this email was sent">
        <p className="mt-0.5 text-muted-foreground">
          Look for it in your Gmail Sent folder, addressed to {draft.apply_email}. JobPilot will not send it again by itself.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" onClick={markSubmitted} disabled={Boolean(busy)} className="gap-1.5">
            {spinner("mark", Check)} It was sent
          </Button>
          <Button size="sm" variant="outline" onClick={notSent} disabled={Boolean(busy)}>
            It was not sent
          </Button>
        </div>
        {problem ? <p className="mt-2 text-destructive">{problem}</p> : null}
      </Notice>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
        {draft.match_score != null ? (
          <span className={cn("rounded-full border px-2 py-0.5 text-[10.5px] font-bold", band.className)}>
            {Math.round(draft.match_score)}% · {band.label}
          </span>
        ) : null}
        {draft.match_reason ? <span className="text-muted-foreground">{draft.match_reason}</span> : null}
      </div>
      {draft.hold_reasons?.length ? (
        <Notice title="Not sent automatically — check these" items={draft.hold_reasons} />
      ) : null}
      {draft.concerns?.length ? <Notice title="Check before applying" items={draft.concerns} /> : null}

      <AiNotice key={draft.id} feature="application_pack" />

      <Tabs defaultValue="cv">
        <TabsList>
          <TabsTrigger value="cv">Tailored CV</TabsTrigger>
          <TabsTrigger value="letter">Cover letter</TabsTrigger>
          <TabsTrigger value="employer">Employer asks for</TabsTrigger>
        </TabsList>
        <TabsContent value="cv" className="space-y-2">
          <Textarea
            aria-label="Tailored CV"
            value={cv}
            onChange={(event) => setCv(event.target.value)}
            className="min-h-[280px] font-mono text-[11.5px] leading-relaxed"
          />
          <p className="text-[10.5px] text-muted-foreground">
            ## starts a section, ### a job (title | employer | dates), - a bullet. The PDF is made from exactly this text.
          </p>
        </TabsContent>
        <TabsContent value="letter">
          <Textarea
            aria-label="Cover letter"
            value={letter}
            onChange={(event) => setLetter(event.target.value)}
            className="min-h-[280px] text-[12px] leading-relaxed"
          />
        </TabsContent>
        <TabsContent value="employer" className="space-y-3">
          {draft.summary ? <p className="text-[12px] leading-relaxed">{draft.summary}</p> : null}
          <Points title="Asked for in the posting" items={draft.requirements} />
          <Points title="Before you send" items={draft.checklist} />
          {!draft.requirements?.length ? (
            <p className="text-[11.5px] text-muted-foreground">This posting does not state extra documents or questions.</p>
          ) : null}
        </TabsContent>
      </Tabs>

      {claims.length ? (
        <Notice title="Not found in your résumé or profile — correct these if they are not true" items={claims} />
      ) : null}
      {placeholders.length ? <Notice title="Fill in or remove these before sending" items={placeholders} /> : null}
      {missingGlyphs.length ? (
        <Notice title="The PDF cannot show these characters — remove them before sending" items={missingGlyphs} />
      ) : null}

      <div className="grid gap-3 rounded-lg border border-border bg-secondary/30 p-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`to-${draft.id}`} className="text-[11px]">Employer's application email</Label>
          <Input
            id={`to-${draft.id}`}
            type="email"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            placeholder="No address in this posting"
            className="h-9 text-[12px]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`subject-${draft.id}`} className="text-[11px]">Subject</Label>
          <Input
            id={`subject-${draft.id}`}
            maxLength={200}
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            className="h-9 text-[12px]"
          />
        </div>
        <p className="text-[10.5px] leading-relaxed text-muted-foreground sm:col-span-2">
          {recipientReady
            ? "Check this address against the original posting. The letter is the email, and your CV and letter are attached as PDFs."
            : "Without an address, this employer takes applications on its own site: download the PDFs, apply there, then mark it submitted."}
        </p>
      </div>

      {problem ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-[12px] text-destructive">
          {problem === "reconnect" || problem === "no_permission" ? (
            <>
              {problem === "reconnect"
                ? "Nothing was sent: your Gmail is not connected. "
                : "Nothing was sent: your Gmail connection does not include permission to send. Disconnect and connect it again. "}
              <Link to="/gmail" className="font-semibold underline">Open Gmail settings</Link>
            </>
          ) : (
            problem
          )}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => setConfirming(true)} disabled={!canSend} className="gap-1.5 bg-primary text-primary-foreground">
          {spinner("send", Send)} Approve &amp; send
        </Button>
        <Button size="sm" variant="outline" onClick={save} disabled={Boolean(busy) || !letter.trim()} className="gap-1.5">
          {spinner("save", Check)} Save changes
        </Button>
        <Button size="sm" variant="outline" onClick={download} disabled={Boolean(busy) || !complete} className="gap-1.5">
          {spinner("download", Download)} Download PDFs
        </Button>
        {/^https:/i.test(draft.source_url || "") && hasExtension() ? (
          <Button
            size="sm"
            variant="outline"
            onClick={fillForm}
            disabled={Boolean(busy) || !complete || placeholders.length > 0 || missingGlyphs.length > 0}
            className="gap-1.5"
          >
            {spinner("fill", FormInput)} Fill the employer&apos;s form
          </Button>
        ) : null}
        {draft.source_url ? (
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <a href={draft.source_url} target="_blank" rel="noreferrer">
              <ExternalLink className="h-3.5 w-3.5" /> Posting
            </a>
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" onClick={markSubmitted} disabled={Boolean(busy) || !letter.trim()} className="gap-1.5">
          {spinner("mark", Check)} I submitted it myself
        </Button>
        <Button size="sm" variant="ghost" onClick={onSkip} disabled={Boolean(busy)} className="gap-1.5 text-muted-foreground">
          <SkipForward className="h-3.5 w-3.5" /> Skip
        </Button>
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send this application?</AlertDialogTitle>
            <AlertDialogDescription>
              Your letter, tailored CV and cover letter PDF go to <strong className="break-all text-foreground">{to.trim()}</strong> from
              your own Gmail, for {draft.job_title} at {draft.company}. This cannot be undone.
              {claims.length ? ` ${claims.length} detail${claims.length === 1 ? " is" : "s are"} still flagged as not found in your résumé.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction onClick={send}>Send application</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
