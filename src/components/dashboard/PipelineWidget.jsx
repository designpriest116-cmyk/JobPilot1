import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { STATUSES, STATUS_META } from "@/lib/constants";

export default function PipelineWidget({ counts, total }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[14px] font-bold">Application pipeline</h2>
        <Link to="/applications" className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-violet">
          Open tracker <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {total === 0 ? (
        <p className="py-6 text-center text-[12.5px] text-muted-foreground">
          No applications yet. Add your first role to start the pipeline.
        </p>
      ) : (
        <div className="space-y-2.5">
          {STATUSES.map((status) => {
            const count = counts[status] || 0;
            const width = total ? Math.max(4, Math.round((count / total) * 100)) : 0;
            return (
              <div key={status} className="flex items-center gap-3">
                <span className="w-[74px] shrink-0 text-[11px] font-medium text-muted-foreground">
                  {STATUS_META[status].label}
                </span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                  <span
                    className="block h-full rounded-full bg-brand-violet"
                    style={{ width: `${count ? width : 0}%` }}
                  />
                </span>
                <span className="w-6 text-right text-[11.5px] font-bold tabular-nums">{count}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}