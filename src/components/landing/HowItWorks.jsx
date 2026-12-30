import SectionHead from "@/components/landing/SectionHead";

const STEPS = [
  {
    step: "Step 01 / Set up",
    title: "Build your command center",
    body: "Add your profile, preferences and résumés so every match, letter and suggestion is grounded in your real experience.",
  },
  {
    step: "Step 02 / Personalize",
    title: "Put AI to work",
    body: "Analyze fit, tailor documents, prepare for interviews and draft outreach — then review and edit everything before you send.",
  },
  {
    step: "Step 03 / Move forward",
    title: "Track and take action",
    body: "Move applications through your pipeline, keep follow-ups visible and see what is actually working in your search.",
  },
];

export default function HowItWorks() {
  return (
    <section
      id="how"
      className="scroll-mt-20 border-y border-border/60 bg-gradient-to-b from-transparent via-brand-violet/[0.04] to-transparent py-20"
    >
      <div className="mx-auto w-[min(1160px,calc(100%-32px))]">
        <SectionHead
          kicker="Simple by design"
          title={
            <>
              Three steps. A more <span className="text-gradient">intentional search.</span>
            </>
          }
          description="Set up your workspace, make AI work alongside you, and keep your next steps visible."
        />

        <div className="grid gap-6 md:grid-cols-3">
          {STEPS.map((item, index) => (
            <article key={item.step} className="border-t border-brand-violet/40 pt-5">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-brand-lime">
                {item.step}
              </span>
              <h3 className="mt-3 text-[20px] font-bold tracking-[-0.035em]">{item.title}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">{item.body}</p>
              <span className="mt-4 inline-block text-[11px] font-semibold text-muted-foreground/70">
                0{index + 1} / 03
              </span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}