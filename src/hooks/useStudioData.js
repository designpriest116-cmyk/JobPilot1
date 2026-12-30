import { base44 } from "@/api/base44Client";
import { useEffect, useMemo, useState } from "react";

import { useProfile } from "@/hooks/useProfile";
import { items } from "@/lib/db";
import { profileText } from "@/lib/applications";

export function useStudioData() {
  const { profile, preferences } = useProfile();
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      base44.entities.Job.list({ limit: 200, sort: "-created_date" }),
      base44.entities.Application.list({ limit: 200, sort: "-created_date" }),
      base44.entities.Resume.list({ limit: 50, sort: "-created_date" }),
    ])
      .then(([jobResult, applicationResult, resumeResult]) => {
        if (!active) return;
        setJobs(items(jobResult));
        setApplications(items(applicationResult));
        setResumes(items(resumeResult));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const jobOptions = useMemo(() => {
    const options = [];
    const seen = new Set();

    applications.forEach((application) => {
      const key = `${application.company}|${application.job_title}`.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      options.push({
        value: `application:${application.id}`,
        label: `${application.company} — ${application.job_title}`,
        job: {
          title: application.job_title || "",
          company: application.company || "",
          location: application.location || "",
          remoteType: "",
          employmentType: "",
          salary: application.salary || "",
          description: application.job_description || "",
        },
      });
    });

    jobs.forEach((job) => {
      const key = `${job.company}|${job.title}`.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      options.push({
        value: `job:${job.id}`,
        label: `${job.company} — ${job.title}`,
        job: {
          title: job.title || "",
          company: job.company || "",
          location: job.location || "",
          remoteType: job.remote_type || "",
          employmentType: job.employment_type || "",
          salary: job.salary_currency ? `${job.salary_currency} ${job.salary_min || ""}`.trim() : "",
          description: job.description || "",
        },
      });
    });

    return options;
  }, [applications, jobs]);

  const getJob = (value) => jobOptions.find((option) => option.value === value)?.job || null;
  const defaultResume = resumes.find((resume) => resume.is_default) || resumes[0];

  return {
    loading,
    resumes,
    applications,
    jobOptions,
    getJob,
    profile,
    preferences,
    profileText: profileText(profile, preferences),
    defaultResumeId: defaultResume?.id || "",
  };
}