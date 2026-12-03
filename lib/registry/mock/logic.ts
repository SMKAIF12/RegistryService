import type { Kind, Ref, Release, ReleaseItem, Version } from "../types";
import { digestOf } from "./hash";
import type { MockDb } from "./store";

export const DEPENDENCY_DEPTH = 8;

export function findEntry(db: MockDb, kind: Kind, name: string) {
  return db.entries.find((entry) => !entry.deleted && entry.kind === kind && entry.name === name);
}

export function findVersion(db: MockDb, kind: Kind, name: string, version: string): Version | undefined {
  return db.versions.find((item) => item.kind === kind && item.name === name && item.version === version);
}

/** Digest over kind, name, version, body and the dependency digests (as the architecture page describes). */
export function computeDigest(version: Pick<Version, "kind" | "name" | "version" | "spec" | "dependencies">) {
  return digestOf({
    kind: version.kind,
    name: version.name,
    version: version.version,
    spec: version.spec,
    dependencies: version.dependencies.map((dep) => dep.digest ?? null),
  });
}

/** Every version a set of roots needs, roots first, each entry once, up to the dependency depth. */
export function closureOf(db: MockDb, roots: Ref[]): { versions: Version[]; missing: Ref[]; addedBy: Map<string, string> } {
  const seen = new Map<string, Version>();
  const missing: Ref[] = [];
  const addedBy = new Map<string, string>();
  const walk = (ref: Ref, depth: number, parent?: string) => {
    const version = findVersion(db, ref.kind, ref.name, ref.version);
    if (!version) { missing.push(ref); return; }
    if (seen.has(version.versionId) || depth > DEPENDENCY_DEPTH) return;
    seen.set(version.versionId, version);
    if (parent) addedBy.set(version.versionId, parent);
    version.dependencies.forEach((dep) => walk(dep, depth + 1, `${version.kind}/${version.name}@${version.version}`));
  };
  roots.forEach((root) => walk(root, 0));
  return { versions: [...seen.values()], missing, addedBy };
}

export function releaseItemOf(version: Version): ReleaseItem {
  return { entryId: version.entryId, versionId: version.versionId, kind: version.kind, name: version.name, version: version.version, digest: version.digest ?? "" };
}

export function manifestDigestOf(release: Pick<Release, "items" | "runtimeProfile" | "bindings">) {
  return digestOf({ items: release.items.map((item) => item.digest).sort(), runtimeProfile: release.runtimeProfile ?? null, bindings: release.bindings ?? null });
}

/** Aliases that point at a live (not revoked) release holding this version. */
export function holdsOf(db: MockDb, versionId: string) {
  return db.aliases.flatMap((alias) => {
    const release = db.releases.find((item) => item.releaseId === alias.releaseId);
    return release && !release.revokedAt && release.items.some((item) => item.versionId === versionId)
      ? [{ environment: alias.environment, alias: alias.alias, releaseId: release.releaseId }]
      : [];
  });
}

/** Versions whose dependencies name this exact version. */
export function dependentsOf(db: MockDb, version: Version) {
  return db.versions.filter((item) => item.dependencies.some((dep) => dep.kind === version.kind && dep.name === version.name && dep.version === version.version));
}

export function compareSemver(a: string, b: string) {
  const parse = (value: string) => {
    const [core, pre] = value.split("-");
    return { nums: core.split(".").map(Number), pre };
  };
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) if (x.nums[i] !== y.nums[i]) return (x.nums[i] ?? 0) - (y.nums[i] ?? 0);
  if (x.pre === y.pre) return 0;
  if (!x.pre) return 1;
  if (!y.pre) return -1;
  return x.pre.localeCompare(y.pre);
}
