import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { ListPlus, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { items } from "@/lib/db";
import { daysFromNow, formatDate } from "@/lib/format";

const STARTERS = [
  "Tailor my CV to this role",
  "Write the cover letter",
  "Gather the documents the employer asks for",
  "Check every fact, then submit the application",
  "Plan a follow-up date",
];

const oldestFirst = (a, b) => new Date(a.created_date) - new Date(b.created_date);

export default function ApplicationChecklist({ application }) {
  const [steps, setSteps] = useState(null);
  const [label, setLabel] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [busy, setBusy] = useState(false);
  const applicationLabel = `${application.job_title} at ${application.company}`;

  useEffect(() => {
    let active = true;
    base44.entities.ChecklistItem.filter({ application_id: application.id }, { limit: 100 })
      .then((result) => active && setSteps(items(result).sort(oldestFirst)))
      .catch(() => active && setSteps([]));
    return () => {
      active = false;
    };
  }, [application.id]);

  const run = async (task) => {
    setBusy(true);
    try {
      await task();
    } catch {
      toast.error("The checklist could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const record = (text, due) => ({
    application_id: application.id,
    application_label: applicationLabel,
    label: text,
    done: false,
    ...(due ? { due_date: due } : {}),
  });

  const add = (event) => {
    event.preventDefault();
    const text = label.trim();
    if (!text) return;
    run(async () => {
      const created = await base44.entities.ChecklistItem.create(record(text, dueDate));
      setSteps((current) => [...current, created]);
      setLabel("");
      setDueDate("");
    });
  };

  // An application prepared for this job already lists what the employer wants.
  const addSuggested = () =>
    run(async () => {
      const drafts = application.job_id
        ? items(await base44.entities.ApplicationDraft.filter({ job_id: application.job_id }, { limit: 1 }))
        : [];
      const prepared = [
        ...(drafts[0]?.requirements || []).map((item) => `Employer asks for: ${item}`),
        ...(drafts[0]?.checklist || []),
      ];
      const known = new Set(steps.map((step) => step.label.toLowerCase()));
      const fresh = (prepared.length ? prepared : STARTERS)
        .map((text) => text.slice(0, 300))
        .filter((text) => !known.has(text.toLowerCase()));
      if (!fresh.length) {
        toast.message("Those steps are already on your list.");
        return;
      }
      const created = await base44.entities.ChecklistItem.bulkCreate(fresh.map((text) => record(text)));
      setSteps((current) => [...current, ...items(created)]);
    });

  const toggle = (step, done) =>
    run(async () => {
      await base44.entities.ChecklistItem.update(step.id, { done });
      setSteps((current) => current.map((item) => (item.id === step.id ? { ...item, done } : item)));
    });

  const remove = (step) =>
    run(async () => {
      await base44.entities.ChecklistItem.delete(step.id);
      setSteps((current) => current.filter((item) => item.id !== step.id));
    });

  const finished = (steps || []).filter((step) => step.done).length;

  return (
    <section className="rounded-2xl border border-border bg-card p-5" aria-label="Checklist">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[13.5px] font-bold">
          Checklist
          {steps?.length ? (
            <span className="ml-2 text-[11px] font-semibold text-muted-foreground">
              {finished} of {steps.length} done
            </span>
          ) : null}
        </h2>
        <Button size="sm" variant="outline" onClick={addSuggested} disabled={busy || !steps} className="gap-1.5">
          <ListPlus className="h-3.5 w-3.5" /> Add suggested steps
        </Button>
      </div>

      {!steps ? (
        <Loader2 className="mx-auto my-4 h-4 w-4 animate-spin text-brand-violet" />
      ) : steps.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-[11.5px] text-muted-foreground">
          List the documents and steps this application needs.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {steps.map((step) => {
            const overdue = !step.done && step.due_date && daysFromNow(step.due_date) < 0;
            return (
              <li key={step.id} className="flex items-center gap-2.5 rounded-lg border border-border/70 px-2.5 py-2">
                <Checkbox
                  id={`step-${step.id}`}
                  checked={Boolean(step.done)}
                  onCheckedChange={(value) => toggle(step, value === true)}
                  disabled={busy}
                />
                <label
                  htmlFor={`step-${step.id}`}
                  className="flex min-w-0 flex-1 cursor-pointer flex-col gap-x-3 text-[12px] sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className={`min-w-0 break-words ${step.done ? "text-muted-foreground line-through" : ""}`}>{step.label}</span>
                  {step.due_date ? (
                    <span className={`shrink-0 text-[10.5px] font-semibold ${overdue ? "text-destructive" : "text-muted-foreground"}`}>
                      {overdue ? "Overdue · " : ""}
                      {formatDate(step.due_date)}
                    </span>
                  ) : null}
                </label>
                <button
                  type="button"
                  onClick={() => remove(step)}
                  disabled={busy}
                  aria-label={`Remove step: ${step.label}`}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={add} className="mt-3 flex flex-wrap gap-2">
        <Input
          aria-label="New step"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          maxLength={300}
          placeholder="Add a step or document"
          className="h-9 min-w-[180px] flex-1 text-[12px]"
        />
        <Input
          aria-label="Step due date"
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
          className="h-9 w-[140px] text-[12px]"
        />
        <Button type="submit" size="sm" disabled={busy || !steps || !label.trim()} className="h-9 gap-1.5">
          <Plus className="h-3.5 w-3.5" /> Add
        </Button>
      </form>
    </section>
  );
}
