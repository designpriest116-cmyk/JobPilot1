import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import DashboardPreview from "@/components/landing/DashboardPreview";

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-aurora">
      <div className="mx-auto grid w-[min(1160px,calc(100%-32px))] items-center gap-12 py-16 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:py-24">
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-violet/40 bg-brand-violet/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-brand-soft">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-lime" />
            AI Career Command Center
          </span>

          <h1 className="mt-6 text-[clamp(2.6rem,5.6vw,4.2rem)] font-extrabold leading-[1.03] tracking-[-0.055em]">
            Take Control of Your <span className="text-gradient">Job Search.</span>
          </h1>

          <p className="mt-6 max-w-[540px] text-[17px] leading-relaxed text-muted-foreground">
            Discover opportunities, tailor your applications, and manage your career journey with AI — in one
            organized workspace built for job seekers.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-bold text-primary-foreground shadow-glow transition hover:-translate-y-0.5 hover:brightness-110"
            >
              Get Started <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#product"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card/60 px-5 py-3.5 text-sm font-bold text-foreground transition hover:bg-secondary"
            >
              Explore JobPilot
            </a>
          </div>

          <p className="mt-4 text-xs text-muted-foreground">
            Free to start · No credit card required · You stay in control of every application
          </p>
        </div>

        <div id="product" className="animate-fade-up scroll-mt-24 [animation-delay:120ms]">
          <DashboardPreview />
        </div>
      </div>
    </section>
  );
}