import { Link } from "@tanstack/react-router";
import { CalendarClock } from "lucide-react";
import { relativeDay } from "@/lib/format";

export default function UpcomingFollowUps({ actions }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[14px] font-bold">Next actions</h2>
        <Link to="/reminders" className="text-[11.5px] font-semibold text-brand-violet">
          All reminders
        </Link>
      </div>

      {actions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
          <CalendarClock className="mx-auto mb-2 h-4 w-4 text-muted-foreground" />
          <p className="text-[12px] text-muted-foreground">
            Nothing with a date yet.{" "}
            <Link to="/reminders?add=1" className="font-semibold text-brand-violet">
              Schedule a follow-up
            </Link>
            .
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {actions.map((action) => (
            <li key={action.id}>
              <Link
                to={action.applicationId ? "/applications/$applicationId" : "/reminders"}
                params={action.applicationId ? { applicationId: action.applicationId } : undefined}
                className="flex items-start gap-3 rounded-xl border border-border/70 px-3 py-2.5 transition hover:border-brand-violet/40"
              >
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-violet" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold">{action.title}</span>
                  <span className="block text-[10.5px] text-muted-foreground">
                    {action.kind}
                    {action.about ? ` · ${action.about}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-[10.5px] font-semibold text-brand-violet">
                  {relativeDay(action.due)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}