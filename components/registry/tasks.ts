"use client";

import { registry } from "@/lib/registry/api";
import { useRegistryQuery } from "@/lib/registry/hooks";
import type { Entry, Kind, Release, VersionState, VersionSummary } from "@/lib/registry/types";
import type { MockUser, RegistryAction } from "@/lib/mockUsers";
import { loadAliases, type AliasWithRelease } from "./data";
import { SHOW_DELIVERY } from "@/lib/features";
import { componentVersionHref } from "./componentKinds";

const KINDS: Kind[] = ["Agent", "ModelProfile", "Tool", "Policy", "Connector", "PoolPolicy"];

export type TaskAction = "validate" | "approve" | "publish";

export interface TaskItem {
  key: string;
  entry: Entry;
  version?: VersionSummary;
  release?: Release;
  /** Where the row opens. */
  href: string;
  /** Lifecycle button shown on the row. */
  action?: TaskAction;
  /** Link-style next step (release, promote). */
  link?: { label: string; href: string };
  /** Dependencies that stop the next step, e.g. "ModelProfile o3-reasoning@0.9.0 is APPROVED". */
  blockers: string[];
  note?: string;
  since: string;
}

export interface TaskSection {
  id: string;
  title: string;
  description: string;
  role: string;
  /** Counted in the sidebar badge: the user can act on these now. */
  actionable: boolean;
  items: TaskItem[];
}

interface TaskData {
  entries: Entry[];
  versions: VersionSummary[];
  releases: Release[];
  aliases: AliasWithRelease[];
}

/** Entries and versions of every kind, releases and the managed aliases. Only documented GET routes. */
export async function loadTaskData(): Promise<TaskData> {
  const api = registry();
  const entries = (await Promise.all(KINDS.map((kind) => api.listEntries({ kind, limit: 100 })))).flatMap((page) => page.items);
  const [versionPages, releases, aliases] = await Promise.all([
    Promise.all(entries.map((entry) => api.listVersions(entry.entryId))),
    api.listReleases({ limit: 100 }),
    loadAliases(),
  ]);
  return { entries, versions: versionPages.flatMap((page) => page.items), releases: releases.items, aliases };
}

export function versionHref(version: { kind: Kind; entryId: string; version: string }) {
  return version.kind === "Agent" ? `/registry/agents/${version.entryId}/versions/${version.version}` : componentVersionHref(version.kind, version.entryId, version.version);
}

