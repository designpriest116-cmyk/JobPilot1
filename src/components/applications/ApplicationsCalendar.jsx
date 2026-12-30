import { useMemo, useState } from "react";
import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { Link } from "@tanstack/react-router";
import { isSubmitted } from "@/lib/constants";
import { toDateInput } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function ApplicationsCalendar({ applications }) {
  const [month, setMonth] = useState(() => new Date());

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [month]);

  const eventsFor = (day) => {
    const key = format(day, "yyyy-MM-dd");
    const events = [];
    applications.forEach((application) => {
      const deadline = isSubmitted(application.status) ? "" : toDateInput(application.application_deadline);
      if (deadline === key) {
        events.push({ id: `${application.id}-deadline`, label: `Deadline · ${application.company}`, application });
      }
      if (isSubmitted(application.status) && application.application_date && format(new Date(application.application_date), "yyyy-MM-dd") === key) {
        events.push({ id: `${application.id}-applied`, label: `Applied · ${application.company}`, application });
      }
      if (application.interview_date && format(new Date(application.interview_date), "yyyy-MM-dd") === key) {
        events.push({ id: `${application.id}-interview`, label: `Interview · ${application.company}`, application });
      }
      if (
        application.next_follow_up_date &&
        format(new Date(application.next_follow_up_date), "yyyy-MM-dd") === key
      ) {
        events.push({ id: `${application.id}-followup`, label: `Follow-up · ${application.company}`, application });
      }
    });
    return events;
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[14px] font-bold">{format(month, "MMMM yyyy")}</h2>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            className="rounded-md border border-border px-2 py-1 text-[11px] font-semibold hover:bg-secondary"
          >
            Prev
          </button>
          <button
            type="button"
            onClick={() => setMonth(new Date())}
            className="rounded-md border border-border px-2 py-1 text-[11px] font-semibold hover:bg-secondary"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
            className="rounded-md border border-border px-2 py-1 text-[11px] font-semibold hover:bg-secondary"
          >
            Next
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-[9.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
          <div key={day} className="px-1 pb-1">{day}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const events = eventsFor(day);
          return (
            <div
              key={day.toISOString()}
              className={cn(
                "min-h-[86px] rounded-lg border p-1.5",
                isSameMonth(day, month) ? "border-border/70 bg-background" : "border-transparent bg-secondary/30 opacity-60",
              )}
            >
              <p className="text-[10px] font-semibold text-muted-foreground">{format(day, "d")}</p>
              <div className="mt-1 space-y-0.5">
                {events.slice(0, 2).map((event) => (
                  <Link
                    key={event.id}
                    to="/applications/$applicationId"
                    params={{ applicationId: event.application.id }}
                    className="block truncate rounded bg-brand-violet/12 px-1 py-0.5 text-[9px] font-medium text-brand-violet"
                  >
                    {event.label}
                  </Link>
                ))}
                {events.length > 2 ? (
                  <p className="px-1 text-[9px] text-muted-foreground">+{events.length - 2} more</p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}