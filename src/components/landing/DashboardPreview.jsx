const STATS = [
  { value: "24", label: "Roles saved", note: "Keep exploring" },
  { value: "08", label: "Applications", note: "In progress" },
  { value: "03", label: "Follow-ups", note: "Due soon" },
];

const ROWS = [
  { initial: "N", company: "Northstar", role: "Product Designer", stage: "Applied", tone: "violet" },
  { initial: "F", company: "Flowbase", role: "UX Designer", stage: "Résumé tailored", tone: "pink" },
  { initial: "A", company: "Atlas Labs", role: "Product Design", stage: "To apply", tone: "muted" },
];

const TONES = {
  violet: "bg-brand-violet/15 text-brand-violet",
  pink: "bg-brand-pink/15 text-brand-pink",
  muted: "bg-muted text-muted-foreground",
};

export default function DashboardPreview() {
  return (
    <div className="relative">
      <div className="rounded-[26px] border border-border bg-gradient-to-br from-card to-card/40 p-3 shadow-[0_30px_90px_-30px_rgba(0,0,0,0.55)] backdrop-blur">
        <div className="overflow-hidden rounded-[18px] border border-border bg-background">
          <div className="flex h-11 items-center justify-between border-b border-border px-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <div className="flex gap-1.5" aria-hidden="true">
              <i className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
              <i className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
              <i className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            </div>
            <span className="hidden sm:inline">Career workspace</span>
            <span className="inline-flex items-center gap-1.5 text-brand-lime">
              <i className="h-1.5 w-1.5 rounded-full bg-brand-lime" /> Live preview
            </span>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-[15px] font-bold tracking-tight">Your search, at a glance</p>
            <p className="mb-4 mt-0.5 text-[11px] text-muted-foreground">
              A clearer view of the opportunities you are working on.
            </p>

            <div className="grid grid-cols-3 gap-2">
              {STATS.map((stat) => (
                <div key={stat.label} className="rounded-xl border border-border/70 bg-card p-2.5">
                  <p className="text-[20px] font-extrabold leading-none tracking-tight">{stat.value}</p>
                  <p className="mt-1 text-[9.5px] text-muted-foreground">{stat.label}</p>
                  <p className="mt-1 text-[9px] font-medium text-brand-lime">{stat.note}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-[1.5fr_1fr] gap-2 border-b border-border/60 pb-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              <span>Company / role</span>
              <span>Stage</span>
            </div>

            {ROWS.map((row) => (
              <div key={row.company} className="grid grid-cols-[1.5fr_1fr] items-center gap-2 border-b border-border/50 py-2.5 last:border-0">
                <div className="flex items-center gap-2">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-brand-violet/15 text-[9px] font-extrabold text-brand-violet">
                    {row.initial}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[10.5px] font-semibold">{row.company}</span>
                    <span className="block truncate text-[9px] text-muted-foreground">{row.role}</span>
                  </span>
                </div>
                <span className={`w-fit rounded-full px-2 py-1 text-[8.5px] font-semibold ${TONES[row.tone]}`}>
                  {row.stage}
                </span>
              </div>
            ))}

            <div className="mt-3 flex items-center justify-between text-[9px] text-muted-foreground">
              <span>Illustrative dashboard preview</span>
              <span className="text-brand-violet">Open workflow</span>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-6 -right-3 hidden rounded-xl border border-border bg-card px-3.5 py-2.5 text-[11px] shadow-xl sm:block">
        <span className="block text-[11px] font-bold text-brand-lime">One organized workflow</span>
        <span className="text-muted-foreground">From discovery to follow-up</span>
      </div>
    </div>
  );
}