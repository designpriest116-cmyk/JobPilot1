import { Link } from "@tanstack/react-router";
import { CalendarClock } from "lucide-react";
import { relativeDay } from "@/lib/format";
import { REMINDER_TYPES } from "@/lib/constants";

export default function UpcomingFollowUps({ reminders }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[14px] font-bold">Upcoming follow-ups</h2>
        <Link to="/reminders" className="text-[11.5px] font-semibold text-brand-violet">
          All reminders
        </Link>
      </div>

      {reminders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
          <CalendarClock className="mx-auto mb-2 h-4 w-4 text-muted-foreground" />
          <p className="text-[12px] text-muted-foreground">
            No follow-ups scheduled.{" "}
            <Link to="/reminders?add=1" className="font-semibold text-brand-violet">
              Schedule one
            </Link>
            .
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {reminders.map((reminder) => (
            <li key={reminder.id} className="flex items-start gap-3 rounded-xl border border-border/70 px-3 py-2.5">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-violet" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-semibold">{reminder.title}</span>
                <span className="block text-[10.5px] text-muted-foreground">
                  {REMINDER_TYPES.find((type) => type.value === reminder.type)?.label || "Reminder"}
                  {reminder.application_label ? ` · ${reminder.application_label}` : ""}
                </span>
              </span>
              <span className="shrink-0 text-[10.5px] font-semibold text-brand-violet">
                {relativeDay(reminder.due_date)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}