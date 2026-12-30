import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { items } from "@/lib/db";
import { formatDate } from "@/lib/format";

export default function DeletionRequests() {
  const [requests, setRequests] = useState([]);

  useEffect(() => {
    base44.entities.DeletionRequest.filter({ status: "open" }, { limit: 100 })
      .then((result) => setRequests(items(result)))
      .catch(() => toast.error("Deletion requests could not be loaded."));
  }, []);

  const finish = async (request) => {
    try {
      await base44.entities.DeletionRequest.delete(request.id);
      setRequests((current) => current.filter((item) => item.id !== request.id));
      toast.success("Request closed.");
    } catch {
      toast.error("That request could not be updated.");
    }
  };

  if (!requests.length) return null;

  return (
    <section className="rounded-2xl border border-destructive/30 bg-card p-5" aria-label="Deletion requests">
      <h2 className="text-[14px] font-bold">Accounts to finish deleting ({requests.length})</h2>
      <p className="mb-3 mt-1 text-[11.5px] text-muted-foreground">
        Their records are already removed from the app. In Base44, remove the user, their files and usage records, and
        clear their records from Recently deleted. Then close the request here.
      </p>
      <ul className="space-y-2">
        {requests.map((request) => (
          <li key={request.id} className="rounded-lg border border-border/70 px-3 py-2 text-[12px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <span className="font-semibold">{request.email}</span>
                <span className="text-muted-foreground"> · asked {formatDate(request.created_date)}</span>
              </span>
              <Button size="sm" variant="outline" onClick={() => finish(request)}>
                All removed, close
              </Button>
            </div>
            {request.file_uris?.length ? (
              <details className="mt-1 text-[11px] text-muted-foreground">
                <summary className="cursor-pointer">{request.file_uris.length} uploaded file(s) to remove</summary>
                {request.file_uris.map((uri) => (
                  <p key={uri} className="break-all">{uri}</p>
                ))}
              </details>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
