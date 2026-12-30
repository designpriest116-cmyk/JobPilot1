import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, CreditCard, Loader2, Sparkles, TriangleAlert } from "lucide-react";

import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PLANS, PLAN_LIMITS, currentMonthKey } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { items } from "@/lib/db";
import { WEB_FEATURE } from "@/lib/web-search";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/subscription")({
  head: () => ({ meta: [{ title: "Subscription — JobPilot" }] }),
  component: SubscriptionPage,
});

function SubscriptionPage() {
  const [state, setState] = useState({
    subscription: null,
    usage: { ai: 0, webSearches: 0, savedJobs: 0, resumes: 0, applications: 0 },
    transactions: [],
    loading: true,
  });
  const [setupOpen, setSetupOpen] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      base44.entities.Subscription.list({ limit: 1 }),
      base44.entities.AIUsage.count({ month: currentMonthKey(), feature: { $ne: WEB_FEATURE } }).catch(() => 0),
      base44.entities.AIUsage.count({ month: currentMonthKey(), feature: WEB_FEATURE }).catch(() => 0),
      base44.entities.SavedJob.count({}).catch(() => 0),
      base44.entities.Resume.count({}).catch(() => 0),
      base44.entities.Application.count({}).catch(() => 0),
      base44.entities.PaymentTransaction.list({ limit: 20, sort: "-created_date" }).catch(() => []),
    ])
      .then(([subscriptionResult, ai, webSearches, savedJobs, resumes, applications, transactions]) => {
        if (!active) return;
        setState({
          subscription: items(subscriptionResult)[0] || null,
          usage: {
            ai: Number(ai) || 0,
            webSearches: Number(webSearches) || 0,
            savedJobs: Number(savedJobs) || 0,
            resumes: Number(resumes) || 0,
            applications: Number(applications) || 0,
          },
          transactions: items(transactions),
          loading: false,
        });
      })
      .catch(() => active && setState((current) => ({ ...current, loading: false })));
    return () => {
      active = false;
    };
  }, []);

  const plan = state.subscription?.plan === "pro" && state.subscription?.status === "active" ? "pro" : "free";
  const limits = PLAN_LIMITS[plan];

  if (state.loading) {
    return (
      <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
        <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Subscription"
        description="Your plan, your usage, and what an upgrade would include. A plan only becomes active after a verified payment."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-brand-violet/30 bg-gradient-to-br from-brand-violet/[0.08] to-card p-5 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-brand-violet">Current plan</p>
              <h2 className="mt-1 text-[24px] font-extrabold tracking-[-0.04em]">{plan === "pro" ? "Pro" : "Free"}</h2>
              <p className="mt-1 text-[12px] text-muted-foreground">
                {state.subscription
                  ? `Status: ${state.subscription.status}${state.subscription.current_period_end ? ` · renews ${formatDate(state.subscription.current_period_end)}` : ""}`
                  : "No subscription record yet. You are using JobPilot on the Free limits."}
              </p>
            </div>
            <span className="rounded-full bg-brand-violet/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-brand-violet">
              {plan === "pro" ? "Active" : "Free tier"}
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {[
              ["AI generations this month", `${state.usage.ai} / ${limits.aiGenerations}`],
              ["Web job searches this month", `${state.usage.webSearches} / ${limits.webSearches}`],
              ["Saved jobs", `${state.usage.savedJobs} / ${limits.savedJobs}`],
              ["Résumés", `${state.usage.resumes} / ${limits.resumes}`],
              ["Applications tracked", `${state.usage.applications} / ${limits.applications}`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border bg-card px-3 py-2.5">
                <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">{label}</p>
                <p className="mt-0.5 text-[13px] font-bold">{value}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-2 flex items-center gap-1.5 text-[13.5px] font-bold">
            <CreditCard className="h-3.5 w-3.5" /> Billing history
          </h2>
          {state.transactions.length === 0 ? (
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              No payments recorded. When a payment provider confirms a charge, the receipt appears here.
            </p>
          ) : (
            <ul className="space-y-2">
              {state.transactions.map((transaction) => (
                <li
                  key={transaction.id}
                  className="flex items-center justify-between rounded-lg border border-border/70 px-2.5 py-2 text-[11px]"
                >
                  <span>
                    <span className="block font-semibold capitalize">{transaction.provider}</span>
                    <span className="block text-[10px] text-muted-foreground">
                      {formatDate(transaction.paid_at || transaction.created_date)}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "font-semibold",
                      transaction.status === "success" ? "text-brand-lime" : "text-muted-foreground",
                    )}
                  >
                    {transaction.currency} {Number(transaction.amount || 0).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {PLANS.map((item) => (
          <section
            key={item.id}
            className={cn(
              "rounded-2xl border p-5",
              item.id === plan ? "border-brand-violet/50 bg-card shadow-soft" : "border-border bg-card",
            )}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold">{item.name}</h2>
              {item.id === plan ? (
                <span className="rounded-full bg-brand-lime/15 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-brand-lime">
                  Current
                </span>
              ) : null}
            </div>
            <p className="mt-1 flex items-baseline gap-1">
              <span className="text-[26px] font-extrabold tracking-[-0.04em]">{item.price}</span>
              <span className="text-[11px] text-muted-foreground">{item.cadence}</span>
            </p>
            <ul className="mt-3 space-y-1.5">
              {item.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-[11.5px]">
                  <Check className="mt-0.5 h-3 w-3 shrink-0 text-brand-lime" />
                  {feature}
                </li>
              ))}
            </ul>

            {item.id === "pro" && plan !== "pro" ? (
              <Button onClick={() => setSetupOpen(true)} className="mt-4 w-full gap-1.5 bg-primary text-primary-foreground">
                <Sparkles className="h-3.5 w-3.5" /> Upgrade to Pro
              </Button>
            ) : null}
            {item.id === "free" && plan === "pro" ? (
              <p className="mt-4 text-[11px] text-muted-foreground">Manage or cancel your Pro plan from billing support.</p>
            ) : null}
          </section>
        ))}
      </div>

      <section className="mt-5 rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-2 flex items-center gap-1.5 text-[13.5px] font-bold">
          <TriangleAlert className="h-3.5 w-3.5 text-chart-5" /> Payment setup required
        </h2>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">
          JobPilot is prepared for Paystack and Flutterwave, with Stripe available where it suits the customer. No
          provider is connected yet, so no upgrade can be charged or activated. To go live you need:
        </p>
        <ul className="mt-2 space-y-1 text-[11.5px] text-muted-foreground">
          <li>• A Paystack or Flutterwave account, with public and secret keys stored as app secrets.</li>
          <li>• A webhook endpoint that verifies each payment signature before updating a subscription.</li>
          <li>• The plan prices configured on the provider, so amounts are never taken from the browser.</li>
        </ul>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Until then, the Pro plan cannot be purchased and JobPilot will not pretend it was.
        </p>
      </section>

      <p className="mt-4 text-center text-[11px] text-muted-foreground">
        Need help with billing?{" "}
        <Link to="/settings" className="font-semibold text-brand-violet">
          See the support section in Settings
        </Link>
        .
      </p>

      <Dialog open={setupOpen} onOpenChange={setSetupOpen}>
        <DialogContent className="max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Upgrades need a payment provider</DialogTitle>
            <DialogDescription>
              This app has no payment provider connected, so nothing can be charged and no plan can be activated.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-[12px] leading-relaxed text-muted-foreground">
            <p>The exact steps to enable Pro billing:</p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>Create the Pro plan on Paystack (recommended for Nigeria) or Flutterwave.</li>
              <li>Add the provider keys as app secrets — never in the browser code.</li>
              <li>Connect the provider's webhook so JobPilot can verify each successful charge.</li>
              <li>Only a verified webhook event will set the subscription to Pro.</li>
            </ol>
            <p className="text-[11px]">Your account stays on Free limits until then. Nothing has been charged.</p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}