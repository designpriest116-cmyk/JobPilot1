import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Loader2, LogOut, Moon, ShieldCheck, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";

import PageHeader from "@/components/common/PageHeader";
import { CareerFields, PersonalFields, PreferenceFields } from "@/components/profile/ProfileFields";
import DeleteAccount from "@/components/profile/DeleteAccount";
import HistoryFields from "@/components/profile/HistoryFields";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { cleanHistory } from "@/lib/history";

export const Route = createFileRoute("/_authed/settings")({
  head: () => ({ meta: [{ title: "Settings — JobPilot" }] }),
  component: SettingsPage,
});

const TABS = [
  { value: "profile", label: "Profile" },
  { value: "experience", label: "Work & education" },
  { value: "preferences", label: "Job preferences" },
  { value: "appearance", label: "Appearance" },
  { value: "account", label: "Account" },
];

function SettingsPage() {
  const { user, logout } = useAuth();
  const { profile, preferences, loading, refresh } = useProfile();
  const { resolvedTheme, setTheme } = useTheme();

  const [tab, setTab] = useState("profile");
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (loading) return;
    setForm({
      ...(profile || {}),
      ...(preferences || {}),
      preferred_locations: profile?.preferred_locations || [],
      skills: profile?.skills || [],
      work_history: profile?.work_history || [],
      education: profile?.education || [],
      preferred_companies: preferences?.preferred_companies || [],
      keywords: preferences?.keywords || [],
      excluded_keywords: preferences?.excluded_keywords || [],
      available_start_date: preferences?.available_start_date || "",
    });
  }, [loading, profile, preferences]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const saveProfile = async () => {
    setSaving(true);
    try {
      const payload = {
        full_name: form.full_name,
        email: form.email,
        country: form.country,
        city: form.city,
        phone: form.phone,
        current_title: form.current_title,
        desired_title: form.desired_title,
        years_experience: form.years_experience ?? null,
        career_level: form.career_level || null,
        industry: form.industry || null,
        employment_type: form.employment_type || null,
        work_arrangement: form.work_arrangement || null,
        preferred_locations: form.preferred_locations || [],
        skills: form.skills || [],
        work_history: cleanHistory(form.work_history, "employer"),
        education: cleanHistory(form.education, "institution"),
        onboarding_completed: true,
      };
      if (profile?.id) await base44.entities.UserProfile.update(profile.id, payload);
      else await base44.entities.UserProfile.create(payload);
      toast.success("Profile saved.");
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  const savePreferences = async () => {
    setSaving(true);
    try {
      const payload = {
        min_salary: form.min_salary ?? null,
        salary_currency: form.salary_currency || null,
        preferred_companies: form.preferred_companies || [],
        keywords: form.keywords || [],
        excluded_keywords: form.excluded_keywords || [],
        visa_sponsorship: form.visa_sponsorship || "No preference",
        available_start_date: form.available_start_date || null,
      };
      if (preferences?.id) await base44.entities.CareerPreferences.update(preferences.id, payload);
      else await base44.entities.CareerPreferences.create(payload);
      toast.success("Preferences saved.");
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
        <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Settings" description="Keep your profile current — every AI tool and match score depends on it." />

      <div className="grid gap-4 lg:grid-cols-[200px_1fr]">
        <nav className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1 lg:h-fit lg:flex-col">
          {TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value)}
              className={`shrink-0 rounded-lg px-3 py-2 text-left text-[12px] font-semibold transition ${
                tab === item.value ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="space-y-4">
          {tab === "profile" ? (
            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-4 text-[14px] font-bold">Personal and career details</h2>
              <PersonalFields values={form} onChange={update} />
              <div className="my-5 border-t border-border/70" />
              <CareerFields values={form} onChange={update} />
              <Button onClick={saveProfile} disabled={saving} className="mt-5 gap-1.5 bg-primary text-primary-foreground">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                Save profile
              </Button>
            </section>
          ) : null}

          {tab === "experience" ? (
            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-[14px] font-bold">Work history and education</h2>
              <p className="mb-4 mt-1 text-[11.5px] text-muted-foreground">
                The AI uses these with your résumé, as facts. Write them as you would on your CV.
              </p>
              <HistoryFields values={form} onChange={update} />
              <Button onClick={saveProfile} disabled={saving} className="mt-5 gap-1.5 bg-primary text-primary-foreground">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                Save work and education
              </Button>
            </section>
          ) : null}

          {tab === "preferences" ? (
            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-4 text-[14px] font-bold">Job search preferences</h2>
              <PreferenceFields values={form} onChange={update} />
              <Button onClick={savePreferences} disabled={saving} className="mt-5 gap-1.5 bg-primary text-primary-foreground">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                Save preferences
              </Button>
            </section>
          ) : null}

          {tab === "appearance" ? (
            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-1 text-[14px] font-bold">Theme</h2>
              <p className="mb-4 text-[11.5px] text-muted-foreground">
                JobPilot remembers your choice on this device.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { value: "light", label: "Light", icon: Sun, note: "Clean and bright for daytime work" },
                  { value: "dark", label: "Dark", icon: Moon, note: "Near-black surfaces, violet accents" },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setTheme(option.value)}
                    className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                      resolvedTheme === option.value
                        ? "border-brand-violet/50 bg-brand-violet/[0.06]"
                        : "border-border hover:bg-secondary/50"
                    }`}
                  >
                    <option.icon className="mt-0.5 h-4 w-4 text-brand-violet" />
                    <span>
                      <span className="block text-[12.5px] font-semibold">{option.label}</span>
                      <span className="block text-[10.5px] text-muted-foreground">{option.note}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {tab === "account" ? (
            <>
              <section className="rounded-2xl border border-border bg-card p-5">
                <h2 className="mb-3 text-[14px] font-bold">Account</h2>
                <div className="space-y-2 text-[12px]">
                  <div className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2">
                    <span className="text-muted-foreground">Email</span>
                    <span className="font-semibold">{user?.email}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2">
                    <span className="text-muted-foreground">Role</span>
                    <span className="font-semibold capitalize">{user?.role || "user"}</span>
                  </div>
                </div>
                <Button variant="outline" onClick={() => logout()} className="mt-4 gap-1.5">
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </Button>
              </section>

              <section className="rounded-2xl border border-border bg-card p-5">
                <h2 className="mb-2 flex items-center gap-1.5 text-[14px] font-bold">
                  <ShieldCheck className="h-4 w-4 text-brand-violet" /> Your privacy
                </h2>
                <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                  Other JobPilot users cannot see your profile, résumés, applications, emails or documents. The admin
                  page shows account details and totals, not their contents. Files are stored privately and opened
                  through short-lived signed links.
                </p>
                <p className="mt-2 text-[11.5px]">
                  <Link to="/privacy" className="font-semibold text-brand-violet">Privacy policy</Link>
                  {" · "}
                  <Link to="/terms" className="font-semibold text-brand-violet">Terms of use</Link>
                </p>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  For account or billing help, contact JobPilot support through the platform where you signed up.
                </p>
              </section>

              <DeleteAccount />
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}