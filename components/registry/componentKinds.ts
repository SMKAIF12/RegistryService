import { Bot, Cpu, Gauge, Plug, ShieldCheck, Wrench, type LucideIcon } from "lucide-react";
import type { Kind } from "@/lib/registry/types";
import { SHOW_POOL_POLICIES } from "@/lib/features";

/**
 * Icon per kind. Kept here, not in ui.tsx, because the Sidebar needs it: ui.tsx imports the layout,
 * which imports the Sidebar, so importing ui.tsx from the Sidebar is circular.
 */
export const KIND_ICON: Record<Kind, LucideIcon> = { Agent: Bot, Tool: Wrench, ModelProfile: Cpu, Policy: ShieldCheck, Connector: Plug, PoolPolicy: Gauge };

/** Component kinds in sidebar order, with the URL slug each page uses (the API's per-kind plural, e.g. POST /model-profiles). */
export const COMPONENT_KINDS: Kind[] = ["ModelProfile", "Tool", "Policy", "Connector", "PoolPolicy"];

/** The kinds the sidebar lists. Every kind's page still works by URL (see kindFromSlug). */
export const VISIBLE_COMPONENT_KINDS: Kind[] = COMPONENT_KINDS.filter((kind) => SHOW_POOL_POLICIES || kind !== "PoolPolicy");

export const KIND_SLUG: Record<Kind, string> = {
  Agent: "agents",
  ModelProfile: "model-profiles",
  Tool: "tools",
  Policy: "policies",
  Connector: "connectors",
  PoolPolicy: "pool-policies",
};

export const KIND_PLURAL: Record<Kind, string> = {
  Agent: "Agents",
  ModelProfile: "Model profiles",
  Tool: "Tools",
  Policy: "Policies",
  Connector: "Connectors",
  PoolPolicy: "Pool policies",
};

export function kindFromSlug(slug: string | undefined): Kind | undefined {
  return COMPONENT_KINDS.find((kind) => KIND_SLUG[kind] === slug);
}

/** The kind's table, or one component's detail page when an entry is given. */
export function componentHref(kind: Kind, entryId?: string) {
  return `/registry/components/${KIND_SLUG[kind]}${entryId ? `/${entryId}` : ""}`;
}

/** One component version's detail page. */
export function componentVersionHref(kind: Kind, entryId: string, version: string) {
  return `/registry/components/${KIND_SLUG[kind]}/${entryId}/versions/${version}`;
}
