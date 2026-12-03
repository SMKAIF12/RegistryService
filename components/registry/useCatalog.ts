"use client";

import { registry } from "@/lib/registry/api";
import { useRegistryQuery } from "@/lib/registry/hooks";
import type { Entry, Kind, Version } from "@/lib/registry/types";

export interface CatalogItem { entry: Entry; versions: Version[] }
export type Catalog = Partial<Record<Kind, CatalogItem[]>>;

/** Entries of the given kinds with all their versions, for the dependency pickers. */
export function useCatalog(kinds: Kind[]) {
  return useRegistryQuery<Catalog>(async () => {
    const api = registry();
    const lists = await Promise.all(kinds.map(async (kind) => {
      const entries = (await api.listEntries({ kind, limit: 100 })).items.sort((a, b) => a.name.localeCompare(b.name));
      const items = await Promise.all(entries.map(async (entry) => {
        const summaries = (await api.listVersions(entry.entryId)).items;
        const versions = await Promise.all(summaries.map((item) => api.getVersion(entry.entryId, item.version)));
        return { entry, versions };
      }));
      return [kind, items] as const;
    }));
    return Object.fromEntries(lists) as Catalog;
  }, [kinds.join(",")]);
}

export function findIn(catalog: Catalog | undefined, kind: Kind, name?: string, version?: string) {
  const item = catalog?.[kind]?.find((entry) => entry.entry.name === name);
  return { item, version: item?.versions.find((v) => v.version === version) };
}
