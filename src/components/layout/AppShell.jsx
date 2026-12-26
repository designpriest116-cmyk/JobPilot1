import { useEffect, useState } from "react";
import { Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import AutoApplyRunner from "@/components/apply/AutoApplyRunner";
import SidebarContent from "@/components/layout/SidebarContent";
import Topbar from "@/components/layout/Topbar";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/hooks/useProfile";

export default function AppShell() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const { user, isLoadingAuth } = useAuth();
  const { profile, loading } = useProfile();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isOnboarding = pathname === "/onboarding";

  useEffect(() => {
    if (isLoadingAuth || loading || !user) return;
    if (!isOnboarding && (!profile || !profile.onboarding_completed)) {
      navigate({ to: "/onboarding", replace: true });
    }
  }, [isLoadingAuth, loading, user, profile, isOnboarding, navigate]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (isOnboarding) return <Outlet />;

  return (
    <div className="flex min-h-screen bg-background">
      {profile?.onboarding_completed ? <AutoApplyRunner /> : null}
      <aside className="sticky top-0 hidden h-screen w-[250px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <SidebarContent />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[272px] border-sidebar-border bg-sidebar p-0">
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMenu={() => setMobileOpen(true)} />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1240px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}