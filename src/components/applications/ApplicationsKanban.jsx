import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { STATUSES, STATUS_META } from "@/lib/constants";
import { formatDate } from "@/lib/format";

export default function ApplicationsKanban({ applications, onStatusChange, onToggleComplete }) {
  const move = (application, direction) => {
    const index = STATUSES.indexOf(application.status);
    const next = STATUSES[index + direction];
    if (next) onStatusChange(application, next);
  };

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {STATUSES.map((status) => {
        const column = applications.filter((application) => application.status === status);
        return (
          <div key={status} className="w-[228px] shrink-0 rounded-2xl border border-border bg-card/60 p-2.5">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-[11.5px] font-bold">{STATUS_META[status].label}</span>
              <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                {column.length}
              </span>
            </div>

            <div className="space-y-2">
              {column.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-2 py-4 text-center text-[10.5px] text-muted-foreground">
                  Nothing here
                </p>
              ) : (
                column.map((application) => (
                  <div key={application.id} className="rounded-xl border border-border bg-card p-2.5">
                    <Link
                      to="/applications/$applicationId"
                      params={{ applicationId: application.id }}
                      className="block"
                    >
                      <span className="block truncate text-[11.5px] font-semibold hover:text-brand-violet">
                        {application.company}
                      </span>
                      <span className="block truncate text-[10.5px] text-muted-foreground">{application.job_title}</span>
                    </Link>
                    <div className="mt-1.5 flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 text-[9.5px] text-muted-foreground">
                        <Checkbox
                          checked={!!application.completed}
                          onCheckedChange={(value) => onToggleComplete(application, value === true)}
                          aria-label="Mark application completed"
                          className="h-3 w-3"
                        />
                        {formatDate(application.application_date)}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => move(application, -1)}
                          disabled={STATUSES.indexOf(application.status) === 0}
                          aria-label="Move to previous stage"
                          className="grid h-5 w-5 place-items-center rounded text-muted-foreground hover:bg-secondary disabled:opacity-30"
                        >
                          <ChevronLeft className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => move(application, 1)}
                          disabled={STATUSES.indexOf(application.status) === STATUSES.length - 1}
                          aria-label="Move to next stage"
                          className="grid h-5 w-5 place-items-center rounded text-muted-foreground hover:bg-secondary disabled:opacity-30"
                        >
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}