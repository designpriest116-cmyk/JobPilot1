import { Link } from "@tanstack/react-router";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

export default function JobResumePicker({
  jobOptions,
  jobValue,
  onJobChange,
  resumes,
  resumeValue,
  onResumeChange,
  jobLabel = "Job",
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label className="text-[11.5px] font-semibold">{jobLabel}</Label>
        <Select value={jobValue || undefined} onValueChange={onJobChange}>
          <SelectTrigger className="h-10 text-[12.5px]">
            <SelectValue placeholder="Select a job" />
          </SelectTrigger>
          <SelectContent>
            {jobOptions.length === 0 ? (
              <div className="px-3 py-2 text-[11.5px] text-muted-foreground">
                Add a job or application first
              </div>
            ) : (
              jobOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
        {jobOptions.length === 0 ? (
          <p className="text-[10.5px] text-muted-foreground">
            <Link to="/jobs?add=1" className="font-semibold text-brand-violet">Add a job</Link> to use this tool.
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label className="text-[11.5px] font-semibold">Résumé</Label>
        <Select value={resumeValue || undefined} onValueChange={onResumeChange}>
          <SelectTrigger className="h-10 text-[12.5px]">
            <SelectValue placeholder="Select a résumé" />
          </SelectTrigger>
          <SelectContent>
            {resumes.length === 0 ? (
              <div className="px-3 py-2 text-[11.5px] text-muted-foreground">No résumés yet</div>
            ) : (
              resumes.map((resume) => (
                <SelectItem key={resume.id} value={resume.id}>
                  {resume.name}
                  {resume.is_default ? " (default)" : ""}
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
        {resumes.length === 0 ? (
          <p className="text-[10.5px] text-muted-foreground">
            <Link to="/resumes" className="font-semibold text-brand-violet">Upload a résumé</Link> for grounded results.
          </p>
        ) : null}
      </div>
    </div>
  );
}