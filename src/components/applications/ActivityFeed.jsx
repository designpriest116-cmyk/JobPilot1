import { FileText, Mail, MessageSquare, MoveRight, Bell, Sparkles } from "lucide-react";
import { formatDateTime } from "@/lib/format";

const ICONS = {
  created: Sparkles,
  status_change: MoveRight,
  note: MessageSquare,
  document: FileText,
  reminder: Bell,
  email: Mail,
};

export default function ActivityFeed({ activities }) {
  if (!activities.length) {
    return (
      <p className="rounded-lg border border-dashed border-border px-3 py-5 text-center text-[11.5px] text-muted-foreground">
        Activity will appear here as you work on this application.
      </p>
    );
  }

  return (
    <ol className="relative space-y-3 border-l border-border pl-4">
      {activities.map((activity) => {
        const Icon = ICONS[activity.type] || MessageSquare;
        return (
          <li key={activity.id} className="relative">
            <span className="absolute -left-[23px] grid h-4 w-4 place-items-center rounded-full border border-border bg-card text-brand-violet">
              <Icon className="h-2.5 w-2.5" />
            </span>
            <p className="text-[12px] leading-relaxed text-foreground/90">{activity.description}</p>
            <p className="text-[10px] text-muted-foreground">{formatDateTime(activity.created_date)}</p>
          </li>
        );
      })}
    </ol>
  );
}