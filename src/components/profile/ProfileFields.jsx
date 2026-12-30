import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CAREER_LEVELS, CURRENCIES, EMPLOYMENT_TYPES, INDUSTRIES, REMOTE_TYPES } from "@/lib/constants";

function Field({ label, htmlFor, hint, children }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-[12px] font-semibold">
        {label}
      </Label>
      {children}
      {hint ? <p className="text-[10.5px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function SelectField({ label, value, onChange, options, placeholder = "Select" }) {
  return (
    <Field label={label}>
      <Select value={value || undefined} onValueChange={onChange}>
        <SelectTrigger className="h-10">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

const toText = (value) => (Array.isArray(value) ? value.join(", ") : value || "");
const toList = (value) =>
  String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export function PersonalFields({ values, onChange }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name">
        <Input value={values.full_name || ""} onChange={(e) => onChange("full_name", e.target.value)} placeholder="Ada Obi" />
      </Field>
      <Field label="Email">
        <Input
          type="email"
          value={values.email || ""}
          onChange={(e) => onChange("email", e.target.value)}
          placeholder="you@email.com"
        />
      </Field>
      <Field label="Country">
        <Input value={values.country || ""} onChange={(e) => onChange("country", e.target.value)} placeholder="Nigeria" />
      </Field>
      <Field label="City">
        <Input value={values.city || ""} onChange={(e) => onChange("city", e.target.value)} placeholder="Lagos" />
      </Field>
      <Field label="Phone number (optional)">
        <Input value={values.phone || ""} onChange={(e) => onChange("phone", e.target.value)} placeholder="+234 …" />
      </Field>
    </div>
  );
}

export function CareerFields({ values, onChange }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Current job title">
        <Input
          value={values.current_title || ""}
          onChange={(e) => onChange("current_title", e.target.value)}
          placeholder="Product Designer"
        />
      </Field>
      <Field label="Desired job title">
        <Input
          value={values.desired_title || ""}
          onChange={(e) => onChange("desired_title", e.target.value)}
          placeholder="Senior Product Designer"
        />
      </Field>
      <Field label="Years of experience">
        <Input
          type="number"
          min="0"
          max="60"
          value={values.years_experience ?? ""}
          onChange={(e) => onChange("years_experience", e.target.value === "" ? null : Number(e.target.value))}
          placeholder="4"
        />
      </Field>
      <SelectField
        label="Career level"
        value={values.career_level}
        onChange={(value) => onChange("career_level", value)}
        options={CAREER_LEVELS}
      />
      <SelectField
        label="Industry"
        value={values.industry}
        onChange={(value) => onChange("industry", value)}
        options={INDUSTRIES}
      />
      <SelectField
        label="Preferred employment type"
        value={values.employment_type}
        onChange={(value) => onChange("employment_type", value)}
        options={EMPLOYMENT_TYPES}
      />
      <SelectField
        label="Preferred work arrangement"
        value={values.work_arrangement}
        onChange={(value) => onChange("work_arrangement", value)}
        options={REMOTE_TYPES}
      />
      <Field label="Preferred job locations" hint="Separate multiple locations with commas.">
        <Input
          value={toText(values.preferred_locations)}
          onChange={(e) => onChange("preferred_locations", toList(e.target.value))}
          placeholder="Lagos, Remote, London"
        />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Core skills" hint="Used to score job matches. Separate with commas.">
          <Textarea
            rows={2}
            value={toText(values.skills)}
            onChange={(e) => onChange("skills", toList(e.target.value))}
            placeholder="Product design, Figma, user research, design systems"
          />
        </Field>
      </div>
    </div>
  );
}

export function PreferenceFields({ values, onChange }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Minimum salary">
        <Input
          type="number"
          min="0"
          value={values.min_salary ?? ""}
          onChange={(e) => onChange("min_salary", e.target.value === "" ? null : Number(e.target.value))}
          placeholder="400000"
        />
      </Field>
      <SelectField
        label="Salary currency"
        value={values.salary_currency}
        onChange={(value) => onChange("salary_currency", value)}
        options={CURRENCIES}
        placeholder="NGN"
      />
      <SelectField
        label="Visa sponsorship"
        value={values.visa_sponsorship}
        onChange={(value) => onChange("visa_sponsorship", value)}
        options={["Required", "Preferred", "Not required", "No preference"]}
        placeholder="No preference"
      />
      <Field label="Available to start">
        <Input
          type="date"
          value={values.available_start_date || ""}
          onChange={(e) => onChange("available_start_date", e.target.value)}
        />
      </Field>
      <Field label="Preferred companies" hint="Separate with commas.">
        <Input
          value={toText(values.preferred_companies)}
          onChange={(e) => onChange("preferred_companies", toList(e.target.value))}
          placeholder="Paystack, Flutterwave"
        />
      </Field>
      <Field label="Keywords to include" hint="Roles or skills you want to see.">
        <Input
          value={toText(values.keywords)}
          onChange={(e) => onChange("keywords", toList(e.target.value))}
          placeholder="fintech, design systems"
        />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Excluded keywords" hint="Listings containing these are flagged for you.">
          <Input
            value={toText(values.excluded_keywords)}
            onChange={(e) => onChange("excluded_keywords", toList(e.target.value))}
            placeholder="commission only, unpaid"
          />
        </Field>
      </div>
    </div>
  );
}