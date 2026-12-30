import { base44 } from "@/api/base44Client";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { format, startOfWeek, subWeeks } from "date-fns";
import { BarChart3, Loader2, TriangleAlert } from "lucide-react";

import PageHeader from "@/components/common/PageHeader";
import EmptyState from "@/components/common/EmptyState";
import { isSubmitted, STATUSES, STATUS_META } from "@/lib/constants";
import { items } from "@/lib/db";

export const Route = createFileRoute("/_authed/insights")({
  head: () => ({ meta: [{ title: "Career insights — JobPilot" }] }),
  component: InsightsPage,
});

const RESPONDED = ["assessment", "interview", "offer", "rejected"];

function InsightsPage() {
  const [applications, setApplications] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      base44.entities.Application.list({ limit: 200, sort: "-created_date" }),
      base44.entities.ApplicationActivity.list({ limit: 400, sort: "created_date" }),
    ])
      .then(([applicationResult, activityResult]) => {
        if (!active) return;
        setApplications(items(applicationResult));
        setActivities(items(activityResult));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const metrics = useMemo(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const monthAgo = now - 30 * 24 * 60 * 60 * 1000;

    const submitted = applications.filter((application) => isSubmitted(application.status));
    const responded = submitted.filter((application) => RESPONDED.includes(application.status));
    const interviews = submitted.filter((application) => ["interview", "offer"].includes(application.status));
    const offers = applications.filter((application) => application.status === "offer");

    const firstResponses = applications
      .map((application) => {
        const changes = activities
          .filter(
            (activity) =>
              activity.application_id === application.id &&
              activity.type === "status_change" &&
              RESPONDED.includes(activity.to_status),
          )
          .map((activity) => new Date(activity.created_date).getTime())
          .sort((a, b) => a - b);
        if (!changes.length || !application.application_date) return null;
        const days = (changes[0] - new Date(application.application_date).getTime()) / (24 * 60 * 60 * 1000);
        return days >= 0 ? days : null;
      })
      .filter((value) => value !== null);

    const avgResponse = firstResponses.length
      ? firstResponses.reduce((sum, value) => sum + value, 0) / firstResponses.length
      : null;

    const byIndustry = {};
    const byTitle = {};
    applications.forEach((application) => {
      if (application.industry) byIndustry[application.industry] = (byIndustry[application.industry] || 0) + 1;
      if (application.job_title) byTitle[application.job_title] = (byTitle[application.job_title] || 0) + 1;
    });

    const byResume = {};
    applications.forEach((application) => {
      const key = application.resume_name || "Not specified";
      if (!byResume[key]) byResume[key] = { applications: 0, interviews: 0, offers: 0 };
      byResume[key].applications += 1;
      if (["interview", "offer"].includes(application.status)) byResume[key].interviews += 1;
      if (application.status === "offer") byResume[key].offers += 1;
    });

    return {
      total: applications.length,
      weekly: applications.filter((application) => new Date(application.created_date).getTime() >= weekAgo).length,
      monthly: applications.filter((application) => new Date(application.created_date).getTime() >= monthAgo).length,
      submitted: submitted.length,
      responseRate: submitted.length ? Math.round((responded.length / submitted.length) * 100) : null,
      interviewRate: submitted.length ? Math.round((interviews.length / submitted.length) * 100) : null,
      offerRate: submitted.length ? Math.round((offers.length / submitted.length) * 100) : null,
      avgResponse,
      byIndustry: Object.entries(byIndustry).sort((a, b) => b[1] - a[1]).slice(0, 5),
      byTitle: Object.entries(byTitle).sort((a, b) => b[1] - a[1]).slice(0, 5),
      byResume: Object.entries(byResume),
      distribution: STATUSES.map((status) => ({
        status,
        label: STATUS_META[status].label,
        count: applications.filter((application) => application.status === status).length,
      })),
    };
  }, [applications, activities]);

  const weeklySeries = useMemo(() => {
    const weeks = Array.from({ length: 8 }, (_, index) => startOfWeek(subWeeks(new Date(), 7 - index), { weekStartsOn: 1 }));
    return weeks.map((week) => {
      const end = new Date(week.getTime() + 7 * 24 * 60 * 60 * 1000);
      const count = applications.filter((application) => {
        const created = new Date(application.created_date);
        return created >= week && created < end;
      }).length;
      return { label: format(week, "d MMM"), count };
    });
  }, [applications]);

  if (loading) {
    return (
      <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
        <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
      </div>
    );
  }

  if (applications.length === 0) {
    return (
      <div>
        <PageHeader title="Career insights" description="What is working in your search, calculated from your own records." />
        <EmptyState
          icon={BarChart3}
          title="No data yet"
          description="Add applications to your tracker and insights will appear here. We never show estimates based on nothing."
          action={<Link to="/applications?add=1" className="rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-primary-foreground">Add an application</Link>}
        />
      </div>
    );
  }

  const smallSample = applications.length < 5;
  const maxDistribution = Math.max(...metrics.distribution.map((item) => item.count), 1);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Career insights"
        description="Every number below is calculated from your own application records. Nothing is estimated or borrowed."
      />

      {smallSample ? (
        <div className="flex items-start gap-2 rounded-xl border border-chart-5/30 bg-chart-5/[0.06] px-3 py-2.5 text-[11.5px] text-foreground/90">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-chart-5" />
          <span>
            You have {applications.length} application{applications.length === 1 ? "" : "s"} tracked. Conversion rates
            are not meaningful on a small sample — treat them as a rough signal until you have more.
          </span>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {[
          ["Total applications", metrics.total],
          ["This week", metrics.weekly],
          ["Last 30 days", metrics.monthly],
          ["Response rate", metrics.responseRate === null ? "—" : `${metrics.responseRate}%`],
          ["Interview rate", metrics.interviewRate === null ? "—" : `${metrics.interviewRate}%`],
          ["Offer rate", metrics.offerRate === null ? "—" : `${metrics.offerRate}%`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{label}</p>
            <p className="mt-1.5 text-[22px] font-extrabold leading-none tracking-[-0.04em]">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-1 text-[13.5px] font-bold">Application activity, last 8 weeks</h2>
          <p className="mb-3 text-[11px] text-muted-foreground">Applications added each week.</p>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklySeries} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip
                  cursor={{ fill: "hsl(var(--secondary))" }}
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 10,
                    fontSize: 11,
                    color: "hsl(var(--popover-foreground))",
                  }}
                />
                <Bar dataKey="count" fill="hsl(var(--brand-violet))" radius={[5, 5, 0, 0]} maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 text-[13.5px] font-bold">Status distribution</h2>
          <div className="space-y-2">
            {metrics.distribution.map((item) => (
              <div key={item.status} className="flex items-center gap-2.5">
                <span className="w-[70px] shrink-0 text-[10.5px] text-muted-foreground">{item.label}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                  <span
                    className="block h-full rounded-full bg-brand-violet"
                    style={{ width: `${(item.count / maxDistribution) * 100}%` }}
                  />
                </span>
                <span className="w-5 text-right text-[10.5px] font-bold tabular-nums">{item.count}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-lg border border-border/70 bg-secondary/40 px-3 py-2 text-[11px]">
            <span className="font-semibold">Average time to first response: </span>
            {metrics.avgResponse === null
              ? "Not enough response data yet."
              : `${metrics.avgResponse.toFixed(1)} days`}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 text-[13.5px] font-bold">Most applied industries</h2>
          {metrics.byIndustry.length === 0 ? (
            <p className="text-[11.5px] text-muted-foreground">Add an industry to your applications to see this.</p>
          ) : (
            <ul className="space-y-1.5">
              {metrics.byIndustry.map(([label, count]) => (
                <li key={label} className="flex items-center justify-between text-[11.5px]">
                  <span className="text-foreground/90">{label}</span>
                  <span className="font-semibold text-muted-foreground">{count}</span>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mb-2 mt-5 text-[13.5px] font-bold">Most applied job titles</h2>
          {metrics.byTitle.length === 0 ? (
            <p className="text-[11.5px] text-muted-foreground">No titles recorded yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {metrics.byTitle.map(([label, count]) => (
                <li key={label} className="flex items-center justify-between text-[11.5px]">
                  <span className="truncate text-foreground/90">{label}</span>
                  <span className="font-semibold text-muted-foreground">{count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 text-[13.5px] font-bold">Performance by résumé version</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11.5px]">
              <thead>
                <tr className="text-[9.5px] uppercase tracking-[0.08em] text-muted-foreground">
                  <th className="pb-2 font-semibold">Résumé</th>
                  <th className="pb-2 text-right font-semibold">Apps</th>
                  <th className="pb-2 text-right font-semibold">Interviews</th>
                  <th className="pb-2 text-right font-semibold">Offers</th>
                </tr>
              </thead>
              <tbody>
                {metrics.byResume.map(([name, row]) => (
                  <tr key={name} className="border-t border-border/60">
                    <td className="max-w-[160px] truncate py-2">{name}</td>
                    <td className="py-2 text-right">{row.applications}</td>
                    <td className="py-2 text-right">{row.interviews}</td>
                    <td className="py-2 text-right">{row.offers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-3 text-[13.5px] font-bold">How each metric is calculated</h2>
        <div className="grid gap-3 text-[11.5px] leading-relaxed text-muted-foreground sm:grid-cols-2">
          <p><span className="font-semibold text-foreground">Response rate</span> — applications that reached assessment, interview, offer or rejection, divided by applications you actually submitted (everything except "Saved").</p>
          <p><span className="font-semibold text-foreground">Interview rate</span> — applications currently at interview or offer, divided by submitted applications.</p>
          <p><span className="font-semibold text-foreground">Offer rate</span> — applications marked as offer, divided by submitted applications.</p>
          <p><span className="font-semibold text-foreground">Average time to first response</span> — the mean number of days between your application date and the first status change to a response status, recorded in each application's history.</p>
          <p><span className="font-semibold text-foreground">Weekly and monthly activity</span> — applications you added in the last 7 and 30 days.</p>
          <p><span className="font-semibold text-foreground">Performance by résumé</span> — the résumé recorded on each application, grouped by name.</p>
        </div>
      </section>
    </div>
  );
}