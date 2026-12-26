import { createFileRoute } from "@tanstack/react-router";
import LandingNav from "@/components/landing/LandingNav";
import Hero from "@/components/landing/Hero";
import Features from "@/components/landing/Features";
import HowItWorks from "@/components/landing/HowItWorks";
import Callout from "@/components/landing/Callout";
import Pricing from "@/components/landing/Pricing";
import Faq from "@/components/landing/Faq";
import FinalCta from "@/components/landing/FinalCta";
import Footer from "@/components/landing/Footer";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JobPilot — Take Control of Your Job Search" },
      {
        name: "description",
        content:
          "Discover opportunities, tailor your applications, and manage your career journey with AI. JobPilot is the AI career command center for job seekers.",
      },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <LandingNav />
      <main>
        <Hero />
        <div className="border-y border-border/60 py-5 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Built to help you <span className="text-foreground">search with clarity</span> ·{" "}
          <span className="text-foreground">apply with intention</span> ·{" "}
          <span className="text-foreground">stay consistent</span>
        </div>
        <Features />
        <HowItWorks />
        <Callout />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}