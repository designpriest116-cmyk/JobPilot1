import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { getPilotMetrics } from "@/lib/server-fns";

const show = (value) => (value === null ? "—" : `${value}%`);

export default function PilotMetrics() {
  const run = useServerFn(getPilotMetrics);
  const [metrics, setMetrics] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    run().then(setMetrics).catch(() => setFailed(true));
  }, [run]);

  const rows = metrics
    ? [
        ["Activation", show(metrics.activation), `${metrics.activated} of ${metrics.users} added a profile, résumé and job`],
        ["Active this week", metrics.activeThisWeek, `${metrics.activeLastWeek} the week before`],
        ["Applications submitted", show(metrics.completion), `${metrics.submitted} of ${metrics.applications} tracked`],
        ["Submitted with documents", show(metrics.withMaterials), "had a résumé or letter recorded"],
        ["Came back in week two", show(metrics.retention), `of ${metrics.seasoned} who joined 14+ days ago`],
        ["AI rated good", show(metrics.quality), `${metrics.ratings} ratings`],
        ["AI uses, 30 days", metrics.generations, `${metrics.perAiUser} per person using AI`],
      ]
    : [];

  return (
    <section className="rounded-2xl border border-border bg-card p-5" aria-label="Pilot results">
      <h2 className="text-[14px] font-bold">Pilot results</h2>
      <p className="mb-3 mt-1 text-[11.5px] text-muted-foreground">
        Totals only. For AI cost, compare the AI uses with the credits shown in Base44.
      </p>
      {failed ? <p className="text-[12px] text-destructive">Pilot results could not be loaded.</p> : null}
      {!metrics && !failed ? <Loader2 className="h-4 w-4 animate-spin text-brand-violet" /> : null}
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {rows.map(([label, value, note]) => (
          <div key={label} className="rounded-xl border border-border/70 p-3">
            <dt className="text-[10.5px] font-semibold text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-[20px] font-extrabold leading-none">{value}</dd>
            <dd className="mt-1.5 text-[10.5px] text-muted-foreground">{note}</dd>
          </div>
        ))}
      </dl>
      {metrics && !metrics.complete ? (
        <p className="mt-3 text-[11px] text-chart-5">There are more records than this page reads, so these are partial.</p>
      ) : null}
    </section>
  );
}
