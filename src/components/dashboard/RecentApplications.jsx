import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import StatusBadge from "@/components/common/StatusBadge";
import { formatDate } from "@/lib/format";

export default function RecentApplications({ applications }) {
  return (
    <section className="rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between px-5 py-4">
        <h2 className="text-[14px] font-bold">Recent applications</h2>
        <Link to="/applications" className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-violet">
          View all <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {applications.length === 0 ? (
        <p className="px-5 pb-6 text-[12.5px] text-muted-foreground">
          Nothing tracked yet.{" "}
          <Link to="/applications" className="font-semibold text-brand-violet">
            Add your first application
          </Link>
          .
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left">
            <thead>
              <tr className="border-y border-border/70 text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                <th className="px-5 py-2 font-semibold">Company / role</th>
                <th className="px-3 py-2 font-semibold">Applied</th>
                <th className="px-3 py-2 font-semibold">Status</th>
                <th className="px-5 py-2 font-semibold">Next action</th>
              </tr>
            </thead>
            <tbody>
              {applications.map((application) => (
                <tr key={application.id} className="border-b border-border/50 last:border-0">
                  <td className="px-5 py-3">
                    <Link to="/applications/$applicationId" params={{ applicationId: application.id }} className="block">
                      <span className="block text-[12.5px] font-semibold hover:text-brand-violet">{application.company}</span>
                      <span className="block text-[11px] text-muted-foreground">{application.job_title}</span>
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-[11.5px] text-muted-foreground">{formatDate(application.application_date)}</td>
                  <td className="px-3 py-3">
                    <StatusBadge status={application.status} />
                  </td>
                  <td className="px-5 py-3 text-[11.5px] text-muted-foreground">
                    {application.next_follow_up_date
                      ? `Follow up ${formatDate(application.next_follow_up_date)}`
                      : "No follow-up set"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}