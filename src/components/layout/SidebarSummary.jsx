import { Link } from "@tanstack/react-router";
import useApplicationSummary from "@/hooks/useApplicationSummary";
import { STATUSES, STATUS_META } from "@/lib/constants";

export default function SidebarSummary({ onNavigate }) {
  const { total, counts } = useApplicationSummary();
  if (!total) return null;

  return (
    <Link
      to="/applications"
      onClick={onNavigate}
      className="mt-2 block rounded-xl border border-sidebar-border bg-card/60 px-3 py-2.5 transition hover:border-brand-violet/40"
    >
      <span className="flex items-baseline justify-between">
        <span className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Applications</span>
        <span className="text-[13px] font-bold text-foreground">{total}</span>
      </span>
      <span className="mt-1.5 flex flex-wrap gap-1">
        {STATUSES.filter((status) => counts[status]).map((status) => (
          <span
            key={status}
            className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${STATUS_META[status].className}`}
          >
            {STATUS_META[status].label} {counts[status]}
          </span>
        ))}
      </span>
    </Link>
  );
}