import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Globe, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { findWebJobs } from "@/lib/server-fns";
import { searchDefaults } from "@/lib/web-search";

const SKIPPED = {
  no_role: () => "Add a desired job title in Settings and JobPilot will search by itself, or type a job above.",
  limit: () => "You have used this month's web searches.",
  not_due: ({ left }) => `JobPilot searched recently. You can search again now: ${left} web search${left === 1 ? "" : "es"} left this month.`,
};

const describe = ({ query, seen, checked, unchecked, left }) => {
  const total = checked + unchecked;
  const place = query.location ? ` in ${query.location}` : "";
  const found = total
    ? `Added ${total} new job${total === 1 ? "" : "s"} for ${query.role}${place}: ${checked} checked on the job's own page, ${unchecked} not verified.`
    : seen
      ? `Found ${seen} result${seen === 1 ? "" : "s"} for ${query.role}${place}, but they were closed, broken links or already in your jobs.`
      : `No new jobs found for ${query.role}${place}. Try a broader title or another place.`;
  return `${found} ${left} web search${left === 1 ? "" : "es"} left this month.`;
};

// Looks for jobs on the web, by itself when a search is due or when the user asks.
export default function WebSearchCard({ profile, preferences, onFound }) {
  const run = useServerFn(findWebJobs);
  const [form, setForm] = useState(() => searchDefaults(profile, preferences));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const started = useRef(false);

  const search = async (auto) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await run({ data: auto ? { auto: true } : form });
      if (result.skipped) {
        setMessage(SKIPPED[result.skipped]?.(result) || "");
        return;
      }
      setMessage(describe(result));
      if (result.checked + result.unchecked) await onFound(result.ids);
    } catch (problem) {
      setError(problem?.message || "The web search did not work. Please try again later.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    search(true); // the server decides whether one is due
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const field = (key, label, placeholder) => (
    <Input
      aria-label={label}
      value={form[key]}
      onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
      maxLength={120}
      placeholder={placeholder}
      className="h-9 min-w-[150px] flex-1 text-[12px]"
    />
  );

  return (
    <section className="mb-6 rounded-xl border border-border bg-card p-4" aria-label="Find jobs on the web">
      <h2 className="flex items-center gap-1.5 text-[13px] font-bold">
        <Globe className="h-3.5 w-3.5 text-brand-violet" aria-hidden="true" /> Find jobs on the web
      </h2>
      <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">
        JobPilot searches regularly for the role in your profile and adds new jobs to this queue. Search now for anything else.
      </p>
      <form
        className="mt-3 flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          search(false);
        }}
      >
        {field("role", "Job to search for", "Customer support officer")}
        {field("location", "Where", "Lagos, or Remote")}
        <Button type="submit" size="sm" disabled={busy || !form.role.trim()} className="h-9 gap-1.5">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
          {busy ? "Searching…" : "Search the web"}
        </Button>
      </form>
      {busy ? <p className="mt-2 text-[11.5px] text-muted-foreground">Looking for new jobs and checking each page. This can take a minute.</p> : null}
      {message ? <p role="status" className="mt-2 text-[11.5px]">{message}</p> : null}
      {error ? <p role="alert" className="mt-2 text-[12px] text-destructive">{error}</p> : null}
    </section>
  );
}
