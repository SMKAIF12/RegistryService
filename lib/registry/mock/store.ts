"use client";

import type { Alias, AuditEvent, ChangeEvent, Dependency, Entry, Kind, Release, Version } from "../types";
import { buildSeed } from "./seed";

export interface DispatchIntent { digest: string; executionId: string; actionDigest: string; effect: string; at: string; expiresAt: string }

export interface MockDb {
  entries: (Entry & { deleted?: boolean })[];
  versions: Version[];
  releases: Release[];
  aliases: Alias[];
  /** Deny overlay: revoked digests. */
  deny: string[];
  /** Security epoch: moves only on a revoke. */
  epoch: number;
  audit: AuditEvent[];
  changes: ChangeEvent[];
  idempotency: Record<string, { fingerprint: string; result: unknown }>;
  intents: DispatchIntent[];
}

export interface MockSettings {
  /** The real service has ENFORCE_ROLES=false in dev; the mock enforces roles by default to show the rules. */
  enforceRoles: boolean;
  /** Makes resolve and admission fail closed with 503, as when MongoDB cannot be read. */
  outage: boolean;
  /** Simulated network delay in ms. */
  latency: number;
}

const DB_KEY = "registry-mock-db-v3";
const SETTINGS_KEY = "registry-mock-settings-v1";
export const MOCK_CHANGE_EVENT = "registry-mock-change";

let db: MockDb | null = null;
let settings: MockSettings | null = null;

function read<T>(key: string): T | null {
  try {
    const text = window.localStorage.getItem(key);
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable: keep in memory */ }
}

export function getDb(): MockDb {
  if (!db) db = (typeof window !== "undefined" && read<MockDb>(DB_KEY)) || buildSeed();
  return db;
}

/** Saves the database and tells every open screen to reload. */
export function commit() {
  if (!db || typeof window === "undefined") return;
  write(DB_KEY, db);
  window.dispatchEvent(new CustomEvent(MOCK_CHANGE_EVENT));
}

export function resetDb() {
  db = buildSeed();
  commit();
}

export function getSettings(): MockSettings {
  if (!settings) settings = { enforceRoles: true, outage: false, latency: 350, ...(typeof window !== "undefined" ? read<MockSettings>(SETTINGS_KEY) : null) };
  return settings;
}

export function updateSettings(patch: Partial<MockSettings>) {
  settings = { ...getSettings(), ...patch };
  write(SETTINGS_KEY, settings);
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(MOCK_CHANGE_EVENT));
}

/** References in a body, in the order the API guide lists them. The field decides the kind. */
export function referencesOf(kind: Kind, spec: Record<string, unknown>): Dependency[] {
  const ref = (k: Kind, value: unknown): Dependency[] => {
    const item = value as { name?: unknown; version?: unknown } | undefined;
    return item && typeof item.name === "string" && typeof item.version === "string" ? [{ kind: k, name: item.name, version: item.version }] : [];
  };
  const list = (k: Kind, value: unknown) => (Array.isArray(value) ? value.flatMap((item) => ref(k, item)) : []);
  switch (kind) {
    case "Agent": return [...ref("ModelProfile", spec.modelProfile), ...list("Tool", spec.tools), ...list("Policy", spec.policies)];
    case "Tool": return ref("Connector", spec.connector);
    case "PoolPolicy": return ref("Agent", spec.agent);
    default: return [];
  }
}
