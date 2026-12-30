import { base44 } from "@/api/base44Client";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Award, Bookmark, Briefcase, CalendarDays, Clock, Loader2, Plus, Video } from "lucide-react";
import { toast } from "sonner";

import { dailyJobDigest, runMyReminderDigest, syncCalendarReminders } from "@/lib/server-fns";
import PageHeader from "@/components/common/PageHeader";
import StatGrid from "@/components/dashboard/StatGrid";
import PipelineWidget from "@/components/dashboard/PipelineWidget";
import RecentApplications from "@/components/dashboard/RecentApplications";
import WeeklyActivity from "@/components/dashboard/WeeklyActivity";
import UpcomingFollowUps from "@/components/dashboard/UpcomingFollowUps";
import RecommendedJobs from "@/components/dashboard/RecommendedJobs";
import QuickActions from "@/components/dashboard/QuickActions";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { items } from "@/lib/db";
import { upcomingActions } from "@/lib/upcoming";
import { greeting } from "@/lib/format";

export const Route = createFileRoute("/_authed/dashboard")({
  head: () => ({ meta: [{ title: "Overview — JobPilot" }] }),
  component: DashboardPage,
});

// Guards against a double-mounted page firing the digest twice at once.
let digestStarted = false;

const startOfWeek = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return new Date(date.getTime() - 6 * 24 * 60 * 60 * 1000);
};

function DashboardPage() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const [data, setData] = useState({ applications: [], reminders: [], jobs: [], savedJobs: [], checklist: [] });
  const [loading, setLoading] = useState(true);
  const runDigest = useServerFn(dailyJobDigest);
  const runReminderDigest = useServerFn(runMyReminderDigest);
  const runCalendarSync = useServerFn(syncCalendarReminders);

  // At most once a day: copy in new matching roles and send the digest email. The shared
  // job catalogue refreshes on a schedule; matching it to this user happens here.
  useEffect(() => {
    if (digestStarted) return;
    digestStarted = true;
    runDigest()
      .then(async (result) => {
        if (!result?.jobs) return;
        const fresh = items(await base44.entities.Job.list({ limit: 60, sort: "-created_date" }));
        setData((current) => ({ ...current, jobs: fresh }));
        toast.success(`${result.jobs} new role${result.jobs === 1 ? "" : "s"} matched your search.`);
      })
      .catch(() => {});

    // The same opening also sends today's deadline and follow-up digest, once a day.
    runReminderDigest()
      .then((result) => {
        if (!result?.sent) return;
        toast.success(`Today: ${result.total} ${result.total === 1 ? "task" : "tasks"} to handle.`, {
          description: "Your digest is saved in notifications and sent to your email.",
        });
      })
      .catch(() => {});

    // And puts every deadline, interview and follow-up on the user's own calendar.
    runCalendarSync().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      base44.entities.Application.list({ limit: 200, sort: "-created_date" }),
      base44.entities.Reminder.filter({ completed: false }, { limit: 50 }),
      base44.entities.Job.list({ limit: 60, sort: "-created_date" }),
      base44.entities.SavedJob.list({ limit: 200 }),
      base44.entities.ChecklistItem.filter({ done: false }, { limit: 200 }).catch(() => []),
    ])
      .then(([applications, reminders, jobs, savedJobs, checklist]) => {
        if (!active) return;
        setData({
          applications: items(applications),
          reminders: items(reminders).sort((a, b) => new Date(a.due_date) - new Date(b.due_date)),
          jobs: items(jobs),
          savedJobs: items(savedJobs),
          checklist: items(checklist),
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const weekStart = startOfWeek();
    const applications = data.applications;
    const thisWeek = applications.filter((item) => new Date(item.created_date) >= weekStart).length;
    return {
      total: applications.length,
      thisWeek,
      interviews: applications.filter((item) => item.status === "interview").length,
      pending: applications.filter((item) => ["applied", "assessment"].includes(item.status)).length,
      offers: applications.filter((item) => item.status === "offer").length,
      saved: data.savedJobs.length,
    };
  }, [data]);

  const pipelineCounts = useMemo(
    () =>
      data.applications.reduce((acc, application) => {
        acc[application.status] = (acc[application.status] || 0) + 1;
        return acc;
      }, {}),
    [data.applications],
  );

  const recommended = useMemo(() => {
    const keywords = [
      ...(profile?.skills || []),
      profile?.desired_title || "",
      ...(profile?.preferred_locations || []),
    ]
      .join(" ")
      .toLowerCase()
      .split(/[\s,]+/)
      .filter((word) => word.length > 2);

    const scored = data.jobs.map((job) => {
      const haystack = `${job.title} ${job.company} ${job.description || ""} ${job.industry || ""}`.toLowerCase();
      const score = keywords.reduce((sum, word) => (haystack.includes(word) ? sum + 1 : sum), 0);
      return { job, score };
    });

    const matches = scored.filter((item) => item.score > 0).sort((a, b) => b.score - a.score);
    return (matches.length ? matches : scored).slice(0, 3).map((item) => item.job);
  }, [data.jobs, profile]);

  const firstName = (profile?.full_name || user?.full_name || "there").split(" ")[0];

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        description="Your career search, organized and moving forward."
        actions={
          <>
            <Link
              to="/applications?add=1"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-[12px] font-semibold transition hover:bg-secondary"
            >
              <Plus className="h-3.5 w-3.5" /> Add application
            </Link>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-[12px] font-semibold text-primary-foreground shadow-glow transition hover:brightness-110"
            >
              Find jobs
            </Link>
          </>
        }
      />

      {loading ? (
        <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
          <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
        </div>
      ) : (
        <>
          <StatGrid
            stats={[
              { label: "Total applications", value: stats.total },
              { label: "This week", value: stats.thisWeek },
              { label: "Interviews", value: stats.interviews },
              { label: "Awaiting response", value: stats.pending },
              { label: "Offers", value: stats.offers },
              { label: "Saved jobs", value: stats.saved },
            ]}
          />

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="min-w-0 space-y-4 lg:col-span-2">
              <PipelineWidget counts={pipelineCounts} total={stats.total} />
              <RecentApplications applications={data.applications.slice(0, 5)} />
              <WeeklyActivity applications={data.applications} />
            </div>

            <div className="min-w-0 space-y-4">
              <UpcomingFollowUps actions={upcomingActions(data).slice(0, 5)} />
              <RecommendedJobs jobs={recommended} />
              <QuickActions />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { icon: Briefcase, label: "Pipeline", value: `${stats.total} tracked`, to: "/applications" },
              { icon: Video, label: "Interviews", value: `${stats.interviews} scheduled`, to: "/applications" },
              { icon: Bookmark, label: "Saved jobs", value: `${stats.saved} saved`, to: "/jobs" },
              { icon: Clock, label: "Follow-ups", value: `${data.reminders.length} open`, to: "/reminders" },
              { icon: Award, label: "Offers", value: `${stats.offers} received`, to: "/insights" },
              { icon: CalendarDays, label: "Insights", value: "See what works", to: "/insights" },
            ].map(({ icon: Icon, label, value, to }) => (
              <Link
                key={label}
                to={to}
                className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 transition hover:border-brand-violet/40"
              >
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-violet/10 text-brand-violet">
                  <Icon className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[11px] text-muted-foreground">{label}</span>
                  <span className="block text-[12.5px] font-semibold">{value}</span>
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}