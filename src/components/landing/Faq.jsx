import { ChevronDown } from "lucide-react";
import SectionHead from "@/components/landing/SectionHead";

const QUESTIONS = [
  {
    q: "Does JobPilot apply to jobs for me automatically?",
    a: "Only if you choose to. By default you review, edit and approve everything JobPilot prepares. You can turn on automatic sending for strong, clear matches while JobPilot is open, with a daily limit and time to stop each one. Anything unclear waits for you. When an employer accepts applications by email, JobPilot sends yours from your own Gmail. When an employer uses its own form, you submit it there, and the JobPilot browser extension can fill in your details for you to check.",
  },
  {
    q: "Where do the job listings come from?",
    a: "From public job feeds such as Remotive, Arbeitnow and RemoteOK, from the job boards of companies you follow, and from listings you add yourself. JobPilot does not scrape LinkedIn or Indeed, and never invents listings. Every job shows its source and the date it was last verified.",
  },
  {
    q: "Will it guarantee me a job or an interview?",
    a: "No tool can guarantee employment, interviews or ATS success. JobPilot is designed to help you work more consistently, present your experience honestly and keep your search organized.",
  },
  {
    q: "Can I use JobPilot for roles outside Nigeria?",
    a: "Yes. You can search and track international, remote, hybrid and onsite roles. Always check each employer's location and work authorization requirements — JobPilot flags eligibility concerns but cannot confirm them.",
  },
  {
    q: "Does the AI invent experience on my résumé?",
    a: "No. AI tools are instructed to work only from the experience you provide, and tailoring suggestions are shown one by one so you can accept or reject each change.",
  },
  {
    q: "How does billing work?",
    a: "You start on the Free plan. Pro is available monthly, and a subscription only becomes active after a payment is verified with the payment provider — never before.",
  },
];

export default function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 border-t border-border/60 py-20">
      <div className="mx-auto w-[min(760px,calc(100%-32px))]">
        <SectionHead kicker="Questions, answered" title="Before you get started." />
        <div className="divide-y divide-border rounded-2xl border border-border bg-card">
          {QUESTIONS.map((item) => (
            <details key={item.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[14px] font-semibold">
                {item.q}
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-[13.5px] leading-relaxed text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}