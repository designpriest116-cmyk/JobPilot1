import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CalendarCheck, CalendarPlus, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { getCalendarStatus, syncCalendarReminders } from "@/lib/server-fns";

export const CALENDAR_CONNECTOR_ID = "6b196e6d88732950e110e1de";

export default function CalendarSyncCard() {
  const checkStatus = useServerFn(getCalendarStatus);
  const runSync = useServerFn(syncCalendarReminders);
  const [status, setStatus] = useState({ connected: false, calendar: "" });
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const refresh = async () => {
    try {
      const result = await checkStatus();
      setStatus(result);
      return result;
    } catch (error) {
      toast.error(error?.message || "Google Calendar could not be reached.");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const sync = async ({ quiet = false } = {}) => {
    setSyncing(true);
    try {
      const result = await runSync();
      if (!result?.connected) {
        setStatus({ connected: false, calendar: "" });
        return result;
      }
      const count = (result.created || 0) + (result.updated || 0);
      if (!quiet) {
        toast.success(
          count
            ? `${count} calendar event${count === 1 ? "" : "s"} up to date.`
            : "Your calendar already has every deadline and follow-up.",
        );
      }
      return result;
    } catch (error) {
      if (!quiet) toast.error(error?.message || "The calendar sync failed.");
      return null;
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    refresh().then((result) => {
      if (result?.connected) sync({ quiet: true });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connect = async () => {
    const url = await base44.connectors.connectAppUser(CALENDAR_CONNECTOR_ID);
    const popup = window.open(url, "_blank");
    const timer = setInterval(async () => {
      if (!popup || popup.closed) {
        clearInterval(timer);
        const result = await refresh();
        if (result?.connected) await sync();
      }
    }, 500);
  };

  const disconnect = async () => {
    await base44.connectors.disconnectAppUser(CALENDAR_CONNECTOR_ID);
    setStatus({ connected: false, calendar: "" });
    toast.success("Google Calendar disconnected.");
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-violet/10 text-brand-violet">
        <CalendarCheck className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-semibold">Calendar reminders</p>
        <p className="text-[11px] text-muted-foreground">
          {loading
            ? "Checking your calendar…"
            : status.connected
              ? `Deadlines, interviews and follow-ups are added to ${status.calendar || "your calendar"} automatically.`
              : "Connect your Google Calendar and JobPilot adds an event for every deadline, interview and follow-up."}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {status.connected ? (
          <>
            <Button size="sm" variant="outline" onClick={() => sync()} disabled={syncing} className="gap-1.5">
              {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Sync now
            </Button>
            <Button size="sm" variant="ghost" onClick={disconnect} className="text-muted-foreground">
              Disconnect
            </Button>
          </>
        ) : (
          <Button size="sm" onClick={connect} disabled={loading} className="gap-1.5 bg-primary text-primary-foreground">
            <CalendarPlus className="h-3.5 w-3.5" /> Connect calendar
          </Button>
        )}
      </div>
    </div>
  );
}