import { base44 } from "@/api/base44Client";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Building2, Globe, Loader2, Plus, RefreshCw, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";

import PageHeader from "@/components/common/PageHeader";
import EmptyState from "@/components/common/EmptyState";
import CompaniesDialog from "@/components/jobs/CompaniesDialog";
import JobCard from "@/components/jobs/JobCard";
import JobFormDialog from "@/components/jobs/JobFormDialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EMPLOYMENT_TYPES, JOB_LEVELS, REMOTE_TYPES } from "@/lib/constants";
import { DEMO_JOBS } from "@/lib/demo-jobs";
import { addJobToApplications } from "@/lib/applications";
import { items } from "@/lib/db";
import { refreshJobFeed } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/jobs/")({
  head: () => ({ meta: [{ title: "Find jobs — JobPilot" }] }),
  validateSearch: (search) => ({
    add: search.add ? Number(search.add) : undefined,
    q: typeof search.q === "string" ? search.q : undefined,
  }),
  component: JobsPage,
});

const PAGE_SIZE = 9;
const ALL = "all";

function JobsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [companiesOpen, setCompaniesOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const runRefresh = useServerFn(refreshJobFeed);
  const [seeding, setSeeding] = useState(false);
  const [page, setPage] = useState(1);

  const [query, setQuery] = useState(search.q || "");
  const [remote, setRemote] = useState(ALL);
  const [employment, setEmployment] = useState(ALL);
  const [level, setLevel] = useState(ALL);
  const [sort, setSort] = useState("newest");

  useEffect(() => {
    if (search.add === 1) setAddOpen(true);
  }, [search.add]);

  const load = async () => {
    setLoading(true);
    try {
      const queryFilter = {};
      if (remote !== ALL) queryFilter.remote_type = remote;
      if (employment !== ALL) queryFilter.employment_type = employment;
      if (level !== ALL) queryFilter.career_level = level;

      const [jobResult, savedResult] = await Promise.all([
        base44.entities.Job.filter(queryFilter, { limit: 120, sort: "-created_date" }),
        base44.entities.SavedJob.list({ limit: 200 }),
      ]);
      setJobs(items(jobResult));
      setSavedIds(items(savedResult).map((saved) => saved.job_id));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remote, employment, level]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    let result = jobs;

    if (term) {
      result = result.filter((job) =>
        `${job.title} ${job.company} ${job.location || ""} ${job.description || ""}`.toLowerCase().includes(term),
      );
    }

    if (sort === "salary") {
      result = [...result].sort((a, b) => (b.salary_max || b.salary_min || 0) - (a.salary_max || a.salary_min || 0));
    } else if (sort === "oldest") {
      result = [...result].sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
    }

    return result;
  }, [jobs, query, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [query, sort, remote, employment, level]);

  const handleSave = async (job) => {
    const existing = items(await base44.entities.SavedJob.filter({ job_id: job.id }, { limit: 1 }));
    if (existing.length) {
      await base44.entities.SavedJob.delete(existing[0].id);
      setSavedIds((current) => current.filter((id) => id !== job.id));
      toast.success("Removed from saved jobs.");
      return;
    }
    await base44.entities.SavedJob.create({
      job_id: job.id,
      job_title: job.title,
      company: job.company,
      location: job.location || "",
      source_url: job.source_url || "",
    });
    setSavedIds((current) => [...current, job.id]);
    toast.success("Job saved.");
  };

  const handleAddToApplications = async (job) => {
    const result = await addJobToApplications(job);
    if (result.duplicate) {
      toast.message("You are already tracking this role.");
      return;
    }
    toast.success("Added to your applications.");
    navigate({ to: "/applications/$applicationId", params: { applicationId: result.application.id } });
  };

  const createJob = async (payload) => {
    await base44.entities.Job.create(payload);
    toast.success("Job added to your board.");
    await load();
  };

  const checkForJobs = async () => {
    setChecking(true);
    try {
      const { added, failing } = await runRefresh();
      const description = failing.length ? `Could not be checked right now: ${failing.join(", ")}.` : undefined;
      if (added) toast.success(`${added} new role${added === 1 ? "" : "s"} matched your profile.`, { description });
      else toast.message("No new roles match your profile yet.", { description });
      if (added) await load();
    } catch {
      toast.error("New jobs could not be checked. Please try again.");
    } finally {
      setChecking(false);
    }
  };

  const loadDemoListings = async () => {
    setSeeding(true);
    try {
      const today = new Date().toISOString();
      await base44.entities.Job.bulkCreate(
        DEMO_JOBS.map((job) => ({
          ...job,
          source: "Demo listing",
          date_posted: today,
          last_verified_date: today,
          is_demo: true,
        })),
      );
      toast.success("Six demo listings added. They are sample data, not real openings.");
      await load();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Find jobs"
        description="Listings come from public job feeds, web searches, companies you follow and roles you add yourself. JobPilot never scrapes boards that forbid it, and never invents openings."
        actions={
          <>
            {jobs.length === 0 && !loading ? (
              <Button variant="outline" onClick={loadDemoListings} disabled={seeding} className="gap-1.5">
                {seeding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Load demo listings
              </Button>
            ) : null}
            <Button asChild variant="outline" className="gap-1.5">
              <Link to="/apply"><Globe className="h-3.5 w-3.5" /> Search the web</Link>
            </Button>
            <Button variant="outline" onClick={() => setCompaniesOpen(true)} className="gap-1.5">
              <Building2 className="h-3.5 w-3.5" /> Companies
            </Button>
            <Button variant="outline" onClick={checkForJobs} disabled={checking} className="gap-1.5">
              {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Check for new jobs
            </Button>
            <Button onClick={() => setAddOpen(true)} className="gap-1.5 bg-primary text-primary-foreground">
              <Plus className="h-3.5 w-3.5" /> Add job
            </Button>
          </>
        }
      />

      <div className="mb-4 rounded-2xl border border-border bg-card p-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search title, company, location or description"
              className="h-9 pl-9 text-[12.5px]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Select value={remote} onValueChange={setRemote}>
              <SelectTrigger className="h-9 text-[12px]"><SelectValue placeholder="Arrangement" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Any arrangement</SelectItem>
                {REMOTE_TYPES.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={employment} onValueChange={setEmployment}>
              <SelectTrigger className="h-9 text-[12px]"><SelectValue placeholder="Type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Any type</SelectItem>
                {EMPLOYMENT_TYPES.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger className="h-9 text-[12px]"><SelectValue placeholder="Level" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Any level</SelectItem>
                {JOB_LEVELS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="h-9 text-[12px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="oldest">Oldest first</SelectItem>
                <SelectItem value="salary">Highest salary</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
          <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title={jobs.length ? "No jobs match those filters" : "Your job board is empty"}
          description={
            jobs.length
              ? "Try clearing a filter or searching for a different role."
              : "Check for new jobs, follow a company or add a role you found. You can also load six clearly marked demo listings to explore."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setAddOpen(true)} className="gap-1.5 bg-primary text-primary-foreground">
                <Plus className="h-3.5 w-3.5" /> Add job
              </Button>
              {jobs.length === 0 ? (
                <Button variant="outline" onClick={loadDemoListings} disabled={seeding}>
                  Load demo listings
                </Button>
              ) : null}
            </div>
          }
        />
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between text-[11.5px] text-muted-foreground">
            <span>{filtered.length} listings</span>
            <span>Page {page} of {pageCount}</span>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                saved={savedIds.includes(job.id)}
                onToggleSave={handleSave}
                onAddToApplications={handleAddToApplications}
              />
            ))}
          </div>

          {pageCount > 1 ? (
            <div className="mt-5 flex items-center justify-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                Previous
              </Button>
              <span className="text-[11.5px] text-muted-foreground">{page} / {pageCount}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                disabled={page === pageCount}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}

      <JobFormDialog open={addOpen} onOpenChange={setAddOpen} onSave={createJob} />
      <CompaniesDialog open={companiesOpen} onOpenChange={setCompaniesOpen} onJobsAdded={load} />
    </div>
  );
}