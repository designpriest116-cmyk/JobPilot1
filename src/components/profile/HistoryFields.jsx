import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const GROUPS = [
  {
    key: "work_history",
    title: "Work history",
    add: "Add a job",
    fields: [
      ["title", "Job title", "Customer Support Officer"],
      ["employer", "Employer", "Kite Studio"],
      ["dates", "Dates", "Jan 2022 - present"],
    ],
    details: "What you did and achieved. Only include results you can back up.",
  },
  {
    key: "education",
    title: "Education and certificates",
    add: "Add a qualification",
    fields: [
      ["title", "Qualification", "BSc Economics"],
      ["institution", "Institution", "University of Lagos"],
      ["dates", "Dates", "2017 - 2021"],
    ],
    details: "Grade, courses or projects worth mentioning (optional).",
  },
];

export default function HistoryFields({ values, onChange }) {
  return (
    <div className="space-y-6">
      {GROUPS.map((group) => {
        const rows = values[group.key] || [];
        const change = (index, field, value) =>
          onChange(group.key, rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
        return (
          <fieldset key={group.key} className="space-y-3">
            <legend className="mb-2 text-[12.5px] font-bold">{group.title}</legend>
            {rows.map((row, index) => (
              <div key={index} className="space-y-2 rounded-xl border border-border/70 p-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  {group.fields.map(([field, label, placeholder]) => (
                    <label key={field} className="space-y-1 text-[11px] font-semibold">
                      {label}
                      <Input
                        value={row[field] || ""}
                        onChange={(event) => change(index, field, event.target.value)}
                        maxLength={160}
                        placeholder={placeholder}
                        className="h-9 text-[12px] font-normal"
                      />
                    </label>
                  ))}
                </div>
                <div className="flex items-start gap-2">
                  <Textarea
                    aria-label={`${group.title}: details ${index + 1}`}
                    rows={2}
                    value={row.details || ""}
                    onChange={(event) => change(index, "details", event.target.value)}
                    maxLength={1000}
                    placeholder={group.details}
                    className="text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={() => onChange(group.key, rows.filter((_, i) => i !== index))}
                    aria-label={`Remove ${row.title || "this entry"}`}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {rows.length < 12 ? (
              <Button type="button" size="sm" variant="outline" onClick={() => onChange(group.key, [...rows, {}])} className="gap-1.5">
                <Plus className="h-3.5 w-3.5" /> {group.add}
              </Button>
            ) : null}
          </fieldset>
        );
      })}
    </div>
  );
}
