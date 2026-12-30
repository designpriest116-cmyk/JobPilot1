import ScoreRing from "@/components/ai/ScoreRing";
import { Check, TriangleAlert } from "lucide-react";

const ROWS = [
  ["skills_match", "Skills match"],
  ["experience_match", "Experience match"],
  ["education_match", "Education match"],
  ["location_eligibility", "Location eligibility"],
  ["remote_eligibility", "Remote eligibility"],
  ["seniority_match", "Seniority match"],
  ["salary_compatibility", "Salary compatibility"],
];

function List({ title, items, tone }) {
  if (!items?.length) return null;
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">{title}</p>
      <ul className="space-y-1.5">
        {items.map((item, index) => (
          <li key={`${title}-${index}`} className="flex items-start gap-2 text-[12px] leading-relaxed">
            {tone === "good" ? (
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-lime" />
            ) : (
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-chart-5" />
            )}
            <span className="text-foreground/90">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function MatchResult({ result }) {
  if (!result) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-secondary/40 p-4">
        <ScoreRing score={result.score} />
        <div className="max-w-[380px]">
          <p className="text-[12.5px] leading-relaxed text-foreground/90">{result.explanation}</p>
          {result.recommendation ? (
            <p className="mt-2 text-[12px] font-semibold text-brand-violet">{result.recommendation}</p>
          ) : null}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {ROWS.map(([key, label]) =>
          result[key] ? (
            <div key={key} className="rounded-lg border border-border/70 px-3 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{label}</p>
              <p className="mt-0.5 text-[12px] leading-relaxed">{result[key]}</p>
            </div>
          ) : null,
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <List title="Strong matches" items={result.strong_matches} tone="good" />
        <List title="Missing skills" items={result.missing_skills} tone="warn" />
        <List title="Eligibility concerns" items={result.concerns} tone="warn" />
        <List title="How to strengthen your application" items={result.improvements} tone="good" />
        <List title="Required qualifications" items={result.required_qualifications} tone="good" />
        <List title="Preferred qualifications" items={result.preferred_qualifications} tone="good" />
      </div>

      <p className="text-[10.5px] leading-relaxed text-muted-foreground">
        This score is an AI assessment of the information you provided. It cannot confirm eligibility or predict an
        employer's decision.
      </p>
    </div>
  );
}