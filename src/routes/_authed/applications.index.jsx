import { base44 } from "@/api/base44Client";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, LayoutGrid, Loader2, Plus, Search, Table2 } from "lucide-react";
import { toast } from "sonner";

import PageHeader from "@/components/common/PageHeader";
import EmptyState from "@/components/common/EmptyState";
import ApplicationsTable from "@/components/applications/ApplicationsTable";
import ApplicationsKanban from "@/components/applications/ApplicationsKanban";
import ApplicationsCalendar from "@/components/applications/ApplicationsCalendar";
import ApplicationFormDialog from "@/components/applications/ApplicationFormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { STATUSES, STATUS_META } from "@/lib/constants";
import { exportCsv } from "@/lib/csv";
import { formatDate } from "@/lib/format";
import { items } from "@/lib/db";
import { DATE_FIELDS, withinDates } from "@/lib/application-filter";
import { changeApplicationStatus, deleteApplicationRecords, logActivity } from "@/lib/applications";

export const Route = createFileRoute("/_authed/applications/")({
  head: () => ({ meta: [{ title: "My applications — JobPilot" }] }),
  validateSearch: (search) => ({ add: search.add ? Number(search.add) : undefined }),
  component: ApplicationsPage,
});

const ALL = "all";

function ApplicationsPage() {
  const search = Route.useSearch();
  const [applications, setApplications] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("table");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(ALL);
  const [dates, setDates] = useState({ field: ALL, from: "", to: "" });
  const [sort, setSort] = useState("newest");
  const [formOpen, setFormOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => {
    if (search.add === 1) setFormOpen(true);
  }, [search.add]);

  const load = async () => {
    setLoading(true);
    try {
      const [applicationResult, resumeResult] = await Promise.all([
        base44.entities.Application.list({ limit: 200, sort: "-created_date" }),
        base44.entities.Resume.list({ limit: 50 }),
      ]);
      setApplications(items(applicationResult));
      setResumes(items(resumeResult));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    let result = applications;
    if (term) {
      result = result.filter((application) =>
        `${application.company} ${application.job_title} ${application.location || ""}`.toLowerCase().includes(term),
      );
    }
    if (statusFilter !== ALL) result = result.filter((application) => application.status === statusFilter);
    if (dates.field !== ALL) result = withinDates(result, dates.field, dates.from, dates.to);

    if (sort === "company") return [...result].sort((a, b) => a.company.localeCompare(b.company));
    if (sort === "oldest") return [...result].sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
    return result;
  }, [applications, query, statusFilter, dates, sort]);

  const counts = useMemo(
    () =>
      applications.reduce((acc, application) => {
        acc[application.status] = (acc[application.status] || 0) + 1;
        return acc;
      }, {}),
    [applications],
  );

  const saveApplication = async (payload) => {
    await base44.entities.Application.create({ ...payload, last_activity_date: new Date().toISOString() });
    toast.success("Application added.");
    await load();
  };

  const changeStatus = async (application, status) => {
    if (application.status === status) return;
    const changes = await changeApplicationStatus(application, status);
    setApplications((current) =>
      current.map((item) => (item.id === application.id ? { ...item, ...changes } : item)),
    );
    toast.success(`Moved to ${STATUS_META[status].label}.`);
  };

  const toggleComplete = async (application, completed) => {
    await base44.entities.Application.update(application.id, { completed });
    await logActivity(application.id, "note", completed ? "Marked as completed." : "Reopened.");
    setApplications((current) =>
      current.map((item) => (item.id === application.id ? { ...item, completed } : item)),
    );
    toast.success(completed ? "Marked as completed." : "Application reopened.");
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    await deleteApplicationRecords(pendingDelete.id);
    setApplications((current) => current.filter((item) => item.id !== pendingDelete.id));
    toast.success("Application deleted.");
    setPendingDelete(null);
  };

  const exportApplications = () => {
    exportCsv(`jobpilot-applications-${formatDate(new Date(), "yyyy-MM-dd")}.csv`, filtered, [
      { label: "Company", value: (row) => row.company },
      { label: "Job title", value: (row) => row.job_title },
      { label: "Status", value: (row) => STATUS_META[row.status]?.label || row.status },
      { label: "Application date", value: (row) => formatDate(row.application_date) },
      { label: "Deadline", value: (row) => (row.application_deadline ? formatDate(row.application_deadline) : "") },
      { label: "Location", value: (row) => row.location },
      { label: "Salary", value: (row) => row.salary },
      { label: "Recruiter", value: (row) => row.recruiter_name },
      { label: "Recruiter email", value: (row) => row.recruiter_email },
      { label: "Next follow-up", value: (row) => (row.next_follow_up_date ? formatDate(row.next_follow_up_date) : "") },
      { label: "Job URL", value: (row) => row.job_url },
      { label: "Notes", value: (row) => row.notes },
    ]);
  };

  return (
    <div>
      <PageHeader
        title="My applications"
        description="Every role you are pursuing, from saved to offer. Change a status and the history is recorded automatically."
        actions={
          <>
            <Button variant="outline" onClick={exportApplications} disabled={!filtered.length} className="gap-1.5">
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button onClick={() => setFormOpen(true)} className="gap-1.5 bg-primary text-primary-foreground">
              <Plus className="h-3.5 w-3.5" /> Add application
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(statusFilter === status ? ALL : status)}
            className={`rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition ${
              statusFilter === status
                ? "border-brand-violet bg-brand-violet/10 text-brand-violet"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {STATUS_META[status].label} {counts[status] || 0}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-border bg-card p-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative flex-1 lg:min-w-[260px]">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search company, role or location"
            className="h-9 pl-9 text-[12.5px]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 w-[140px] text-[12px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              {STATUSES.map((status) => <SelectItem key={status} value={status}>{STATUS_META[status].label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={dates.field} onValueChange={(field) => setDates((current) => ({ ...current, field }))}>
            <SelectTrigger aria-label="Filter by date" className="h-9 w-[150px] text-[12px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Any date</SelectItem>
              {DATE_FIELDS.map((field) => <SelectItem key={field.value} value={field.value}>{field.label}</SelectItem>)}
            </SelectContent>
          </Select>
          {dates.field !== ALL ? (
            <>
              {["from", "to"].map((end) => (
                <Input
                  key={end}
                  type="date"
                  aria-label={end === "from" ? "From date" : "To date"}
                  value={dates[end]}
                  onChange={(event) => setDates((current) => ({ ...current, [end]: event.target.value }))}
                  className="h-9 w-[140px] text-[12px]"
                />
              ))}
            </>
          ) : null}
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger className="h-9 w-[130px] text-[12px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
              <SelectItem value="company">Company A–Z</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex rounded-lg border border-border p-0.5">
            <button
              type="button"
              onClick={() => setView("table")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold ${view === "table" ? "bg-secondary text-foreground" : "text-muted-foreground"}`}
            >
              <Table2 className="h-3.5 w-3.5" /> Table
            </button>
            <button
              type="button"
              onClick={() => setView("kanban")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold ${view === "kanban" ? "bg-secondary text-foreground" : "text-muted-foreground"}`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Pipeline
            </button>
            <button
              type="button"
              onClick={() => setView("calendar")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold ${view === "calendar" ? "bg-secondary text-foreground" : "text-muted-foreground"}`}
            >
              Calendar
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
          <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
        </div>
      ) : applications.length === 0 ? (
        <EmptyState
          icon={Plus}
          title="No applications yet"
          description="Add a role manually, or save a job from Find Jobs and add it here."
          action={
            <Button onClick={() => setFormOpen(true)} className="bg-primary text-primary-foreground">
              Add your first application
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title="No applications match" description="Clear the search, status or date filter to see everything again." />
      ) : view === "table" ? (
        <ApplicationsTable
          applications={filtered}
          onStatusChange={changeStatus}
          onDelete={setPendingDelete}
          onToggleComplete={toggleComplete}
        />
      ) : view === "kanban" ? (
        <ApplicationsKanban applications={filtered} onStatusChange={changeStatus} onToggleComplete={toggleComplete} />
      ) : (
        <ApplicationsCalendar applications={filtered} />
      )}

      <ApplicationFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onSave={saveApplication}
        resumes={resumes}
      />

      <AlertDialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this application?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete ? `${pendingDelete.job_title} at ${pendingDelete.company}` : ""} will be removed from your
              tracker, with its history, checklist, reminders and documents. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}