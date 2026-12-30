import { Link } from "@tanstack/react-router";
import { ExternalLink, Trash2 } from "lucide-react";
import StatusBadge from "@/components/common/StatusBadge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { isSubmitted, STATUSES, STATUS_META } from "@/lib/constants";
import { formatDate } from "@/lib/format";

export default function ApplicationsTable({ applications, onStatusChange, onDelete, onToggleComplete }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full min-w-[940px] text-left">
        <thead>
          <tr className="border-b border-border text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
            <th className="px-3 py-2.5 font-semibold">Done</th>
            <th className="px-4 py-2.5 font-semibold">Company / role</th>
            <th className="px-3 py-2.5 font-semibold">Status</th>
            <th className="px-3 py-2.5 font-semibold">Applied</th>
            <th className="px-3 py-2.5 font-semibold">Deadline</th>
            <th className="px-3 py-2.5 font-semibold">Follow-up</th>
            <th className="px-3 py-2.5 font-semibold">Location</th>
            <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody>
          {applications.map((application) => (
            <tr
              key={application.id}
              className={`border-b border-border/50 last:border-0 hover:bg-secondary/30 ${application.completed ? "opacity-60" : ""}`}
            >
              <td className="px-3 py-3">
                <Checkbox
                  checked={!!application.completed}
                  onCheckedChange={(value) => onToggleComplete(application, value === true)}
                  aria-label="Mark application completed"
                />
              </td>
              <td className="px-4 py-3">
                <Link to="/applications/$applicationId" params={{ applicationId: application.id }} className="block">
                  <span className="block text-[12.5px] font-semibold hover:text-brand-violet">{application.company}</span>
                  <span className="block text-[11px] text-muted-foreground">{application.job_title}</span>
                </Link>
              </td>
              <td className="px-3 py-3">
                <div className="flex items-center gap-2">
                  <Select value={application.status} onValueChange={(value) => onStatusChange(application, value)}>
                    <SelectTrigger className="h-7 w-[128px] border-none bg-transparent p-0 text-[11px] shadow-none focus:ring-0">
                      <SelectValue>
                        <StatusBadge status={application.status} />
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((status) => (
                        <SelectItem key={status} value={status}>{STATUS_META[status].label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </td>
              <td className="px-3 py-3 text-[11.5px] text-muted-foreground">
                {isSubmitted(application.status) ? formatDate(application.application_date) : "—"}
              </td>
              <td className="px-3 py-3 text-[11.5px] text-muted-foreground">{formatDate(application.application_deadline)}</td>
              <td className="px-3 py-3 text-[11.5px] text-muted-foreground">
                {application.next_follow_up_date ? formatDate(application.next_follow_up_date) : "—"}
              </td>
              <td className="px-3 py-3 text-[11.5px] text-muted-foreground">{application.location || "—"}</td>
              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-1">
                  {application.job_url ? (
                    <a
                      href={application.job_url}
                      target="_blank"
                      rel="noreferrer noopener"
                      aria-label="Open job listing"
                      className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onDelete(application)}
                    aria-label="Delete application"
                    className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}