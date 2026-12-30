import { Link } from "@tanstack/react-router";
import Logo from "@/components/brand/Logo";
import { LEGAL } from "@/lib/legal";

export default function LegalPage({ title, intro, sections }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex h-[72px] w-[min(760px,calc(100%-32px))] items-center">
          <Link to="/"><Logo /></Link>
        </div>
      </header>
      <main className="mx-auto w-[min(760px,calc(100%-32px))] py-10">
        <h1 className="text-[28px] font-extrabold tracking-[-0.035em]">{title}</h1>
        <p className="mt-1 text-[12.5px] text-muted-foreground">Last updated {LEGAL.updated}</p>
        {!LEGAL.reviewed ? (
          <p className="mt-4 rounded-lg border border-chart-5/40 bg-chart-5/10 px-3 py-2 text-[12.5px]">
            Draft for the pilot. This wording has not had a legal review yet and may change.
          </p>
        ) : null}
        <p className="mt-6 text-[14px] leading-relaxed">{intro}</p>
        {sections.map(({ heading, points }) => (
          <section key={heading} className="mt-7">
            <h2 className="text-[16px] font-bold">{heading}</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-foreground/90">
              {points.map((point) => <li key={point}>{point}</li>)}
            </ul>
          </section>
        ))}
        <section className="mt-7">
          <h2 className="text-[16px] font-bold">Contact</h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-foreground/90">
            {LEGAL.operator ? `JobPilot is run by ${LEGAL.operator}. ` : ""}
            {LEGAL.contactEmail ? (
              <>Write to <a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold text-brand-violet">{LEGAL.contactEmail}</a>.</>
            ) : (
              "Contact the person who invited you to the JobPilot pilot."
            )}
          </p>
        </section>
      </main>
    </div>
  );
}
