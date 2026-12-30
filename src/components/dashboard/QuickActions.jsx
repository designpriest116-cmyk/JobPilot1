import { Link } from "@tanstack/react-router";
import { BellPlus, FileSearch, FileText, Plus, Search } from "lucide-react";

const ACTIONS = [
  { label: "Add a job", to: "/jobs?add=1", icon: Plus },
  { label: "Generate cover letter", to: "/studio/cover-letter", icon: FileText },
  { label: "Analyze résumé", to: "/studio/ats", icon: FileSearch },
  { label: "Find jobs", to: "/jobs", icon: Search },
  { label: "Schedule follow-up", to: "/reminders?add=1", icon: BellPlus },
];

export default function QuickActions() {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="mb-3 text-[14px] font-bold">Quick actions</h2>
      <div className="flex flex-wrap gap-2">
        {ACTIONS.map(({ label, to, icon: Icon }) => (
          <Link
            key={label}
            to={to}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary/60 px-3 py-2 text-[11.5px] font-semibold transition hover:border-brand-violet/40 hover:text-brand-violet"
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </Link>
        ))}
      </div>
    </section>
  );
}