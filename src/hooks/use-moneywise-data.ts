import { useEffect, useState } from "react";

import {
  createEmptyData,
  createStarterData,
  STORAGE_KEY,
  type MoneyEntry,
  type SavingsGoal,
  type StoredMoneywiseData,
} from "@/lib/moneywise";
import { parseBrowserData, type DataMode } from "@/lib/moneywise-modes";

type LoadedData = StoredMoneywiseData & { source: string };

/** Demo data lives in memory; personal entries and goals are saved in this browser. */
export function useMoneywiseData(mode: DataMode | null) {
  const source = mode;
  const [loaded, setLoaded] = useState<LoadedData | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    setSaveError(false);
  }, [source]);

  useEffect(() => {
    setSaveError(false);
    if (!source) {
      setLoaded(null);
      return;
    }
    if (source === "mock") {
      setLoaded({ source, ...createStarterData() });
      return;
    }
    try {
      setLoaded({ source, ...parseBrowserData(window.localStorage.getItem(STORAGE_KEY)) });
    } catch {
      setSaveError(true);
      setLoaded({ source, ...createEmptyData() });
    }
  }, [source, reloadToken]);

  useEffect(() => {
    if (loaded?.source !== "browser") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ entries: loaded.entries, goal: loaded.goal }));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, [loaded]);

  // Changes made in another tab of this browser show up here straight away.
  useEffect(() => {
    if (source !== "browser") return;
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

  function saveEntry(entry: MoneyEntry) {
    update((current) => ({
      entries: current.entries.some((item) => item.id === entry.id)
        ? current.entries.map((item) => (item.id === entry.id ? entry : item))
        : [entry, ...current.entries],
    }));
  }

  function deleteEntry(id: string) {
    update((current) => ({ entries: current.entries.filter((item) => item.id !== id) }));
  }

  function saveGoal(goal: SavingsGoal) {
    update(() => ({ goal }));
  }

  return {
    data,
    saveError,
    retry: () => setReloadToken((token) => token + 1),
    saveEntry,
    deleteEntry,
    saveGoal,
  };
}
