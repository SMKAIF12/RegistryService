"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MOCK_CHANGE_EVENT } from "./mock/store";
import { RegistryError, describeError } from "./errors";
import { toast } from "@/app/shared/common/toast/Toast";

export const CALLER_CHANGE_EVENT = "registry-caller-change";

/**
 * Loads data and reloads it quietly when the mock data changes, or when the "Acting as" user changes.
 * A real app would reload from the changes feed instead (GET /changes).
 */
export function useRegistryQuery<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | undefined>();
  const [error, setError] = useState<unknown>();
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  loadRef.current = load;
  const run = useRef(0);

  const fetchData = useCallback((quiet: boolean) => {
    const id = ++run.current;
    if (!quiet) setLoading(true);
    loadRef.current()
      .then((value) => { if (id === run.current) { setData(value); setError(undefined); } })
      .catch((err) => { if (id === run.current) setError(err); })
      .finally(() => { if (id === run.current) setLoading(false); });
  }, []);

  useEffect(() => {
    fetchData(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    const quiet = () => fetchData(true);
    window.addEventListener(MOCK_CHANGE_EVENT, quiet);
    window.addEventListener(CALLER_CHANGE_EVENT, quiet);
    return () => {
      window.removeEventListener(MOCK_CHANGE_EVENT, quiet);
      window.removeEventListener(CALLER_CHANGE_EVENT, quiet);
    };
  }, [fetchData]);

  return { data, error, loading, reload: () => fetchData(false), setData };
}

/** Runs one action: busy flag, success toast, and the Registry error kept for the screen to show. */
export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<RegistryError | null>(null);

  const run = useCallback(async <T,>(id: string, action: () => Promise<T>, success?: string | ((value: T) => string)): Promise<T | undefined> => {
    setBusy(id);
    setError(null);
    try {
      const value = await action();
      if (success) toast.success(typeof success === "function" ? success(value) : success);
      return value;
    } catch (err) {
      if (err instanceof RegistryError) setError(err);
      toast.error(describeError(err));
      return undefined;
    } finally {
      setBusy(null);
    }
  }, []);

  return { busy, error, setError, run };
}
