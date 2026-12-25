import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";

import { items } from "@/lib/db";

// Total applications and a count per status, kept current as records change.
export default function useApplicationSummary() {
  const [summary, setSummary] = useState({ total: 0, counts: {} });

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const result = await base44.entities.Application.aggregate({ query: {}, groupBy: "status" });
        const counts = {};
        (result?.rows || []).forEach((row) => {
          counts[row.status] = Number(row.count) || 0;
        });
        if (!active) return;
        setSummary({ total: Object.values(counts).reduce((sum, value) => sum + value, 0), counts });
      } catch {
        try {
          const result = await base44.entities.Application.list({ limit: 500 });
          const counts = {};
          items(result).forEach((application) => {
            counts[application.status] = (counts[application.status] || 0) + 1;
          });
          if (!active) return;
          setSummary({ total: Object.values(counts).reduce((sum, value) => sum + value, 0), counts });
        } catch {
          /* the sidebar simply shows nothing */
        }
      }
    };

    load();
    const unsubscribe = base44.entities.Application.subscribe(() => load());
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return summary;
}