import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { LogOut, Sparkles } from "lucide-react";

import Logo from "@/components/brand/Logo";
import NavIcon from "@/components/layout/NavIcon";
import SidebarSummary from "@/components/layout/SidebarSummary";
import { useAuth } from "@/lib/AuthContext";
import { SIDEBAR_LINKS } from "@/lib/constants";
import { initials } from "@/lib/format";
import { items } from "@/lib/db";
import { cn } from "@/lib/utils";

export default function SidebarContent({ onNavigate }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { user, logout } = useAuth();
  const [plan, setPlan] = useState("free");

  useEffect(() => {
    let active = true;
    base44.entities.Subscription.list({ limit: 1 })
      .then((result) => {
        if (!active) return;
        const record = items(result)[0];
        if (record?.plan === "pro" && record?.status === "active") setPlan("pro");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const isActive = (to) => pathname === to || pathname.startsWith(`${to}/`);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[68px] items-center px-5">
        <Link to="/dashboard" onClick={onNavigate} aria-label="JobPilot dashboard">
          <Logo subtitle />
        </Link>
      </div>

      <nav className="no-scrollbar flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        {SIDEBAR_LINKS.map((link) => (
          <Link
            key={link.to}
            to={link.to}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium transition",
              isActive(link.to)
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
            )}
          >
            <NavIcon name={link.icon} />
            {link.label}
          </Link>
        ))}

        <SidebarSummary onNavigate={onNavigate} />

        {user?.role === "admin" ? (
          <Link
            to="/admin"
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium transition",
              isActive("/admin")
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
            )}
          >
            <NavIcon name="admin" />
            Admin
          </Link>
        ) : null}
      </nav>

      <div className="space-y-3 border-t border-sidebar-border p-3">
        <Link
          to="/subscription"
          onClick={onNavigate}
          className="block rounded-xl border border-brand-violet/30 bg-gradient-to-br from-brand-violet/12 to-transparent p-3"
        >
          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-brand-violet">
            <Sparkles className="h-3 w-3" />
            {plan === "pro" ? "Pro plan" : "Free plan"}
          </span>
          <span className="mt-1 block text-[11.5px] leading-snug text-muted-foreground">
            {plan === "pro" ? "150 AI generations a month" : "5 AI generations a month. Upgrade for more."}
          </span>
        </Link>

        <div className="flex items-center gap-2.5 rounded-lg px-1 py-1">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-violet/15 text-[11px] font-bold text-brand-violet">
            {initials(user?.full_name || user?.email || "JP")}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12.5px] font-semibold">{user?.full_name || "Job seeker"}</span>
            <span className="block truncate text-[10.5px] text-muted-foreground">{user?.email}</span>
          </span>
          <button
            type="button"
            onClick={() => logout()}
            aria-label="Sign out"
            className="rounded-md p-1.5 text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}