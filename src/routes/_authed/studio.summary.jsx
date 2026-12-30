import { base44 } from "@/api/base44Client";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";

import AiNotice from "@/components/ai/AiNotice";
import PageHeader from "@/components/common/PageHeader";
import CopyButton from "@/components/common/CopyButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useStudioData } from "@/hooks/useStudioData";
import { generateSummaries } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/studio/summary")({
  head: () => ({ meta: [{ title: "Professional summaries — JobPilot" }] }),
  component: SummaryPage,
});

const OUTPUTS = [
  ["linkedin_headline", "LinkedIn headline"],
  ["linkedin_about", "LinkedIn About"],
  ["professional_summary", "Professional summary"],
  ["portfolio_intro", "Portfolio introduction"],
  ["short_bio", "Short bio"],
];

function SummaryPage() {
  const { resumes, profileText, defaultResumeId, loading } = useStudioData();
  const runSummaries = useServerFn(generateSummaries);

  const [resumeId, setResumeId] = useState(defaultResumeId);
  const [focus, setFocus] = useState("");
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const resume = resumes.find((item) => item.id === resumeId) || resumes[0];

  const run = async () => {
    setError("");
    setRunning(true);
    try {
      const data = await runSummaries({
        data: { profile: profileText, resumeText: resume?.text_content || "", focus },
      });
      setResult(data);
      await base44.entities.AIAnalysis.create({
        type: "summary",
        resume_id: resume?.id || "",
        result: JSON.stringify(data),
      });
      toast.success("Summaries generated and saved.");
    } catch (err) {
      setError(err?.message || "The summaries could not be generated.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Professional summaries"
        description="Five versions of who you are, written only from the experience in your profile and résumé."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold">Résumé</Label>
                <Select value={resume?.id || undefined} onValueChange={setResumeId}>
                  <SelectTrigger className="h-10 text-[12.5px]"><SelectValue placeholder="Select a résumé" /></SelectTrigger>
                  <SelectContent>
                    {resumes.length === 0 ? (
                      <div className="px-3 py-2 text-[11.5px] text-muted-foreground">No résumés yet</div>
                    ) : (
                      resumes.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="focus" className="text-[11.5px] font-semibold">What should it emphasise?</Label>
                <Input
                  id="focus"
                  value={focus}
                  onChange={(event) => setFocus(event.target.value)}
                  placeholder="Product design for fintech, design systems"
                  className="h-10 text-[12.5px]"
                />
              </div>
            </div>

            {error ? (
              <p className="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
                {error}
              </p>
            ) : null}

            <Button onClick={run} disabled={running || loading} className="mt-4 w-full gap-1.5 bg-primary text-primary-foreground">
              {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {running ? "Writing…" : "Generate summaries"}
            </Button>
          </section>

          {result ? (
            <div className="space-y-3">
              <AiNotice key={String(running)} feature="summary" />
              {OUTPUTS.map(([key, label]) => (
                <section key={key} className="rounded-2xl border border-border bg-card p-4">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground">{label}</h2>
                    <CopyButton text={result[key]} />
                  </div>
                  <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed">{result[key]}</p>
                </section>
              ))}
            </div>
          ) : (
            <section className="rounded-2xl border border-dashed border-border bg-card/50 p-10 text-center">
              <p className="text-[12px] text-muted-foreground">
                Your five summaries will appear here, each with a copy button.
              </p>
            </section>
          )}
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 flex items-center gap-1.5 text-[13px] font-bold">
              <Save className="h-3.5 w-3.5" /> Saved to your analyses
            </h2>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              Regenerate as your experience grows. Older versions stay available in your saved analyses.
            </p>
          </section>
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13px] font-bold">Why this is safe</h2>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              The model may only use roles, dates, tools and outcomes that already appear in your résumé. Anything it
              cannot support is left out rather than filled in.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}