import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import {
  createEmptyData,
  createStarterData,
  STORAGE_KEY,
  type MoneyEntry,
  type SavingsGoal,
  type StoredMoneywiseData,
} from "@/lib/moneywise";
import {
  entryToRow,
  goalToRow,
  parseGuestData,
  rowToEntry,
  rowToGoal,
  type DataMode,
} from "@/lib/moneywise-modes";

type LoadedData = StoredMoneywiseData & { source: string };

async function fetchAccountData(userId: string): Promise<StoredMoneywiseData> {
  const entries: MoneyEntry[] = [];
  let from = 0;
  for (;;) {
    const { data, error } = await supabase
      .from("money_entries")
      .select("id, entry_date, entry_type, category, amount_cents, note, created_at")
      .eq("user_id", userId)
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    if (data.length === 0) break;
    for (const row of data) {
      const entry = rowToEntry(row);
      if (entry) entries.push(entry);
    }
    from += data.length;
  }
  const goalResult = await supabase
    .from("savings_goals")
    .select("title, target_cents, target_date")
    .eq("user_id", userId)
    .maybeSingle();
  if (goalResult.error) throw goalResult.error;
  return { entries, goal: rowToGoal(goalResult.data) ?? createEmptyData().goal };
}

/**
 * Holds the entries and goal for the active mode. Each mode has its own store:
 * mock lives in memory, guest in this browser, account in the signed-in person's saved data.
 */
export function useMoneywiseData(mode: DataMode | null, userId: string | null) {
  const source = mode === "account" ? (userId ? `account:${userId}` : null) : mode;
  const [loaded, setLoaded] = useState<LoadedData | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [pendingWrites, setPendingWrites] = useState(0);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    setSaveError(false);
  }, [source]);

  useEffect(() => {
    setLoadError(false);
    if (!source) {
      setLoaded(null);
      return;
    }
    if (source === "mock") {
      setLoaded({ source, ...createStarterData() });
      return;
    }
    if (source === "guest") {
      try {
        setLoaded({ source, ...parseGuestData(window.localStorage.getItem(STORAGE_KEY)) });
      } catch {
        setSaveError(true);
        setLoaded({ source, ...createEmptyData() });
      }
      return;
    }
    if (!userId) return;
    let cancelled = false;
    fetchAccountData(userId)
      .then((data) => {
        if (!cancelled) setLoaded({ source, ...data });
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [source, userId, reloadToken]);

  useEffect(() => {
    if (loaded?.source !== "guest") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ entries: loaded.entries, goal: loaded.goal }));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, [loaded]);

  // Changes made in another tab of this browser show up here straight away.
  useEffect(() => {
    if (source !== "guest") return;
    function onStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY) setReloadToken((token) => token + 1);
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [source]);

  const data = loaded && loaded.source === source ? loaded : null;

  function update(change: (current: LoadedData) => Partial<StoredMoneywiseData>) {
    setLoaded((current) => (current && current.source === source ? { ...current, ...change(current) } : current));
  }

  async function writeToAccount(write: () => PromiseLike<{ error: unknown }>) {
    setPendingWrites((count) => count + 1);
    try {
      const { error } = await write();
      if (error) throw error;
      setSaveError(false);
    } catch {
      // Show what is really saved instead of a change that did not go through.
      setSaveError(true);
      setReloadToken((token) => token + 1);
    } finally {
      setPendingWrites((count) => count - 1);
    }
  }

  function saveEntry(entry: MoneyEntry) {
    update((current) => ({
      entries: current.entries.some((item) => item.id === entry.id)
        ? current.entries.map((item) => (item.id === entry.id ? entry : item))
        : [entry, ...current.entries],
    }));
    if (mode === "account" && userId) {
      void writeToAccount(() => supabase.from("money_entries").upsert(entryToRow(entry, userId)));
    }
  }

  function deleteEntry(id: string) {
    update((current) => ({ entries: current.entries.filter((item) => item.id !== id) }));
    if (mode === "account" && userId) {
      void writeToAccount(() => supabase.from("money_entries").delete().eq("id", id).eq("user_id", userId));
    }
  }

  function saveGoal(goal: SavingsGoal) {
    update(() => ({ goal }));
    if (mode === "account" && userId) {
      void writeToAccount(() => supabase.from("savings_goals").upsert(goalToRow(goal, userId)));
    }
  }

  return {
    data,
    loadError,
    saveError,
    saving: pendingWrites > 0,
    retry: () => setReloadToken((token) => token + 1),
    saveEntry,
    deleteEntry,
    saveGoal,
  };
}
