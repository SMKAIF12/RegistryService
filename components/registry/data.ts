"use client";

import { ENVIRONMENTS, MANAGED_ALIASES, registry } from "@/lib/registry/api";
import { RegistryError } from "@/lib/registry/errors";
import { useRegistryQuery } from "@/lib/registry/hooks";
import type { Alias, Entry, Environment, Kind, Release, VersionSummary } from "@/lib/registry/types";

export interface EntryWithVersions { entry: Entry; versions: VersionSummary[] }

/** GET /entries?kind=… then GET …/versions for each entry. */
export function useEntriesWithVersions(kind: Kind) {
  return useRegistryQuery<EntryWithVersions[]>(async () => {
    const api = registry();
    const entries = (await api.listEntries({ kind, limit: 100 })).items;
    return Promise.all(entries.map(async (entry) => ({ entry, versions: (await api.listVersions(entry.entryId)).items })));
  }, [kind]);
}

export interface AliasWithRelease { alias: Alias; release: Release | undefined }

/** The Registry has no list-aliases route, so read each managed alias with GET and skip the ones that do not exist. */
export async function loadAliases(): Promise<AliasWithRelease[]> {
  const api = registry();
  const pairs = ENVIRONMENTS.flatMap((environment) => MANAGED_ALIASES.map((alias) => ({ environment, alias })));
  const found = await Promise.all(pairs.map(async ({ environment, alias }) => {
    try {
      const item = await api.getAlias(environment, alias);
      const release = await api.getRelease(item.releaseId).catch(() => undefined);
      return { alias: item, release };
    } catch (error) {
      if (error instanceof RegistryError && error.is("ALIAS_NOT_FOUND")) return null;
      throw error;
    }
  }));
  return found.filter((item): item is AliasWithRelease => item !== null);
}

export function useAliases() {
  return useRegistryQuery(loadAliases, []);
}

export interface Deployment { environment: Environment; alias: string; version: string; releaseId: string; revoked: boolean }

/** Where each entry is live: alias → release → the version of that entry in the release. */
export function deploymentsByEntry(aliases: AliasWithRelease[] = []): Map<string, Deployment[]> {
  const map = new Map<string, Deployment[]>();
  aliases.forEach(({ alias, release }) => release?.items.forEach((item) => {
    const list = map.get(item.entryId) ?? [];
    list.push({ environment: alias.environment, alias: alias.alias, version: item.version, releaseId: release.releaseId, revoked: Boolean(release.revokedAt) });
    map.set(item.entryId, list);
  }));
  return map;
}

export const ENV_ORDER: Record<Environment, number> = { dev: 0, test: 1, stg: 2, prod: 3 };

/** The next minor version after the highest existing one. */
export function nextVersion(versions: { version: string }[]) {
  const top = versions.map((item) => item.version.split("-")[0].split(".").map(Number)).sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2])[0];
  return top ? `${top[0]}.${top[1] + 1}.0` : "1.0.0";
}
