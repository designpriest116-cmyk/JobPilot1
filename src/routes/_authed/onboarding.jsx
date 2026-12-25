import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, Check, FileText, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

import Logo from "@/components/brand/Logo";
import ThemeToggle from "@/components/theme/ThemeToggle";
import { CareerFields, PersonalFields, PreferenceFields } from "@/components/profile/ProfileFields";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { extractResumeText } from "@/lib/server-fns";
import { items } from "@/lib/db";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/onboarding")({
  head: () => ({ meta: [{ title: "Set up your JobPilot workspace" }] }),
  component: OnboardingPage,
});

const STEPS = ["Personal", "Career", "Preferences", "Résumé", "Ready"];

const EMPTY_FORM = {
  full_name: "",
  email: "",
  country: "",
  city: "",
  phone: "",
  current_title: "",
  desired_title: "",
  years_experience: null,
  career_level: "",
  industry: "",
  employment_type: "",
  work_arrangement: "",
  preferred_locations: [],
  skills: [],
  min_salary: null,
  salary_currency: "",
  preferred_companies: [],
  keywords: [],
  excluded_keywords: [],
  visa_sponsorship: "",
  available_start_date: "",
};

function OnboardingPage() {
  const { user } = useAuth();
  const { profile, preferences, loading } = useProfile();
  const runExtract = useServerFn(extractResumeText);

  const [step, setStep] = useState(0);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [resumeDraft, setResumeDraft] = useState({ name: "", file_uri: "", file_name: "", file_type: "", size_kb: 0 });
  const [resumeText, setResumeText] = useState("");

  useEffect(() => {
    if (loading) return;
    setForm((current) => ({
      ...current,
      ...(profile || {}),
      ...(preferences || {}),
      full_name: profile?.full_name || current.full_name || user?.full_name || "",
      email: profile?.email || current.email || user?.email || "",
      preferred_locations: profile?.preferred_locations || [],
      skills: profile?.skills || [],
      preferred_companies: preferences?.preferred_companies || [],
      keywords: preferences?.keywords || [],
      excluded_keywords: preferences?.excluded_keywords || [],
      available_start_date: preferences?.available_start_date || "",
    }));
  }, [loading, profile, preferences, user]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      setResumeDraft({
        name: file.name.replace(/\.[^.]+$/, ""),
        file_uri,
        file_name: file.name,
        file_type: file.type || file.name.split(".").pop(),
        size_kb: Math.round(file.size / 1024),
      });
      const result = await runExtract({ data: { file_url: file_uri } });
      setResumeText(result.text || "");
      if (result.error) toast.message(result.error);
    } catch {
      setError("We could not upload that file. Try a PDF or DOCX under 10MB.");
    } finally {
      setUploading(false);
    }
  };

  const next = () => {
    setError("");
    if (step === 0 && !form.full_name.trim()) {
      setError("Add your full name so JobPilot can personalise your workspace.");
      return;
    }
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  };

  const finish = async () => {
    setSaving(true);
    setError("");
    try {
      const profilePayload = {
        full_name: form.full_name,
        email: form.email || user?.email,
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
        onboarding_completed: true,
      };

      if (profile?.id) await base44.entities.UserProfile.update(profile.id, profilePayload);
      else await base44.entities.UserProfile.create(profilePayload);

      const prefPayload = {
        min_salary: form.min_salary ?? null,
        salary_currency: form.salary_currency || null,
        preferred_companies: form.preferred_companies || [],
        keywords: form.keywords || [],
        excluded_keywords: form.excluded_keywords || [],
        visa_sponsorship: form.visa_sponsorship || "No preference",
        available_start_date: form.available_start_date || null,
      };

      if (preferences?.id) await base44.entities.CareerPreferences.update(preferences.id, prefPayload);
      else await base44.entities.CareerPreferences.create(prefPayload);

      if (resumeDraft.file_uri) {
        await base44.entities.Resume.create({
          name: resumeDraft.name || "My résumé",
          category: "General",
          file_uri: resumeDraft.file_uri,
          file_name: resumeDraft.file_name,
          file_type: resumeDraft.file_type,
          size_kb: resumeDraft.size_kb,
          text_content: resumeText,
          is_default: true,
        });
      }

      const subscriptions = items(await base44.entities.Subscription.list({ limit: 1 }));
      if (!subscriptions.length) {
        await base44.entities.Subscription.create({
          plan: "free",
          status: "active",
          started_at: new Date().toISOString(),
        });
      }

      toast.success("Your JobPilot workspace is ready.");
      // Full reload so the shell re-reads the freshly completed profile.
      window.location.assign("/dashboard");
    } catch {
      setError("Something went wrong while saving your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-aurora">
      <div className="mx-auto flex min-h-screen w-[min(880px,calc(100%-32px))] flex-col py-8">
        <div className="flex items-center justify-between">
          <Logo subtitle />
          <ThemeToggle />
        </div>

        <div className="mt-8 flex items-center gap-2">
          {STEPS.map((label, index) => (
            <div key={label} className="flex flex-1 items-center gap-2">
              <div
                className={cn(
                  "grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[10px] font-bold",
                  index < step
                    ? "border-brand-violet bg-brand-violet text-white"
                    : index === step
                      ? "border-brand-violet text-brand-violet"
                      : "border-border text-muted-foreground",
                )}
              >
                {index < step ? <Check className="h-3 w-3" /> : index + 1}
              </div>
              <span
                className={cn(
                  "hidden text-[11px] font-semibold sm:block",
                  index === step ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {label}
              </span>
              {index < STEPS.length - 1 ? <span className="h-px flex-1 bg-border" /> : null}
            </div>
          ))}
        </div>

        <div className="mt-6 flex-1 rounded-2xl border border-border bg-card p-6 shadow-soft sm:p-8">
          {step === 0 ? (
            <>
              <h1 className="text-[20px] font-extrabold tracking-tight">Tell us who you are</h1>
              <p className="mb-6 mt-1 text-[12.5px] text-muted-foreground">
                This is the information employers will see on your documents.
              </p>
              <PersonalFields values={form} onChange={update} />
            </>
          ) : null}

          {step === 1 ? (
            <>
              <h1 className="text-[20px] font-extrabold tracking-tight">Your career so far</h1>
              <p className="mb-6 mt-1 text-[12.5px] text-muted-foreground">
                Used to match jobs and ground every AI suggestion in your real experience.
              </p>
              <CareerFields values={form} onChange={update} />
            </>
          ) : null}

          {step === 2 ? (
            <>
              <h1 className="text-[20px] font-extrabold tracking-tight">What are you looking for?</h1>
              <p className="mb-6 mt-1 text-[12.5px] text-muted-foreground">
                JobPilot uses these to filter roles and flag eligibility concerns.
              </p>
              <PreferenceFields values={form} onChange={update} />
            </>
          ) : null}

          {step === 3 ? (
            <>
              <h1 className="text-[20px] font-extrabold tracking-tight">Add your résumé</h1>
              <p className="mb-5 mt-1 text-[12.5px] text-muted-foreground">
                Upload a PDF or DOCX. Your file is stored privately and never shared through a public link.
              </p>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary/40 px-4 py-8 text-center transition hover:border-brand-violet/50">
                <input type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={handleFile} />
                {uploading ? (
                  <Loader2 className="mb-2 h-5 w-5 animate-spin text-brand-violet" />
                ) : (
                  <Upload className="mb-2 h-5 w-5 text-brand-violet" />
                )}
                <span className="text-[12.5px] font-semibold">
                  {resumeDraft.file_name || "Choose a résumé file"}
                </span>
                <span className="mt-1 text-[11px] text-muted-foreground">
                  PDF or DOCX · we extract the text so you can review it
                </span>
              </label>

              <div className="mt-5">
                <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold">
                  <FileText className="h-3.5 w-3.5 text-brand-violet" /> Résumé text (editable)
                </div>
                <Textarea
                  rows={8}
                  value={resumeText}
                  onChange={(event) => setResumeText(event.target.value)}
                  placeholder="Paste your résumé text here if extraction is not available. This is what the AI tools will read."
                />
                <p className="mt-1.5 text-[10.5px] text-muted-foreground">
                  You can skip this step and add résumés later from the Résumé Manager.
                </p>
              </div>
            </>
          ) : null}

          {step === 4 ? (
            <div className="py-6 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-violet/12 text-brand-violet">
                <Check className="h-7 w-7" />
              </span>
              <h1 className="mt-5 text-[22px] font-extrabold tracking-tight">
                You are ready, {form.full_name?.split(" ")[0] || "there"}.
              </h1>
              <p className="mx-auto mt-2 max-w-[460px] text-[12.5px] leading-relaxed text-muted-foreground">
                Your workspace is set up. Start by adding a job you are interested in, then let JobPilot score your
                fit and help you tailor the application.
              </p>
              <div className="mx-auto mt-6 grid max-w-[440px] gap-2 text-left">
                {[
                  "Track every application in one pipeline",
                  "Score your fit before you apply",
                  "Tailor documents without inventing experience",
                  "Keep follow-ups visible so nothing goes silent",
                ].map((item) => (
                  <div key={item} className="flex items-start gap-2 rounded-lg border border-border/70 px-3 py-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-lime" />
                    <span className="text-[12px] text-foreground/90">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {error ? (
            <p className="mt-5 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
              {error}
            </p>
          ) : null}

          <div className="mt-7 flex items-center justify-between gap-3 border-t border-border/70 pt-5">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep((current) => Math.max(0, current - 1))}
              disabled={step === 0 || saving}
              className="gap-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </Button>

            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={next} className="gap-1.5 bg-primary text-primary-foreground">
                Continue <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button type="button" onClick={finish} disabled={saving} className="gap-1.5 bg-primary text-primary-foreground">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Enter JobPilot
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}