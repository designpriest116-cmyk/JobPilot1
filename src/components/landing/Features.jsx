import { Clock, FileText, Mail, Search, Sparkles, Target } from "lucide-react";
import SectionHead from "@/components/landing/SectionHead";

const FEATURES = [
  {
    icon: Search,
    title: "Find better-fit opportunities",
    body: "Search and filter roles by location, work arrangement, seniority and salary — with every listing's source and last-verified date shown.",
  },
  {
    icon: Sparkles,
    title: "Match score before you apply",
    body: "See a 0–100 match with strong matches, missing skills and eligibility concerns, explained in plain language.",
  },
  {
    icon: FileText,
    title: "Tailor your résumé with AI",
    body: "Turn a job description into targeted improvements and accept or reject each suggestion — never invented credentials.",
  },
  {
    icon: Mail,
    title: "Sharper cover letters",
    body: "Generate a letter grounded in your real experience, edit it, save versions, and download it as a PDF.",
  },
  {
    icon: Target,
    title: "Track every application",
    body: "Table, pipeline and calendar views for company, role, stage, recruiter details, documents and next steps.",
  },
  {
    icon: Clock,
    title: "Never miss a follow-up",
    body: "Reminders for interviews, assessments and follow-ups, plus in-app notifications and email nudges.",
  },
];

export default function Features() {
  return (
    <section id="features" className="scroll-mt-20 border-t border-border/60 py-20">
      <div className="mx-auto w-[min(1160px,calc(100%-32px))]">
        <SectionHead
          kicker="Everything in one place"
          title={
            <>
              Turn job hunting into a <span className="text-gradient">repeatable system.</span>
            </>
          }
          description="Stop juggling scattered tabs, forgotten deadlines and one-size-fits-all applications. Use a workflow that keeps your search moving."
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <article
              key={title}
              className="group rounded-[18px] border border-border bg-gradient-to-br from-card to-card/50 p-6 transition duration-300 hover:-translate-y-1 hover:border-brand-violet/40 hover:shadow-soft"
            >
              <span className="mb-5 grid h-11 w-11 place-items-center rounded-xl bg-brand-violet/12 text-brand-violet transition group-hover:bg-brand-violet/20">
                <Icon className="h-[19px] w-[19px]" />
              </span>
              <h3 className="text-[16.5px] font-bold tracking-[-0.02em]">{title}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}