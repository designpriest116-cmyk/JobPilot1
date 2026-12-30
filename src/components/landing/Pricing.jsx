import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import SectionHead from "@/components/landing/SectionHead";

const PLANS = [
  {
    name: "Free",
    price: "₦0",
    cadence: "forever",
    blurb: "Everything you need to get organized and start applying with intent.",
    features: [
      "Application tracker with pipeline views",
      "Up to 10 saved jobs",
      "5 AI generations per month",
      "1 résumé in your library",
      "Reminders and in-app notifications",
    ],
    cta: "Start free",
    highlight: false,
  },
  {
    name: "Pro",
    price: "₦12,000",
    cadence: "per month",
    blurb: "For an active search: more AI, unlimited tracking and deeper insight.",
    features: [
      "Unlimited applications and saved jobs",
      "150 AI generations per month",
      "Cover letters, résumé tailoring and ATS analysis",
      "Interview preparation and professional summaries",
      "Career insights and advanced reminders",
      "Gmail communications where connected",
    ],
    cta: "Choose Pro",
    highlight: true,
  },
];

export default function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-20 border-t border-border/60 py-20">
      <div className="mx-auto w-[min(1160px,calc(100%-32px))]">
        <SectionHead
          kicker="Get started"
          title={
            <>
              Make your next move <span className="text-gradient">with a plan.</span>
            </>
          }
          description="Start free. Upgrade when your search gets busy. Cancel any time."
        />

        <div className="mx-auto grid max-w-[860px] gap-5 md:grid-cols-2">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`relative rounded-[22px] border p-7 ${
                plan.highlight
                  ? "border-brand-violet/50 bg-gradient-to-b from-brand-violet/[0.08] to-card shadow-soft"
                  : "border-border bg-card"
              }`}
            >
              {plan.highlight ? (
                <span className="absolute right-6 top-6 rounded-full bg-brand-violet/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-brand-violet">
                  Most popular
                </span>
              ) : null}
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-muted-foreground">
                {plan.name}
              </p>
              <p className="mt-3 flex items-baseline gap-1.5">
                <span className="text-[34px] font-extrabold tracking-[-0.05em]">{plan.price}</span>
                <span className="text-[12px] text-muted-foreground">{plan.cadence}</span>
              </p>
              <p className="mt-2 min-h-[40px] text-[13px] leading-relaxed text-muted-foreground">{plan.blurb}</p>

              <Link
                to="/register"
                className={`mt-6 flex items-center justify-center rounded-xl px-4 py-3 text-[13.5px] font-bold transition ${
                  plan.highlight
                    ? "bg-primary text-primary-foreground shadow-glow hover:brightness-110"
                    : "border border-border bg-secondary text-foreground hover:bg-muted"
                }`}
              >
                {plan.cta}
              </Link>

              <ul className="mt-6 space-y-2.5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5 text-[13px] text-foreground/85">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-lime" />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="mx-auto mt-6 max-w-[620px] text-center text-[11.5px] leading-relaxed text-muted-foreground">
          Plans are billed securely through supported payment providers. No subscription is activated without a
          verified payment. JobPilot never guarantees interviews, offers or ATS success.
        </p>
      </div>
    </section>
  );
}