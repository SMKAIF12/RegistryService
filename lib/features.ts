/**
 * Shows the Delivery module (Releases and Environments) and the release links on agent pages.
 * Set to false to hide it again; the pages under /registry/releases and /registry/environments stay.
 */
export const SHOW_DELIVERY = true;

/** The separate Revoke (emergency stop) page (/registry/emergency), its sidebar item and the links to it from revoke dialogs. */
export const SHOW_EMERGENCY_STOP = false;

/**
 * The separate Environments page (/registry/environments) and its sidebar item. Hidden: what is live in each
 * environment, with Move, Roll back and History, is shown at the top of the Releases page instead
 * (components/registry/LiveAliases.tsx). The page still exists; set true to show it again.
 */
export const SHOW_ENVIRONMENTS_PAGE = false;

/**
 * Pool policies: the sidebar entry (Agent Registry > Components > Pool policies) and the "Pool policy" choice
 * in the release wizard. Hidden: pool policies are optional (nothing references them, no release needs one).
 * The page (/registry/components/pool-policies) still works, so links from existing releases still open; set true to show it again.
 */
export const SHOW_POOL_POLICIES = false;

/**
 * The per-row lifecycle actions menu (⋯) on the Agents and Components tables. Hidden: the Emergency stop
 * page was preferred. The menu (components/registry/VersionMenu.tsx) still exists; set true to show it again.
 */
export const SHOW_ROW_ACTIONS_MENU = false;
