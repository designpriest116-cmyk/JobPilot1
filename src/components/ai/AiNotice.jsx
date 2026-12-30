import { base44 } from "@/api/base44Client";
import { useState } from "react";
import { Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";

const RATINGS = [
  { value: "good", label: "Accurate and useful", icon: ThumbsUp },
  { value: "poor", label: "Wrong or not useful", icon: ThumbsDown },
];

// Shown with every AI result. The rating is stored without the text it is about.
export default function AiNotice({ feature }) {
  const [record, setRecord] = useState(null);
  const [busy, setBusy] = useState(false);

  const rate = async (rating) => {
    setBusy(true);
    try {
      if (record) await base44.entities.AIFeedback.update(record.id, { rating });
      const saved = record || (await base44.entities.AIFeedback.create({ feature, rating }));
      setRecord({ ...saved, rating });
    } catch {
      /* a rating is optional and must never get in the way */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="my-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-border/70 bg-secondary/40 px-3 py-2 text-[11px] text-muted-foreground">
      <p className="flex min-w-[200px] flex-1 items-start gap-1.5">
        <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-brand-violet" aria-hidden="true" />
        <span>
          <strong className="font-semibold text-foreground">AI-generated.</strong> It can be wrong, so check every fact
          before you use it. Your original résumé is not changed.
        </span>
      </p>
      <span className="flex items-center gap-1">
        {record ? "Thanks" : "Any good?"}
        {RATINGS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            onClick={() => rate(value)}
            disabled={busy}
            aria-label={label}
            title={label}
            aria-pressed={record?.rating === value}
            className={cn(
              "grid h-6 w-6 place-items-center rounded hover:bg-secondary hover:text-foreground",
              record?.rating === value && "bg-brand-violet/15 text-brand-violet",
            )}
          >
            <Icon className="h-3 w-3" />
          </button>
        ))}
      </span>
    </div>
  );
}
