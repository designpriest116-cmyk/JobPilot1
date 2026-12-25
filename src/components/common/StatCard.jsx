import { cn } from "@/lib/utils";

export default function StatCard({ label, value, hint, icon: Icon, className }) {
  return (
    <div className={cn("rounded-2xl border border-border bg-card p-4", className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
        {Icon ? (
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-violet/10 text-brand-violet">
            <Icon className="h-3.5 w-3.5" />
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-[26px] font-extrabold leading-none tracking-[-0.04em]">{value}</p>
      {hint ? <p className="mt-1.5 text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}