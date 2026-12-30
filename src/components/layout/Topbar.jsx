import { useMemo } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import ThemeToggle from "@/components/theme/ThemeToggle";
import NotificationsBell from "@/components/layout/NotificationsBell";
import { SIDEBAR_LINKS } from "@/lib/constants";

export default function Topbar({ onOpenMenu }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  const title = useMemo(() => {
    const match = [...SIDEBAR_LINKS]
      .sort((a, b) => b.to.length - a.to.length)
      .find((link) => pathname === link.to || pathname.startsWith(`${link.to}/`));
    if (match) return match.label;
    if (pathname.startsWith("/admin")) return "Admin";
    if (pathname.startsWith("/applications/")) return "Application";
    if (pathname.startsWith("/jobs/")) return "Job details";
    return "JobPilot";
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-foreground lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <h1 className="truncate text-[15px] font-bold tracking-tight">{title}</h1>
      </div>

      <div className="flex items-center gap-2">
        <Link
          to="/applications"
          className="hidden rounded-lg border border-border px-3 py-1.5 text-[12px] font-semibold text-muted-foreground transition hover:text-foreground sm:inline-flex"
        >
          Pipeline
        </Link>
        <NotificationsBell />
        <ThemeToggle />
      </div>
    </header>
  );
}