/** Builds the role-based work list for one user. Sections the user's roles do not allow are left out. */
export function buildSections(data: TaskData, user: MockUser, allows: (action: RegistryAction) => boolean): TaskSection[] {
  const me = user.id;
  const entryOf = (id: string) => data.entries.find((entry) => entry.entryId === id)!;
  const stateOf = (kind: Kind, name: string, version: string): VersionState | undefined =>
    data.versions.find((item) => item.kind === kind && item.name === name && item.version === version)?.state;
  const blockersOf = (version: VersionSummary) => version.dependencies
    .map((dep) => ({ dep, state: stateOf(dep.kind, dep.name, dep.version) }))
    .filter(({ state }) => state !== "PUBLISHED")
    .map(({ dep, state }) => `${dep.kind} ${dep.name}@${dep.version} is ${state ?? "missing"}`);
  const mine = (version: VersionSummary) => version.authoredBy === me || version.lastEditedBy === me;
  const item = (version: VersionSummary, extra: Partial<TaskItem> = {}): TaskItem => ({
    key: version.versionId, entry: entryOf(version.entryId), version, href: versionHref(version), blockers: [], note: version.changeNote, since: version.updatedAt, ...extra,
  });
  const byWait = (a: TaskItem, b: TaskItem) => a.since.localeCompare(b.since);
  const sections: TaskSection[] = [];

  if (allows("author")) {
    sections.push({
      id: "validate", role: "Author", actionable: true,
      title: "Drafts to validate", description: "Your drafts. Validate checks the body and that every dependency is PUBLISHED.",
      items: data.versions.filter((v) => v.state === "DRAFT" && mine(v) && v.validation?.ok !== false).map((v) => item(v, { action: "validate", blockers: blockersOf(v) })).sort(byWait),
    });
    sections.push({
      id: "fix", role: "Author", actionable: true,
      title: "Fix and validate again", description: "Validation failed. Edit the draft, then validate again.",
      items: data.versions.filter((v) => v.state === "DRAFT" && mine(v) && v.validation?.ok === false)
        .map((v) => item(v, { blockers: v.validation?.issues.map((issue) => issue.message) ?? [], link: { label: "Fix", href: versionHref(v) } })).sort(byWait),
    });
  }

  if (allows("approve")) {
    const validated = data.versions.filter((v) => v.state === "VALIDATED");
    const own = validated.filter(mine).length;
    sections.push({
      id: "approve", role: "Reviewer", actionable: true,
      title: "Waiting for your approval",
      description: own ? `Validated by others. ${own} more ${own === 1 ? "is" : "are"} your own work, which someone else must approve.` : "Validated versions authored and last edited by someone else.",
      items: validated.filter((v) => !mine(v)).map((v) => item(v, { action: "approve" })).sort(byWait),
    });
  }

  if (allows("publish")) {
    sections.push({
      id: "publish", role: "Release manager", actionable: true,
      title: "Ready to publish", description: "Approved. Publishing freezes the body and seals the digest. Dependencies must be published first.",
      items: data.versions.filter((v) => v.state === "APPROVED").map((v) => item(v, { action: "publish", blockers: blockersOf(v) })).sort(byWait),
    });
  }

  if (allows("publish") && SHOW_DELIVERY) {
    const released = new Set(data.releases.filter((r) => !r.revokedAt).flatMap((r) => r.items.map((i) => i.versionId)));
    sections.push({
      id: "release", role: "Release manager", actionable: true,
      title: "Not in a release yet", description: "Published agent versions that cannot run until they are sealed into a release and that release is made live.",
      items: data.versions.filter((v) => v.kind === "Agent" && v.state === "PUBLISHED" && !released.has(v.versionId))
        .map((v) => item(v, { since: v.publishedAt ?? v.updatedAt, link: { label: "Add to release", href: `/registry/releases/new?agent=${v.name}&version=${v.version}` } })).sort(byWait),
    });
    const aliased = new Set(data.aliases.map((a) => a.alias.releaseId));
    sections.push({
      id: "promote", role: "Release manager", actionable: true,
      title: "Releases to make live", description: "Sealed releases that are not live yet and are newer than what their environment runs.",
      items: data.releases.filter((r) => {
        if (r.revokedAt || aliased.has(r.releaseId)) return false;
        const current = data.aliases.find((a) => a.alias.environment === r.environment)?.release;
        return !current || r.createdAt > current.createdAt;
      }).map((r): TaskItem => {
        const root = r.items.find((i) => i.kind === "Agent");
        return {
          key: r.releaseId, release: r, entry: root ? entryOf(root.entryId) : data.entries[0], href: `/registry/releases/${r.releaseId}`,
          link: { label: "Make live", href: `/registry/releases/${r.releaseId}?promote=1` }, blockers: [], note: r.notes, since: r.createdAt,
        };
      }).sort(byWait),
    });
  }

  if (allows("author")) {
    sections.push({
      id: "waiting", role: "Author", actionable: false,
      title: "Waiting on others", description: "Nothing to do: these need a reviewer or a release manager.",
      items: data.versions.filter((v) => (v.state === "VALIDATED" || v.state === "APPROVED") && mine(v))
        .map((v) => item(v, { note: v.state === "VALIDATED" ? "Needs a reviewer (not you)" : "Needs a release manager to publish" })).sort(byWait),
    });
  }

  return sections;
}

export function useMyTasks(user: MockUser, allows: (action: RegistryAction) => boolean) {
  const query = useRegistryQuery(loadTaskData, [user.id]);
  const sections = query.data ? buildSections(query.data, user, allows) : [];
  const count = sections.filter((s) => s.actionable).reduce((sum, s) => sum + s.items.length, 0);
  return { ...query, sections, count };
}

/** "3 days", "5 hours": how long an item has waited. */
export function waitingFor(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"}`;
  return `${Math.round(hours / 24)} days`;
}
