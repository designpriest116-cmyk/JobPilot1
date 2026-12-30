import { base44 } from "@/api/base44Client";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Search, ShieldCheck, ShieldOff, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import DeletionRequests from "@/components/admin/DeletionRequests";
import PilotMetrics from "@/components/admin/PilotMetrics";
import PageHeader from "@/components/common/PageHeader";
import EmptyState from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/AuthContext";
import { getAdminStats } from "@/lib/server-fns";
import { formatDate } from "@/lib/format";
import { items } from "@/lib/db";

export const Route = createFileRoute("/_authed/admin")({
  head: () => ({ meta: [{ title: "Admin — JobPilot" }] }),
  component: AdminPage,
});

function AdminPage() {
  const { user } = useAuth();
  const runStats = useServerFn(getAdminStats);

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [updating, setUpdating] = useState("");
  const [settings, setSettings] = useState({ job_source_policy: "", ai_usage_note: "" });
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (user?.role !== "admin") {
      setLoading(false);
      return;
    }
    runStats()
      .then((data) => setStats(data))
      .catch((err) => setError(err?.message || "Platform statistics could not be loaded."))
      .finally(() => setLoading(false));
  }, [runStats, user]);

  useEffect(() => {
    if (user?.role !== "admin") return;
    base44.entities.AdminSettings.list({ limit: 50 })
      .then((result) => {
        const records = items(result);
        const map = {};
        records.forEach((record) => {
          map[record.key] = record.value || "";
        });
        setSettings((current) => ({ ...current, ...map }));
      })
      .catch(() => {});
  }, [user]);

  const filteredUsers = useMemo(() => {
    if (!stats) return [];
    const term = query.trim().toLowerCase();
    if (!term) return stats.users;
    return stats.users.filter((item) => `${item.email} ${item.full_name || ""}`.toLowerCase().includes(term));
  }, [stats, query]);

  const toggleStatus = async (account) => {
    setUpdating(account.id);
    const next = account.account_status === "suspended" ? "active" : "suspended";
    try {
      await base44.entities.User.update(account.id, { account_status: next });
      setStats((current) => ({
        ...current,
        users: current.users.map((item) => (item.id === account.id ? { ...item, account_status: next } : item)),
      }));
      toast.success(next === "suspended" ? "Account suspended." : "Account reactivated.");
    } catch {
      toast.error("That account could not be updated.");
    } finally {
      setUpdating("");
    }
  };

  const saveSetting = async (key) => {
    setSavingSettings(true);
    try {
      const existing = items(await base44.entities.AdminSettings.filter({ key }, { limit: 1 }));
      if (existing[0]) await base44.entities.AdminSettings.update(existing[0].id, { value: settings[key] });
      else await base44.entities.AdminSettings.create({ key, value: settings[key] });
      toast.success("Setting saved.");
    } finally {
      setSavingSettings(false);
    }
  };

  if (user?.role !== "admin") {
    return (
      <EmptyState
        icon={ShieldOff}
        title="Administrator access required"
        description="This area is limited to platform administrators. If you believe you should have access, ask a workspace administrator to grant it."
      />
    );
  }

  if (loading) {
    return (
      <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
        <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-5 text-[12.5px] text-destructive">
        {error}
      </div>
    );
  }

  const totals = stats?.totals || {};
  const plans = stats?.plans || {};

  return (
    <div className="space-y-5">
      <PageHeader
        title="Admin"
        description="Platform-level health and account management. Personal résumés, inboxes and application details are never shown here."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-lime/40 bg-brand-lime/10 px-2.5 py-1 text-[10.5px] font-semibold text-brand-lime">
            <ShieldCheck className="h-3 w-3" /> Administrator
          </span>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Registered users", totals.users],
          ["Active accounts", totals.activeUsers],
          ["New in 30 days", totals.newSignups],
          ["Suspended", totals.suspendedUsers],
          ["Applications", totals.applications],
          ["Résumés stored", totals.resumes],
          ["Jobs on boards", totals.jobs],
          ["Pro subscribers", plans.pro || 0],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{label}</p>
            <p className="mt-1.5 text-[22px] font-extrabold leading-none tracking-[-0.04em]">{value ?? 0}</p>
          </div>
        ))}
      </div>

      <PilotMetrics />
      <DeletionRequests />

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="min-w-0 rounded-2xl border border-border bg-card p-5 lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[14px] font-bold">Accounts</h2>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by email or name"
                className="h-8 w-[220px] pl-8 text-[11.5px]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-[11.5px]">
              <thead>
                <tr className="text-[9.5px] uppercase tracking-[0.08em] text-muted-foreground">
                  <th className="pb-2 font-semibold">User</th>
                  <th className="pb-2 font-semibold">Role</th>
                  <th className="pb-2 font-semibold">Joined</th>
                  <th className="pb-2 font-semibold">Status</th>
                  <th className="pb-2 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((account) => (
                  <tr key={account.id} className="border-t border-border/60">
                    <td className="py-2">
                      <span className="block font-semibold">{account.full_name || "Unnamed user"}</span>
                      <span className="block text-[10px] text-muted-foreground">{account.email}</span>
                    </td>
                    <td className="py-2 capitalize text-muted-foreground">{account.role}</td>
                    <td className="py-2 text-muted-foreground">{formatDate(account.created_date)}</td>
                    <td className="py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                          account.account_status === "suspended"
                            ? "bg-destructive/10 text-destructive"
                            : "bg-brand-lime/15 text-brand-lime"
                        }`}
                      >
                        {account.account_status === "suspended" ? "Suspended" : "Active"}
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => toggleStatus(account)}
                        disabled={updating === account.id}
                        className="h-7 text-[10.5px]"
                      >
                        {updating === account.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : account.account_status === "suspended" ? (
                          "Reactivate"
                        ) : (
                          "Suspend"
                        )}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredUsers.length === 0 ? (
              <p className="py-6 text-center text-[11.5px] text-muted-foreground">No accounts match that search.</p>
            ) : null}
          </div>
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 text-[13.5px] font-bold">AI usage by feature</h2>
            {!stats?.aiByFeature?.length ? (
              <p className="text-[11.5px] text-muted-foreground">No AI generations recorded this month.</p>
            ) : (
              <ul className="space-y-1.5">
                {stats.aiByFeature.map((row) => (
                  <li key={row.feature} className="flex items-center justify-between text-[11.5px]">
                    <span className="capitalize text-muted-foreground">{String(row.feature).replace(/_/g, " ")}</span>
                    <span className="font-semibold">{row.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13.5px] font-bold">Subscription distribution</h2>
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="text-muted-foreground">Free</span>
              <span className="font-semibold">{plans.free || 0}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[11.5px]">
              <span className="text-muted-foreground">Pro</span>
              <span className="font-semibold">{plans.pro || 0}</span>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13.5px] font-bold">Integration status</h2>
            <ul className="space-y-1.5 text-[11.5px]">
              <li className="flex items-center justify-between">
                <span className="text-muted-foreground">Gmail</span>
                <span className="font-semibold text-chart-5">Not configured</span>
              </li>
              <li className="flex items-center justify-between">
                <span className="text-muted-foreground">Payments</span>
                <span className="font-semibold text-chart-5">Not configured</span>
              </li>
              <li className="flex items-center justify-between">
                <span className="text-muted-foreground">AI gateway</span>
                <span className="font-semibold text-brand-lime">Active</span>
              </li>
            </ul>
          </section>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-2 text-[13.5px] font-bold">Job source policy</h2>
          <p className="mb-2 text-[11px] text-muted-foreground">
            Shown to the team. JobPilot only accepts manually added listings and user-submitted URLs.
          </p>
          <Textarea
            rows={4}
            value={settings.job_source_policy || ""}
            onChange={(event) => setSettings((current) => ({ ...current, job_source_policy: event.target.value }))}
            placeholder="e.g. Approved sources: company career pages, user-submitted URLs. Never scrape LinkedIn or Indeed."
          />
          <Button variant="outline" onClick={() => saveSetting("job_source_policy")} disabled={savingSettings} className="mt-2">
            Save
          </Button>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-2 flex items-center gap-1.5 text-[13.5px] font-bold">
            <TriangleAlert className="h-3.5 w-3.5 text-chart-5" /> Error logs
          </h2>
          <p className="text-[11.5px] leading-relaxed text-muted-foreground">
            JobPilot does not keep its own error log table. Runtime errors and backend failures are recorded by the
            platform — open the app dashboard's Logs page to review them. Nothing is hidden here; there is simply no
            in-app log store.
          </p>
          <div className="mt-3 rounded-lg border border-border/70 bg-secondary/40 px-3 py-2 text-[11px] text-muted-foreground">
            AI limits are enforced on the server for each plan: 5 generations per month on Free, 150 on Pro.
          </div>
        </section>
      </div>
    </div>
  );
}