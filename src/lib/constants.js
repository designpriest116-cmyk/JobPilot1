export const STATUSES = ["saved", "preparing", "applied", "assessment", "interview", "offer", "rejected", "withdrawn"];

export const STATUS_META = {
  saved: { label: "Saved", className: "border-border bg-muted text-muted-foreground" },
  preparing: { label: "Preparing", className: "border-chart-5/30 bg-chart-5/12 text-chart-5" },
  applied: { label: "Applied", className: "border-brand-violet/30 bg-brand-violet/12 text-brand-violet" },
  assessment: { label: "Assessment", className: "border-chart-4/30 bg-chart-4/12 text-chart-4" },
  interview: { label: "Interview", className: "border-chart-5/30 bg-chart-5/12 text-chart-5" },
  offer: { label: "Offer", className: "border-brand-lime/40 bg-brand-lime/15 text-brand-lime" },
  rejected: { label: "Rejected", className: "border-destructive/30 bg-destructive/10 text-destructive" },
  withdrawn: { label: "Withdrawn", className: "border-border bg-secondary text-muted-foreground" },
};

export const ACTIVE_STATUSES = ["applied", "assessment", "interview"];

// Roles the user is still deciding on or getting ready for.
export const NOT_SUBMITTED = ["saved", "preparing"];
export const isSubmitted = (status) => !NOT_SUBMITTED.includes(status);

export const MATCH_BANDS = [
  { min: 85, label: "Excellent Match", className: "bg-brand-lime/15 text-brand-lime border-brand-lime/40" },
  { min: 70, label: "Good Match", className: "bg-brand-violet/15 text-brand-violet border-brand-violet/30" },
  { min: 50, label: "Partial Match", className: "bg-chart-5/15 text-chart-5 border-chart-5/30" },
  { min: 0, label: "Low Match", className: "bg-destructive/10 text-destructive border-destructive/30" },
];

export function matchBand(score) {
  const value = Number(score) || 0;
  return MATCH_BANDS.find((band) => value >= band.min) || MATCH_BANDS[MATCH_BANDS.length - 1];
}

export const TONES = ["Professional", "Confident", "Concise", "Warm", "Formal"];

export const REMOTE_TYPES = ["Remote", "Hybrid", "Onsite"];
export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Freelance"];
export const CAREER_LEVELS = [
  "Early-career",
  "Mid-career",
  "Senior",
  "Lead / Principal",
  "Career changer",
  "Executive",
];
export const JOB_LEVELS = ["Entry level", "Mid level", "Senior", "Lead", "Executive"];
export const CURRENCIES = ["NGN", "USD", "GBP", "EUR", "CAD", "ZAR", "KES"];
export const INDUSTRIES = [
  "Technology",
  "Design",
  "Product",
  "Marketing",
  "Data & Analytics",
  "Finance",
  "Healthcare",
  "Education",
  "Operations",
  "Sales",
  "Other",
];
export const RESUME_CATEGORIES = ["General", "Design", "Product", "Engineering", "Marketing", "Data", "Operations", "Other"];

export const REMINDER_TYPES = [
  { value: "follow_up", label: "Application follow-up" },
  { value: "interview", label: "Interview" },
  { value: "assessment_deadline", label: "Assessment deadline" },
  { value: "application_deadline", label: "Application deadline" },
  { value: "recruiter_response", label: "Recruiter response" },
  { value: "career_task", label: "Career task" },
];

export const EMAIL_CATEGORIES = [
  { value: "application_confirmation", label: "Application confirmation" },
  { value: "recruiter_response", label: "Recruiter response" },
  { value: "interview_invitation", label: "Interview invitation" },
  { value: "assessment_invitation", label: "Assessment invitation" },
  { value: "rejection", label: "Rejection" },
  { value: "offer", label: "Offer" },
  { value: "other", label: "Other career email" },
];

export function emailCategoryLabel(value) {
  return EMAIL_CATEGORIES.find((item) => item.value === value)?.label || "Unclassified";
}

export const PLAN_LIMITS = {
  free: { savedJobs: 10, aiGenerations: 5, webSearches: 8, autoSearchDays: 7, resumes: 1, applications: 25 },
  pro: { savedJobs: 500, aiGenerations: 150, webSearches: 60, autoSearchDays: 1, resumes: 10, applications: 1000 },
};

export const PLANS = [
  {
    id: "free",
    name: "Free",
    price: "₦0",
    cadence: "forever",
    features: [
      "Application tracker and pipeline",
      "10 saved jobs",
      "5 AI generations per month",
      "8 web job searches per month",
      "1 résumé",
      "Reminders and notifications",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "₦12,000",
    cadence: "per month",
    features: [
      "Unlimited tracking and saved jobs",
      "150 AI generations per month",
      "60 web job searches per month",
      "Cover letters, tailoring and ATS analysis",
      "Interview prep and professional summaries",
      "Career insights and advanced reminders",
    ],
  },
];

export const SIDEBAR_LINKS = [
  { to: "/dashboard", label: "Overview", icon: "overview" },
  { to: "/jobs", label: "Find Jobs", icon: "jobs" },
  { to: "/apply", label: "Apply Queue", icon: "apply" },
  { to: "/applications", label: "My Applications", icon: "applications" },
  { to: "/studio", label: "AI Career Studio", icon: "studio" },
  { to: "/resumes", label: "Résumé Manager", icon: "resumes" },
  { to: "/gmail", label: "Gmail & Comms", icon: "gmail" },
  { to: "/reminders", label: "Reminders", icon: "reminders" },
  { to: "/insights", label: "Career Insights", icon: "insights" },
  { to: "/subscription", label: "Subscription", icon: "subscription" },
  { to: "/settings", label: "Settings", icon: "settings" },
];

export function currentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}