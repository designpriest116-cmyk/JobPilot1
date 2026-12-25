import { base44 } from "@/api/base44Client";
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/lib/AuthContext";
import { firstRecord } from "@/lib/db";

export function useProfile() {
  const { user, isLoadingAuth } = useAuth();
  const [profile, setProfile] = useState(null);
  const [preferences, setPreferences] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (isLoadingAuth) return;
    if (!user) {
      setProfile(null);
      setPreferences(null);
      setLoading(false);
      return;
    }
    try {
      const [profileRecord, prefRecord] = await Promise.all([
        firstRecord(base44.entities.UserProfile, {}, { sort: "-created_date" }),
        firstRecord(base44.entities.CareerPreferences, {}, { sort: "-created_date" }),
      ]);
      setProfile(profileRecord);
      setPreferences(prefRecord);
    } catch {
      setProfile(null);
      setPreferences(null);
    } finally {
      setLoading(false);
    }
  }, [user, isLoadingAuth]);

  useEffect(() => {
    load();
  }, [load]);

  return { profile, preferences, loading, refresh: load };
}