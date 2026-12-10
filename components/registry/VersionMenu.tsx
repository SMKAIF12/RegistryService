"use client";

import { useState } from "react";
import { Divider, ListSubheader, Menu, MenuItem } from "@mui/material";
import { MoreHorizontal } from "lucide-react";
import { IconAction } from "@/app/shared/common/ActionButton";
import { useMockUser } from "@/context/MockUserContext";
import { SHOW_DELIVERY } from "@/lib/features";
import type { Version, VersionSummary } from "@/lib/registry/types";
import type { Deployment } from "./data";
import { ACTIONS, ACTION_ORDER, actionRules, VersionActionDialog, type ActionId } from "./lifecycle";
import { StateBadge } from "./ui";

/** Approve and publish need a look at the definition first, so the menu opens the version instead of acting from the list. */
const REVIEW_FIRST: ActionId[] = ["approve", "publish"];
const MENU_LABEL: Record<ActionId, string> = {
  validate: "Validate…", approve: "Review and approve", publish: "Review and publish", deprecate: "Deprecate…", retire: "Retire…", revoke: "Revoke…",
};

type AnyVersion = Version | VersionSummary;

/**
 * Row actions for one entry in a table, grouped by version (newest first).
 * Shows only what the version's state and the user's roles allow; approving your own version shows disabled with the reason.
 */
export function VersionMenu({ name, versions, deployments = [], onReview }: {
  name: string;
  versions: AnyVersion[];
  /** Where this entry is live, to name the aliases next to each version. */
  deployments?: Deployment[];
  /** Opens the version for review (approve, publish). */
  onReview: (version: AnyVersion, action: ActionId) => void;
}) {
  const { user, allows } = useMockUser();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [target, setTarget] = useState<{ version: AnyVersion; action: ActionId } | null>(null);
  const liveOf = (version: AnyVersion) => deployments.filter((item) => item.version === version.version).map((item) => item.environment.toUpperCase());

  const groups = versions
    .map((version) => {
      const rules = actionRules(version, user.id, allows);
      return { version, rules, actions: ACTION_ORDER.filter((action) => rules[action].show && rules[action].blocked !== "role") };
    })
    .filter((group) => group.actions.length > 0);

  function choose(version: AnyVersion, action: ActionId) {
    setAnchor(null);
    if (REVIEW_FIRST.includes(action)) onReview(version, action);
    else setTarget({ version, action });
  }

  return (
    <>
      <IconAction label={`Actions for ${name}`} tooltip={groups.length ? "Actions" : "No actions your roles allow on these versions"} icon={<MoreHorizontal aria-hidden="true" />}
        disabled={!groups.length} aria-haspopup="menu" aria-expanded={Boolean(anchor)} onClick={(event) => setAnchor(event.currentTarget)} />
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { mt: 0.75, minWidth: 260, maxWidth: 340, borderRadius: "14px", border: "1px solid var(--ix-border)", backgroundImage: "none", boxShadow: "0 4px 10px rgba(15,30,54,0.06), 0 24px 50px -20px rgba(15,30,54,0.35)" } }, list: { dense: true, sx: { py: 0.5 } } }}>
        {groups.flatMap(({ version, rules, actions }, index) => {
          const live = SHOW_DELIVERY ? liveOf(version) : [];
          return [
            ...(index > 0 ? [<Divider key={`${version.versionId}-divider`} sx={{ my: "4px !important" }} />] : []),
            <ListSubheader key={`${version.versionId}-header`} disableSticky sx={{ lineHeight: 1.4, py: 0.75, bgcolor: "transparent" }}>
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[12px] font-bold text-[#0f1e36] dark:text-[#e4eaf3]">{version.version}</span>
                <StateBadge state={version.state} size="sm" />
                {index === 0 && version === versions[0] && <span className="text-[10.5px] text-[#64748b]">latest</span>}
              </span>
              {live.length > 0 && <span className="mt-0.5 block font-mono text-[10.5px] font-semibold text-[#c01048] dark:text-[#fda4af]">live: {live.join(", ")}</span>}
            </ListSubheader>,
            ...actions.map((action) => (
              <MenuItem key={`${version.versionId}-${action}`} disabled={Boolean(rules[action].blocked)} onClick={() => choose(version, action)}
                sx={{ alignItems: "flex-start", gap: 1.25, py: 0.75, ...(action === "revoke" ? { color: "#c01048" } : {}) }}>
                <span aria-hidden="true" className="mt-0.5 [&_svg]:h-3.5 [&_svg]:w-3.5">{ACTIONS[action].icon}</span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium">{MENU_LABEL[action]}</span>
                  {rules[action].blocked === "own" && <span className="block whitespace-normal text-[11px] leading-4 text-[#64748b]">{rules[action].reason}</span>}
                </span>
              </MenuItem>
            )),
          ];
        })}
      </Menu>
      {target && <VersionActionDialog version={target.version} action={target.action} liveIn={liveOf(target.version)} onClose={() => setTarget(null)} />}
    </>
  );
}
