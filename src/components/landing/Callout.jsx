import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";

const CHECKLIST = [
  "One central application tracker",
  "AI match analysis for every role",
  "Résumé tailoring and outreach support",
  "A repeatable routine you can own",
];

const BOARD = [
  { label: "Review saved opportunities", status: "Done", tone: "text-brand-lime" },
  { label: "Tailor résumé for priority role", status: "In progress", tone: "text-brand-violet" },
  { label: "Send recruiter follow-up", status: "Up next", tone: "text-muted-foreground" },
  { label: "Update application tracker", status: "Up next", tone: "text-muted-foreground" },
];

export default function Callout() {
  return (
    <section className="py-20">
      <div className="mx-auto w-[min(1160px,calc(100%-32px))]">
        <div className="grid items-center gap-10 rounded-[26px] border border-brand-violet/25 bg-[radial-gradient(ellipse_at_top_left,hsl(var(--brand-violet)/0.12),transparent_60%)] bg-card p-7 md:p-10 lg:grid-cols-2">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-brand-violet">
              Less chaos. More clarity.
            </span>
            <h2 className="mt-3 text-[clamp(1.7rem,3.4vw,2.6rem)] font-extrabold leading-[1.12] tracking-[-0.05em]">
              Your job search shouldn't feel like a <span className="text-gradient">second full-time job.</span>
            </h2>
            <p className="mt-4 text-[14.5px] leading-relaxed text-muted-foreground">
              Give every opportunity a place, every application a next step, and every work session a clear focus.
            </p>
            <ul className="mt-6 space-y-2.5">
              {CHECKLIST.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[13.5px] text-foreground/90">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-lime" />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              to="/register"
              className="mt-7 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-glow transition hover:brightness-110"
            >
              Create your workspace <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-2xl border border-border bg-background/70 p-5">
            <p className="text-[15px] font-bold">This week's focus</p>
            <p className="mb-4 text-[11px] text-muted-foreground">A sample action list inside your workflow</p>
            {BOARD.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-3 border-t border-border/60 py-3 text-[12.5px]"
              >
                <span className="text-foreground/90">{item.label}</span>
                <span className={`text-[11px] font-semibold ${item.tone}`}>{item.status}</span>
              </div>
            ))}
            <div className="mt-4 rounded-xl bg-brand-violet/10 p-3.5 text-[11.5px] leading-relaxed text-brand-soft">
              Keep your next move visible. Progress starts with a plan.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}