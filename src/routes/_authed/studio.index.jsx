import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, FileSearch, FileText, MessagesSquare, PenLine, Sparkles, Wand2 } from "lucide-react";

import PageHeader from "@/components/common/PageHeader";
import { formatDate } from "@/lib/format";
import { items } from "@/lib/db";

export const Route = createFileRoute("/_authed/studio/")({
  head: () => ({ meta: [{ title: "AI Career Studio — JobPilot" }] }),
  component: StudioPage,
});

const TOOLS = [
  {
    to: "/studio/cover-letter",
    icon: FileText,
    title: "Cover letter generator",
    body: "A specific, employer-aware letter built from your real experience, in the tone you choose.",
  },
  {
    to: "/studio/tailor",
    icon: Wand2,
    title: "Résumé tailoring",
    body: "Rewrite bullet points for one role — accept or reject each suggestion, with nothing invented.",
  },
  {
    to: "/studio/ats",
    icon: FileSearch,
    title: "ATS analysis",
    body: "Keyword coverage, requirement gaps and formatting concerns, with a clear disclaimer.",
  },
  {
    to: "/studio/interview",
    icon: MessagesSquare,
    title: "Interview preparation",
    body: "Likely, behavioural and role-specific questions with answer frameworks from your own projects.",
  },
  {
    to: "/studio/summary",
    icon: PenLine,
    title: "Professional summaries",
    body: "LinkedIn headline and About, CV summary, portfolio intro and a short bio.",
  },
  {
    to: "/studio/assistant",
    icon: Sparkles,
    title: "Career assistant",
    body: "Ask questions about your search. It reads only your own profile, résumés and applications.",
  },
];

function StudioPage() {
  const [saved, setSaved] = useState({ letters: [], analyses: [] });

  useEffect(() => {
    let active = true;
    Promise.all([
      base44.entities.CoverLetter.list({ limit: 5, sort: "-created_date" }),
      base44.entities.AIAnalysis.list({ limit: 5, sort: "-created_date" }),
    ])
      .then(([letters, analyses]) => {
        if (!active) return;
        setSaved({ letters: items(letters), analyses: items(analyses) });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <PageHeader
        title="AI Career Studio"
        description="Every tool works from your own profile and documents. Nothing is fabricated, and every output is yours to edit before you use it."
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {TOOLS.map(({ to, icon: Icon, title, body }) => (
          <Link
            key={to}
            to={to}
            className="group rounded-2xl border border-border bg-card p-5 transition hover:-translate-y-0.5 hover:border-brand-violet/40 hover:shadow-soft"
          >
            <span className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-brand-violet/12 text-brand-violet">
              <Icon className="h-4.5 w-4.5" />
            </span>
            <h2 className="text-[14.5px] font-bold tracking-[-0.02em]">{title}</h2>
            <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">{body}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-violet">
              Open <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 text-[13.5px] font-bold">Recent cover letters</h2>
          {saved.letters.length === 0 ? (
            <p className="text-[11.5px] text-muted-foreground">Saved letters will appear here.</p>
          ) : (
            <ul className="space-y-2">
              {saved.letters.map((letter) => (
                <li key={letter.id} className="rounded-lg border border-border/70 px-3 py-2">
                  <p className="truncate text-[12px] font-semibold">{letter.title || "Cover letter"}</p>
                  <p className="text-[10.5px] text-muted-foreground">
                    {letter.company || "No company"} · {formatDate(letter.created_date)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 text-[13.5px] font-bold">Recent analyses</h2>
          {saved.analyses.length === 0 ? (
            <p className="text-[11.5px] text-muted-foreground">Match scores, ATS reports and interview prep will appear here.</p>
          ) : (
            <ul className="space-y-2">
              {saved.analyses.map((analysis) => (
                <li key={analysis.id} className="flex items-center justify-between gap-2 rounded-lg border border-border/70 px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] font-semibold">
                      {analysis.job_title || analysis.type} {analysis.company ? `· ${analysis.company}` : ""}
                    </span>
                    <span className="block text-[10.5px] capitalize text-muted-foreground">
                      {analysis.type} · {formatDate(analysis.created_date)}
                    </span>
                  </span>
                  {analysis.score ? (
                    <span className="shrink-0 rounded-full bg-brand-violet/10 px-2 py-0.5 text-[10px] font-bold text-brand-violet">
                      {Math.round(analysis.score)}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}