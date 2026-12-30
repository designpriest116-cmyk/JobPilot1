import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

export default function FinalCta() {
  return (
    <section className="border-t border-border/60 py-20">
      <div className="mx-auto w-[min(1160px,calc(100%-32px))]">
        <div className="relative overflow-hidden rounded-[28px] border border-brand-violet/25 bg-aurora px-6 py-14 text-center md:px-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-violet/40 bg-brand-violet/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-brand-soft">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-lime" />
            Your next move starts now
          </span>
          <h2 className="mx-auto mt-5 max-w-[720px] text-[clamp(1.9rem,4.4vw,3rem)] font-extrabold leading-[1.08] tracking-[-0.055em]">
            Bring structure to your search. <span className="text-gradient">Move with intention.</span>
          </h2>
          <p className="mx-auto mt-4 max-w-[540px] text-[14.5px] leading-relaxed text-muted-foreground">
            Build a job-search routine you can actually stick to — with AI as your assistant, not your replacement.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground shadow-glow transition hover:-translate-y-0.5 hover:brightness-110"
            >
              Get Started <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card/60 px-6 py-3.5 text-sm font-bold text-foreground transition hover:bg-secondary"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}