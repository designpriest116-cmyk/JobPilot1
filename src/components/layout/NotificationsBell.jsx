import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, Check } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { items } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

export default function NotificationsBell() {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);

  const load = async () => {
    try {
      const result = await base44.entities.Notification.filter({ read: false }, { limit: 12, sort: "-created_date" });
      setNotifications(items(result));
    } catch {
      setNotifications([]);
    }
  };

  useEffect(() => {
    load();
    const unsubscribe = base44.entities.Notification.subscribe(() => load());
    return unsubscribe;
  }, []);

  const markAllRead = async () => {
    await Promise.all(
      notifications.map((notification) => base44.entities.Notification.update(notification.id, { read: true })),
    );
    setNotifications([]);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Notifications"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition hover:text-foreground"
        >
          <Bell className="h-4 w-4" />
          {notifications.length ? (
            <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand-violet px-1 text-[9px] font-bold text-white">
              {notifications.length}
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[320px] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-[13px] font-bold">Notifications</p>
          {notifications.length ? (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-violet"
            >
              <Check className="h-3 w-3" /> Mark all read
            </button>
          ) : null}
        </div>

        <div className="max-h-[320px] overflow-y-auto">
          {notifications.length === 0 ? (
            <p className="px-4 py-8 text-center text-[12px] text-muted-foreground">
              You are all caught up. Reminders and updates will appear here.
            </p>
          ) : (
            notifications.map((notification) => (
              <Link
                key={notification.id}
                to={notification.link || "/reminders"}
                onClick={() => setOpen(false)}
                className="block border-b border-border/60 px-4 py-3 transition hover:bg-secondary/60"
              >
                <p className="text-[12.5px] font-semibold">{notification.title}</p>
                {notification.message ? (
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] text-muted-foreground">{notification.message}</p>
                ) : null}
                <p className="mt-1 text-[10px] text-muted-foreground/80">{formatDateTime(notification.created_date)}</p>
              </Link>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}