import { base44 } from "@/api/base44Client";
import { findApplyEmail, isEmail } from "@/lib/apply-email";
import { jobPayload } from "@/lib/application-text";
import { contactHeader, tailoredCvToText } from "@/lib/tailored-cv";

const MAX_TEXT = 16000;
const strings = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === "string" && item.trim()) : []);

// Prepares one application with a single AI call and saves it, waiting for approval.
export async function prepareDraft({ runPrepare, job, resume, profile, candidate, auto = false }) {
  const resumeText = resume.text_content.trim().slice(0, MAX_TEXT);
  const payload = jobPayload(job);
  const pack = await runPrepare({
    data: {
      job: { ...payload, description: payload.description.slice(0, MAX_TEXT) },
      profile: candidate.slice(0, 8000),
      resumeText,
      candidateName: profile?.full_name || "",
    },
  });
  const cv = tailoredCvToText(pack?.tailored_cv, contactHeader(profile, resumeText));
  const letter = String(pack?.cover_letter || "").trim();
  if (!cv || !letter) throw new Error("The AI returned an incomplete application. Please try again.");

  const score = Number(pack.match_score);
  return base44.entities.ApplicationDraft.create({
    job_id: job.id,
    job_title: job.title,
    company: job.company,
    location: job.location || "",
    source_url: job.source_url || "",
    source: job.source || "",
    apply_email: isEmail(job.apply_email) ? job.apply_email : findApplyEmail(job.description),
    email_subject:
      String(pack.email_subject || "").replace(/\s+/g, " ").trim().slice(0, 200) ||
      `Application for ${job.title}${profile?.full_name ? ` - ${profile.full_name}` : ""}`.slice(0, 200),
    tailored_resume: cv,
    cover_letter: letter,
    resume_id: resume.id,
    resume_name: resume.name || "",
    ...(Number.isFinite(score) ? { match_score: Math.min(100, Math.max(0, score)) } : {}),
    match_reason: String(pack.match_reason || ""),
    concerns: strings(pack.concerns),
    summary: String(pack.summary || ""),
    requirements: strings(pack.requirements),
    checklist: strings(pack.checklist),
    status: "awaiting_approval",
    auto,
  });
}
