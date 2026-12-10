"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEFAULT_USER, MOCK_USERS, can, type MockUser, type RegistryAction } from "@/lib/mockUsers";
import { setCaller } from "@/lib/registry/api";
import { CALLER_CHANGE_EVENT } from "@/lib/registry/hooks";
import { getSettings, MOCK_CHANGE_EVENT, type MockSettings } from "@/lib/registry/mock/store";

interface MockUserValue {
  user: MockUser;
  setUser: (id: string) => void;
  /** True when this user's roles allow the action (or roles are not enforced). */
  allows: (action: RegistryAction) => boolean;
  settings: MockSettings;
}

const STORAGE_KEY = "registry-mock-user";
const MockUserContext = createContext<MockUserValue | undefined>(undefined);

// The first render always uses the admin, so the server and client renders match.
setCaller({ actor: DEFAULT_USER.id, roles: DEFAULT_USER.roles });

export function MockUserProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [userId, setUserId] = useState(DEFAULT_USER.id);
  const [settings, setSettings] = useState<MockSettings>({ enforceRoles: true, outage: false, latency: 350 });

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      // Restore the saved user after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored && MOCK_USERS.some((item) => item.id === stored)) setUserId(stored);
    } catch { /* storage unavailable */ }
    setSettings(getSettings());
    const sync = () => setSettings({ ...getSettings() });
    window.addEventListener(MOCK_CHANGE_EVENT, sync);
    return () => window.removeEventListener(MOCK_CHANGE_EVENT, sync);
  }, []);

  const user = MOCK_USERS.find((item) => item.id === userId) ?? DEFAULT_USER;
  // Set before children render, so their first call goes out as this user.
  setCaller({ actor: user.id, roles: user.roles });

  const setUser = useCallback((id: string) => {
    setUserId(id);
    const next = MOCK_USERS.find((item) => item.id === id);
    if (next) setCaller({ actor: next.id, roles: next.roles });
    try { window.localStorage.setItem(STORAGE_KEY, id); } catch { /* ignore */ }
    window.dispatchEvent(new CustomEvent(CALLER_CHANGE_EVENT));
  }, []);

  const value = useMemo<MockUserValue>(() => ({
    user,
    setUser,
    settings,
    allows: (action) => !settings.enforceRoles || can(user.roles, action),
  }), [user, setUser, settings]);

  return <MockUserContext.Provider value={value}>{children}</MockUserContext.Provider>;
}

export function useMockUser() {
  const value = useContext(MockUserContext);
  if (!value) throw new Error("useMockUser must be used within MockUserProvider");
  return value;
}
