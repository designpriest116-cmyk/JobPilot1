import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, FileText, Loader2, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";

import PageHeader from "@/components/common/PageHeader";
import EmptyState from "@/components/common/EmptyState";
import ResumeDialog from "@/components/resumes/ResumeDialog";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { PLAN_LIMITS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { items } from "@/lib/db";

export const Route = createFileRoute("/_authed/resumes")({
  head: () => ({ meta: [{ title: "Résumé Manager — JobPilot" }] }),
  component: ResumesPage,
});

function ResumesPage() {
  const [resumes, setResumes] = useState([]);
  const [plan, setPlan] = useState("free");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const load = async () => {
    try {
      const [resumeResult, subscriptionResult] = await Promise.all([
        base44.entities.Resume.list({ limit: 50, sort: "-created_date" }),
        base44.entities.Subscription.list({ limit: 1 }),
      ]);
      setResumes(items(resumeResult));
      const subscription = items(subscriptionResult)[0];
      setPlan(subscription?.plan === "pro" && subscription?.status === "active" ? "pro" : "free");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const limit = PLAN_LIMITS[plan].resumes;

  const openAdd = () => {
    if (resumes.length >= limit) {
      toast.message(`Your ${plan === "pro" ? "Pro" : "Free"} plan includes ${limit} résumé${limit > 1 ? "s" : ""}. Upgrade to add more.`);
      return;
    }
    setEditing(null);
    setDialogOpen(true);
  };

  const saveResume = async (payload) => {
    if (editing?.id) {
      await base44.entities.Resume.update(editing.id, payload);
      toast.success("Résumé updated.");
    } else {
      await base44.entities.Resume.create({ ...payload, is_default: resumes.length === 0 });
      toast.success("Résumé added.");
    }
    await load();
  };

  const setDefault = async (resume) => {
    await Promise.all(
      resumes.map((item) => base44.entities.Resume.update(item.id, { is_default: item.id === resume.id })),
    );
    toast.success(`${resume.name} is now your default résumé.`);
    await load();
  };

  const download = async (resume) => {
    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: resume.file_uri });
      window.open(signed_url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("This file could not be opened right now.");
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    await base44.entities.Resume.delete(pendingDelete.id);
    if (pendingDelete.is_default) {
      const next = resumes.find((item) => item.id !== pendingDelete.id);
      if (next) await base44.entities.Resume.update(next.id, { is_default: true });
    }
    setPendingDelete(null);
    toast.success("Résumé deleted.");
    await load();
  };

  return (
    <div>
      <PageHeader
        title="Résumé Manager"
        description="Keep tailored versions of your résumé in one private library. Files are stored privately and only you can open them."
        actions={
          <Button onClick={openAdd} className="gap-1.5 bg-primary text-primary-foreground">
            <Plus className="h-3.5 w-3.5" /> Add résumé
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-[11.5px] text-muted-foreground">
        <span>
          {resumes.length} of {limit} résumé{limit > 1 ? "s" : ""} used on your {plan === "pro" ? "Pro" : "Free"} plan
        </span>
        {plan === "free" ? (
          <Link to="/subscription" className="font-semibold text-brand-violet">Upgrade for a bigger library</Link>
        ) : null}
      </div>

      {loading ? (
        <div className="grid place-items-center rounded-2xl border border-border bg-card py-16">
          <Loader2 className="h-5 w-5 animate-spin text-brand-violet" />
        </div>
      ) : resumes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No résumés yet"
          description="Add your first résumé so match scores, cover letters and tailoring work from your real experience."
          action={
            <Button onClick={openAdd} className="bg-primary text-primary-foreground">
              Add your first résumé
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {resumes.map((resume) => (
            <article key={resume.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-violet/10 text-brand-violet">
                  <FileText className="h-4 w-4" />
                </span>
                {resume.is_default ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-lime/15 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-brand-lime">
                    <Star className="h-2.5 w-2.5" /> Default
                  </span>
                ) : null}
              </div>

              <h2 className="mt-3 truncate text-[13.5px] font-bold">{resume.name}</h2>
              <p className="text-[10.5px] text-muted-foreground">
                {resume.category || "General"}
                {resume.size_kb ? ` · ${resume.size_kb} KB` : ""} · {formatDate(resume.created_date)}
              </p>

              <p className="mt-2 line-clamp-2 text-[11px] text-muted-foreground">
                {resume.text_content ? resume.text_content.slice(0, 140) : "No text saved. Add text so AI tools can read it."}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2.5">
                {resume.file_uri ? (
                  <button
                    type="button"
                    onClick={() => download(resume)}
                    className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[10.5px] font-semibold text-muted-foreground hover:text-foreground"
                  >
                    <Download className="h-3 w-3" /> Download
                  </button>
                ) : null}
                {!resume.is_default ? (
                  <button
                    type="button"
                    onClick={() => setDefault(resume)}
                    className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[10.5px] font-semibold text-muted-foreground hover:text-foreground"
                  >
                    <Star className="h-3 w-3" /> Make default
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setEditing(resume);
                    setDialogOpen(true);
                  }}
                  aria-label="Edit résumé"
                  className="grid h-6 w-6 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(resume)}
                  aria-label="Delete résumé"
                  className="grid h-6 w-6 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <ResumeDialog open={dialogOpen} onOpenChange={setDialogOpen} onSave={saveResume} initial={editing} />

      <AlertDialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this résumé?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.name} will be removed from your library. Applications that used it keep their record of
              the name, but the file will be gone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}