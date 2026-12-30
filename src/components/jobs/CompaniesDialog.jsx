import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";

import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { items } from "@/lib/db";
import { followCompanyBoard, unfollowCompanyBoard } from "@/lib/server-fns";

export default function CompaniesDialog({ open, onOpenChange, onJobsAdded }) {
  const runFollow = useServerFn(followCompanyBoard);
  const runUnfollow = useServerFn(unfollowCompanyBoard);
  const [follows, setFollows] = useState(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(""); // "add", or the id being removed
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    base44.entities.CompanyFollow.list({ limit: 100, sort: "company" })
      .then((result) => setFollows(items(result)))
      .catch(() => setError("Your companies could not be loaded. Close this and try again."));
  }, [open]);

  const follow = async (event) => {
    event.preventDefault();
    setBusy("add");
    setError("");
    try {
      const { follow: created, added, open: roles } = await runFollow({ data: { url } });
      setFollows((current) => [...(current || []), created]);
      setUrl("");
      toast.success(`Following ${created.company}.`, {
        description: `${roles} open role${roles === 1 ? "" : "s"}, ${added} added to your jobs because ${added === 1 ? "it matches" : "they match"} your profile.`,
      });
      if (added) onJobsAdded();
    } catch (err) {
      setError(err?.message || "That company could not be added. Please try again.");
    } finally {
      setBusy("");
    }
  };

  const unfollow = async (item) => {
    setBusy(item.id);
    setError("");
    try {
      await runUnfollow({ data: { id: item.id } });
      setFollows((current) => current.filter((other) => other.id !== item.id));
    } catch {
      setError(`${item.company} could not be removed. Please try again.`);
    } finally {
      setBusy("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-[520px] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Companies you follow</DialogTitle>
          <DialogDescription>
            JobPilot checks their job boards and adds the roles that match your profile. It works with companies that hire
            through Greenhouse, Lever or Ashby.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={follow} className="space-y-1.5">
          <Label htmlFor="careers-url">Careers page or job link</Label>
          <div className="flex gap-2">
            <Input
              id="careers-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://jobs.lever.co/company"
            />
            <Button type="submit" disabled={Boolean(busy) || !url.trim()} className="bg-primary text-primary-foreground">
              {busy === "add" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              Follow
            </Button>
          </div>
          {error ? <p role="alert" className="text-[12px] text-destructive">{error}</p> : null}
        </form>

        {follows?.length ? (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {follows.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2 px-3 py-2 text-[12.5px]">
                <span className="min-w-0 truncate font-medium">{item.company}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Stop following ${item.company}`}
                  onClick={() => unfollow(item)}
                  disabled={Boolean(busy)}
                >
                  {busy === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                </Button>
              </li>
            ))}
          </ul>
        ) : follows ? (
          <p className="text-[12px] text-muted-foreground">You are not following any companies yet.</p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
