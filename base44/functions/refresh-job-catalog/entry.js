import { createClientFromRequest } from "npm:@base44/sdk@0.8.71";
import { refreshCatalog } from "../../shared/job-catalog.js";

// Called by a scheduled Base44 workflow, with no signed-in user. The URL can also be called by anyone, so this
// takes no input, returns nothing private, and refreshCatalog skips every source that is
// still fresh: calling it repeatedly does no extra work against the job sites.
export default async function handler(request) {
  const { asServiceRole } = createClientFromRequest(request);
  const totals = await refreshCatalog(asServiceRole);
  console.log("Job catalogue refreshed", totals);
  return Response.json({ ok: true });
}
