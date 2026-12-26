import { useMemo } from "react";
import { cn } from "@/lib/utils";

export default function StatGrid({ stats }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {stats.map((stat) => (
        <div key={stat.label} className={cn("rounded-xl border border-border bg-card p-3.5", stat.className)}>
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{stat.label}</p>
          <p className="mt-1.5 text-[24px] font-extrabold leading-none tracking-[-0.04em]">{stat.value}</p>
        </div>
      ))}
    </div>
  );
}