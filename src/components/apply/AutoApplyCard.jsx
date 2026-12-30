import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AUTO_DEFAULTS, DAILY_LIMITS, DELAYS, MIN_SCORES } from "@/lib/auto-apply";
import { draftsChanged, onSettingsChanged, settingsChanged } from "@/lib/auto-apply-events";
import { items } from "@/lib/db";
import { saveAutoApply } from "@/lib/server-fns";

const toNames = (text) => [...new Set(text.split(",").map((name) => name.trim().slice(0, 120)).filter(Boolean))].slice(0, 100);

function Choice({ id, label, value, options, onChange }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-[11px]">{label}</Label>
      <Select value={String(value)} onValueChange={(next) => onChange(Number(next))}>
        <SelectTrigger id={id} className="h-9 text-[12px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={String(option.value)}>{option.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export default function AutoApplyCard() {
  const runSave = useServerFn(saveAutoApply);
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(AUTO_DEFAULTS);
  const [blocked, setBlocked] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let active = true;
    const load = (fill) =>
      base44.entities.AutoApplySettings.list({ limit: 1, sort: "created_date" })
        .then((result) => {
          if (!active) return;
          const settings = { ...AUTO_DEFAULTS, ...items(result)[0] };
          setSaved(settings);
          if (!fill) return;
          setForm(settings);
          setBlocked((settings.blocked_companies || []).join(", "));
        })
        .catch(() => {});
    load(true);
    const off = onSettingsChanged(() => load(false));
    return () => {
      active = false;
      off();
    };
  }, []);

  if (!saved) return null;

  const save = async (enabled) => {
    setBusy(true);
    setProblem("");
    try {
      const result = await runSave({
        data: {
          enabled,
          min_score: form.min_score,
          daily_limit: form.daily_limit,
          delay_minutes: form.delay_minutes,
          blocked_companies: toNames(blocked),
        },
      });
      if (result.outcome === "reconnect") {
        setProblem("reconnect");
        return;
      }
      setSaved(result.settings);
      toast.success(
        !enabled ? "Automatic sending is off." : saved.enabled ? "Limits saved." : "Automatic sending is on while JobPilot is open.",
      );
      settingsChanged();
      draftsChanged();
    } catch {
      setProblem("Your settings could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));
  const delay = DELAYS.find((item) => item.value === form.delay_minutes)?.label;
  const changed =
    ["min_score", "daily_limit", "delay_minutes"].some((key) => form[key] !== saved[key]) ||
    toNames(blocked).join("|") !== (saved.blocked_companies || []).join("|");

  return (
    <section className="mb-6 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[13px] font-bold">Automatic sending is {saved.enabled ? "on" : "off"}</h2>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">
            {saved.enabled
              ? "While JobPilot is open, it prepares and emails applications that pass every check. Anything unclear waits for you."
              : "You approve every application. Turn this on to let strong, clear matches go out without your approval."}
          </p>
          {!saved.enabled && saved.paused_reason ? (
            <p className="mt-1 text-[11.5px] font-medium text-destructive">Turned off: {saved.paused_reason}.</p>
          ) : null}
        </div>
        <Button
          size="sm"
          variant={saved.enabled ? "outline" : "default"}
          disabled={busy}
          onClick={() => (saved.enabled ? save(false) : setConfirming(true))}
        >
          {busy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
          {saved.enabled ? "Turn off" : "Turn on"}
        </Button>
      </div>

      <details className="mt-3" open={saved.enabled || undefined}>
        <summary className="cursor-pointer text-[11.5px] font-semibold text-brand-violet">Limits</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Choice id="auto-score" label="Lowest match score" value={form.min_score} onChange={set("min_score")} options={MIN_SCORES.map((value) => ({ value, label: `${value}%` }))} />
          <Choice id="auto-limit" label="Most per day" value={form.daily_limit} onChange={set("daily_limit")} options={DAILY_LIMITS.map((value) => ({ value, label: String(value) }))} />
          <Choice id="auto-delay" label="Time to stop it before it is sent" value={form.delay_minutes} onChange={set("delay_minutes")} options={DELAYS} />
          <div className="space-y-1 sm:col-span-3">
            <Label htmlFor="auto-blocked" className="text-[11px]">Never apply to these companies</Label>
            <Input id="auto-blocked" value={blocked} onChange={(event) => setBlocked(event.target.value)} placeholder="My employer, Another company" className="h-9 text-[12px]" />
          </div>
        </div>
        {saved.enabled ? (
          <Button size="sm" variant="outline" className="mt-3" disabled={busy || !changed} onClick={() => save(true)}>
            Save limits
          </Button>
        ) : null}
      </details>

      {problem ? (
        <p role="alert" className="mt-3 text-[12px] text-destructive">
          {problem === "reconnect" ? (
            <>
              Connect your Gmail first, so there is an account to send from.{" "}
              <Link to="/gmail" className="font-semibold underline">Open Gmail settings</Link>
            </>
          ) : (
            problem
          )}
        </p>
      ) : null}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send applications without your approval?</AlertDialogTitle>
            <AlertDialogDescription>
              JobPilot will email your CV and a letter from your Gmail to employers whose roles score {form.min_score}% or more, up to{" "}
              {form.daily_limit} a day. You get {delay} to stop each one. A sent email cannot be taken back.
            </AlertDialogDescription>
            <AlertDialogDescription>
              Jobs found on the web always wait for your check. It works only while JobPilot is open. Each application it prepares uses one AI generation, even if it then waits for you.
              {toNames(blocked).length ? "" : " You have not blocked any companies: add your current employer first if it should not hear from you."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep approving myself</AlertDialogCancel>
            <AlertDialogAction onClick={() => save(true)}>Turn on</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
