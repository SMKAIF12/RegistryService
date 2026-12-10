"use client";
import React, { useState, useCallback, useId } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Box,
  ButtonBase,
  Collapse,
  Backdrop,
  ListSubheader,
  Menu,
  MenuItem,
  Typography,
} from "@mui/material";
import {
  Activity, BarChart3, Bell, BookOpen, Bot, Boxes, BrainCircuit, Cpu, Database, Eraser, Handshake, HeartPulse, KeyRound,
  Layers, LayoutDashboard, ListTodo, Network, Package, ShieldAlert, ShieldCheck, UserCheck, Users,
} from "lucide-react";
import { VISIBLE_COMPONENT_KINDS, KIND_ICON, KIND_PLURAL, componentHref } from "@/components/registry/componentKinds";
import { useMockUser } from "@/context/MockUserContext";
import { useMyTasks } from "@/components/registry/tasks";
import { SHOW_DELIVERY, SHOW_EMERGENCY_STOP, SHOW_ENVIRONMENTS_PAGE } from "@/lib/features";
type Permission = string;
import { AppIcon, NamedIcon } from "@/app/shared/icons";
import { ICON_STROKE, iconSize, layout, motion } from "@/app/theme";

const DESKTOP = "@media (min-width:768px)";
const MOBILE = "@media (max-width:767.95px)";
const ROW_HEIGHT = 38;
/** Constant left inset so icons never move when the rail expands/collapses (icon centre = rail centre when collapsed). */
const ROW_INSET_X = 10;
const ICON_PAD_LEFT = (layout.sidebarCollapsed - ROW_INSET_X * 2 - iconSize.lg) / 2;

const sectionIcon = (Icon: React.ElementType) => <Icon size={iconSize.lg} strokeWidth={ICON_STROKE} />;
const itemIcon = (Icon: React.ElementType) => <Icon size={iconSize.md} strokeWidth={ICON_STROKE} />;

interface NavItem {
  label: string;
  href?: string;
  icon?: React.ReactNode;
  requiredPermission?: Permission | Permission[];
  children?: NavItem[];
}

interface NavSection {
  title: string;
  href?: string;
  icon: React.ReactNode;
  children?: NavItem[];
  requiredPermission?: Permission | Permission[];
}

/**
 * The portal's sidebar (copied from the Management Portal), with "AI Workspace" replaced by "Agent Registry".
 * Only Agent Registry is built in this mock; every other entry opens a placeholder page (app/[...slug]/page.tsx).
 * Agent Registry holds a "Components" group, so the sidebar nests three levels (Platform > Agent Registry > Components > Tools).
 */
const agentRegistry: NavItem = {
  label: "Agent Registry",
  icon: itemIcon(BrainCircuit),
  children: [
    { label: "My tasks", href: "/registry/tasks", icon: itemIcon(ListTodo) },
    { label: "Agents", href: "/registry/agents", icon: itemIcon(Bot) },
    {
      label: "Components",
      icon: itemIcon(Boxes),
      children: VISIBLE_COMPONENT_KINDS.map((kind) => ({ label: KIND_PLURAL[kind], href: componentHref(kind), icon: itemIcon(KIND_ICON[kind]) })),
    },
    ...(SHOW_DELIVERY ? [{ label: "Releases", href: "/registry/releases", icon: itemIcon(Package) }] : []),
    ...(SHOW_DELIVERY && SHOW_ENVIRONMENTS_PAGE ? [{ label: "Environments", href: "/registry/environments", icon: itemIcon(Layers) }] : []),
    ...(SHOW_EMERGENCY_STOP ? [{ label: "Revoke", href: "/registry/emergency", icon: itemIcon(ShieldAlert) }] : []),
    { label: "Audit & Changes", href: "/registry/audit", icon: itemIcon(Activity) },
  ],
};

export const navSections: NavSection[] = [
  {
    title: "Dashboard",
    icon: sectionIcon(LayoutDashboard),
    children: [
      { label: "Usage Dashboard", href: "/dashboard/usage", icon: itemIcon(BarChart3) },
      { label: "Health & Alerts", href: "/dashboard/services-health", icon: itemIcon(HeartPulse) },
      { label: "Subscription Alerts", href: "/dashboard/subscription-alerts", icon: itemIcon(Bell) },
    ],
  },
  {
    title: "Platform",
    icon: sectionIcon(Network),
    children: [
      { label: "Client Account", href: "/platform/client-account", icon: itemIcon(UserCheck) },
      { label: "Client Teams", href: "/platform/client-teams", icon: itemIcon(Users) },
      { label: "Partners", href: "/platform/partners", icon: itemIcon(Handshake) },
      { label: "AI Resource Catalog", href: "/platform/ai-resource-catalog", icon: itemIcon(Cpu) },
      { label: "Infra Resources", href: "/platform/infra-resources", icon: itemIcon(Database) },
      {
        label: "Access Management",
        icon: itemIcon(ShieldCheck),
        children: [
          { label: "Permissions", href: "/platform/access-management/permissions", icon: itemIcon(KeyRound) },
          { label: "Roles", href: "/platform/access-management/roles", icon: itemIcon(Users) },
          { label: "Role Assignments", href: "/platform/access-management/role-assignments", icon: itemIcon(UserCheck) },
          { label: "Teams", href: "/platform/access-management/teams", icon: itemIcon(Users) },
          { label: "SoD Rules", href: "/platform/access-management/sod-rules", icon: itemIcon(ShieldAlert) },
        ],
      },
      { label: "Knowledge Base", href: "/platform/knowledge-base", icon: itemIcon(BookOpen) },
      { label: "Bots", href: "/platform/bots", icon: itemIcon(Bot) },
      agentRegistry,
    ],
  },
  {
    title: "Engage AI",
    icon: sectionIcon(NamedIcon["product.engage"]),
    children: [
      { label: "Knowledge Area", href: "/products/engage-ai/knowledge-area", icon: itemIcon(BookOpen) },
      { label: "Activity Log", href: "/products/engage-ai/activity-log", icon: itemIcon(Activity) },
      { label: "Clear Cache", href: "/products/engage-ai/clear-cache", icon: itemIcon(Eraser) },
    ],
  },
  {
    title: "Docs AI",
    icon: sectionIcon(NamedIcon["product.docs"]),
    children: [{ label: "Agents", href: "/products/docs-ai/agents", icon: itemIcon(Bot) }],
  },
  {
    title: "Insights AI",
    icon: sectionIcon(NamedIcon["product.insights"]),
    children: [{ label: "Agents", href: "/products/insights-ai/agents", icon: itemIcon(Bot) }],
  },
  {
    title: "Activity Logs",
    href: "/activity-logs",
    icon: sectionIcon(Activity),
  },
];

interface SidebarProps {
  mobileOpen: boolean;
  onMobileClose: () => void;
  /** Optional: notified when the rail opens/closes on hover or focus. */
  onExpandChange?: (expanded: boolean) => void;
  /** Force the rail open (desktop). Normally the rail is collapsed and opens on hover/focus. */
  pinned?: boolean;
}

/* ── Shared row styling ─────────────────────────────────────────────────── */

const transitionFor = (props: string[]) =>
  props.map((p) => `${p} ${motion.duration.base}ms ${motion.easing.standard}`).join(", ");

type Depth = 0 | 1 | 2 | 3;
const INDENT: Record<Depth, string> = { 0: `${ICON_PAD_LEFT}px`, 1: "34px", 2: "50px", 3: "66px" };

const rowSx = (active: boolean, depth: Depth) => ({
  position: "relative" as const,
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-start",
  gap: "12px",
  width: `calc(100% - ${ROW_INSET_X * 2}px)`,
  mx: `${ROW_INSET_X}px`,
  minHeight: depth === 0 ? ROW_HEIGHT : 34,
  pl: INDENT[depth],
  pr: "10px",
  borderRadius: "8px",
  textAlign: "left" as const,
  color: active ? "var(--ix-primary-text)" : "var(--ix-text-secondary)",
  backgroundColor: active ? "var(--ix-primary-soft)" : "transparent",
  textDecoration: "none",
  transition: transitionFor(["background-color", "color", "box-shadow"]),
  "&:hover": {
    backgroundColor: active ? "var(--ix-primary-soft-hover)" : "var(--ix-surface-hover)",
    color: active ? "var(--ix-primary-text)" : "var(--ix-text)",
  },
  "&.Mui-focusVisible": { boxShadow: "inset 0 0 0 2px var(--ix-focus-ring)" },
  "& .nav-icon": { display: "flex", flexShrink: 0, color: active ? "var(--ix-primary)" : "inherit" },
  // left indicator for the active leaf item
  "&::before": {
    content: '""',
    position: "absolute",
    left: -ROW_INSET_X,
    top: 8,
    bottom: 8,
    width: 3,
    borderRadius: "0 3px 3px 0",
    backgroundColor: "var(--ix-primary)",
    opacity: active ? 1 : 0,
    transform: active ? "scaleY(1)" : "scaleY(0.4)",
    transition: transitionFor(["opacity", "transform"]),
  },
});

const labelSx = (expanded: boolean, depth: Depth, active: boolean) => ({
  flex: 1,
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap" as const,
  fontSize: 13,
  fontWeight: depth === 0 ? 600 : active ? 600 : 500,
  lineHeight: 1.3,
  color: "inherit",
  opacity: expanded ? 1 : 0,
  transform: expanded ? "translateX(0)" : "translateX(-4px)",
  transition: transitionFor(["opacity", "transform"]),
});

const chevronSx = (expanded: boolean, open: boolean) => ({
  display: "flex",
  flexShrink: 0,
  color: "var(--ix-text-muted)",
  opacity: expanded ? 1 : 0,
  transform: open ? "rotate(0deg)" : "rotate(-90deg)",
  transition: transitionFor(["opacity", "transform"]),
});

/* ── Component ──────────────────────────────────────────────────────────── */

export default function Sidebar({
  mobileOpen,
  onMobileClose,
  onExpandChange,
  pinned = false,
}: Readonly<SidebarProps>) {
  const pathname = usePathname() ?? "";
  // Count of things the signed-in user can act on now, shown next to "My tasks".
  const { user, allows } = useMockUser();
  const { count: taskCount } = useMyTasks(user, allows);
  const idPrefix = useId();

  // The desktop rail is collapsed by default and opens over the page on hover or keyboard focus.
  const [hovered, setHovered] = useState(false);
  const setOpenOnDesktop = useCallback(
    (open: boolean) => {
      setHovered(open);
      onExpandChange?.(open);
    },
    [onExpandChange],
  );
  const expanded = pinned || hovered || mobileOpen;

  const isActive = useCallback(
    (href: string) => pathname === href || pathname.startsWith(href + "/"),
    [pathname],
  );

  /** The best-matching item at any depth below these children (so a nested group knows it holds the page). */
  const getActiveChild = useCallback(
    (children?: NavItem[]): NavItem | null => {
      if (!children) return null;
      return children.reduce((best, current) => {
        const candidate = current.href && (pathname === current.href || pathname.startsWith(current.href + "/")) ? current : getActiveChild(current.children);
        if (candidate?.href && (!best?.href || candidate.href.length > best.href.length)) return candidate;
        return best;
      }, null as NavItem | null);
    },
    [pathname],
  );

  /** Deepest matching leaf across all sections, so only one item is ever highlighted. */
  const activeHref = React.useMemo(() => {
    let best = "";
    const visit = (items?: NavItem[]) =>
      items?.forEach((item) => {
        if (item.href && isActive(item.href) && item.href.length > best.length) best = item.href;
        visit(item.children);
      });
    navSections.forEach((section) => {
      if (section.href && isActive(section.href) && section.href.length > best.length) best = section.href;
      visit(section.children);
    });
    return best;
  }, [isActive]);

  /** Sections / groups containing the current page — open by default. */
  const autoOpen = React.useMemo(() => {
    const next: Record<string, boolean> = {};
    navSections.forEach((section) => {
      let sectionActive = !!(section.href && isActive(section.href));
      const visit = (item: NavItem) => {
        if (item.href && isActive(item.href)) sectionActive = true;
        if (item.children && getActiveChild(item.children)) {
          sectionActive = true;
          next[item.label] = true;
          item.children.forEach(visit);
        }
      };
      section.children?.forEach(visit);
      if (sectionActive) next[section.title] = true;
    });
    return next;
  }, [isActive, getActiveChild]);

  // Explicit user toggles override the default. On navigation, overrides for sections that now
  // contain the current page are dropped so the active section always opens (render-time reset).
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [togglesPath, setTogglesPath] = useState(pathname);
  if (togglesPath !== pathname) {
    setTogglesPath(pathname);
    setToggled((prev) => {
      const next = { ...prev };
      Object.keys(autoOpen).forEach((key) => delete next[key]);
      return next;
    });
  }
  const isOpen = (key: string) => toggled[key] ?? !!autoOpen[key];

  // Collapsed-rail flyout (section → its links); never shown while the rail is expanded.
  const [flyoutState, setFlyout] = useState<{ anchor: HTMLElement; section: NavSection } | null>(null);
  const flyout = expanded ? null : flyoutState;

  // The mock has no session; every item is shown. Role rules apply on the pages instead.
  const hasRequiredPermission = (_required: Permission | Permission[] | undefined): boolean => true;

  const filteredNavSections = navSections
    .map((section) => {
      if (section.children) {
        const filteredChildren = section.children
          .map((item) => {
            if (item.children) {
              const filteredSub = item.children.filter((sub) => hasRequiredPermission(sub.requiredPermission));
              if (filteredSub.length === 0 && !hasRequiredPermission(item.requiredPermission)) return null;
              return { ...item, children: filteredSub };
            }
            return hasRequiredPermission(item.requiredPermission) ? item : null;
          })
          .filter(Boolean) as NavItem[];

        if (filteredChildren.length === 0) return null;
        return { ...section, children: filteredChildren };
      }
      return hasRequiredPermission(section.requiredPermission) ? section : null;
    })
    .filter((section): section is NavSection => section !== null);

  const toggleOpen = (key: string) =>
    setToggled((prev) => ({ ...prev, [key]: !(prev[key] ?? !!autoOpen[key]) }));

  const isSectionActive = (section: NavSection): boolean => {
    if (section.href) return isActive(section.href);
    return (
      section.children?.some((item) => (item.href && isActive(item.href)) || !!(item.children && getActiveChild(item.children))) ?? false
    );
  };

  const handleItemClick = () => {
    if (mobileOpen) onMobileClose();
    setFlyout(null);
  };

  // The rail opens on hover and shows its labels, so it needs no tooltips. (They used to get stuck open,
  // because expanding the rail removed the listeners that close them.)
  const withRailTooltip = (title: string, node: React.ReactElement) => <React.Fragment key={title}>{node}</React.Fragment>;

  /* ── Rows ── */

  const renderLeaf = (item: NavItem, depth: Depth) => {
    const active = item.href === activeHref;
    return (
      <ButtonBase
        key={item.label}
        component={Link}
        href={item.href!}
        onClick={handleItemClick}
        aria-current={active ? "page" : undefined}
        tabIndex={expanded ? 0 : -1}
        sx={rowSx(active, depth)}
      >
        {item.icon && <Box className="nav-icon">{item.icon}</Box>}
        <Typography component="span" sx={labelSx(expanded, depth, active)}>
          {item.label}
        </Typography>
        {item.href === "/registry/tasks" && taskCount > 0 && (
          <Box component="span" aria-label={`${taskCount} tasks`} sx={{ minWidth: 20, height: 20, px: 0.75, borderRadius: 99, display: "grid", placeItems: "center", fontSize: 11, fontWeight: 700, bgcolor: "var(--ix-primary)", color: "#fff", opacity: expanded ? 1 : 0 }}>{taskCount}</Box>
        )}
      </ButtonBase>
    );
  };

  const renderGroupItem = (item: NavItem, depth: Depth = 1): React.ReactNode => {
    const open = isOpen(item.label);
    const regionId = `${idPrefix}-${item.label.replace(/\s+/g, "-")}`;
    const groupActive = !!getActiveChild(item.children);
    return (
      <React.Fragment key={item.label}>
        <ButtonBase
          onClick={() => toggleOpen(item.label)}
          aria-expanded={open}
          aria-controls={regionId}
          tabIndex={expanded ? 0 : -1}
          sx={{ ...rowSx(false, depth), ...(groupActive && { color: "var(--ix-text)" }) }}
        >
          {item.icon && <Box className="nav-icon">{item.icon}</Box>}
          <Typography component="span" sx={labelSx(expanded, depth, groupActive)}>
            {item.label}
          </Typography>
          <Box sx={chevronSx(expanded, open)}>
            <AppIcon.ChevronDown size={iconSize.sm} strokeWidth={ICON_STROKE} />
          </Box>
        </ButtonBase>
        <Collapse in={expanded && open} timeout="auto" id={regionId}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: "2px", pt: "2px" }}>
            {item.children!.map((sub) => {
              const next = Math.min(depth + 1, 3) as Depth;
              return sub.children?.length ? renderGroupItem(sub, next) : renderLeaf(sub, next);
            })}
          </Box>
        </Collapse>
      </React.Fragment>
    );
  };

  const renderSection = (section: NavSection) => {
    const sectionActive = isSectionActive(section);

    if (!section.children) {
      const active = section.href === activeHref;
      return withRailTooltip(
        section.title,
        <ButtonBase
          component={Link}
          href={section.href!}
          onClick={handleItemClick}
          aria-current={active ? "page" : undefined}
          aria-label={expanded ? undefined : section.title}
          sx={rowSx(active, 0)}
        >
          <Box className="nav-icon">{section.icon}</Box>
          <Typography component="span" sx={labelSx(expanded, 0, active)}>
            {section.title}
          </Typography>
        </ButtonBase>,
      );
    }

    const open = isOpen(section.title);
    const regionId = `${idPrefix}-${section.title.replace(/\s+/g, "-")}`;
    const header = (
      <ButtonBase
        onClick={(event) => {
          if (expanded) toggleOpen(section.title);
          else setFlyout({ anchor: event.currentTarget, section });
        }}
        aria-expanded={expanded ? open : flyout?.section.title === section.title}
        aria-controls={expanded ? regionId : undefined}
        aria-haspopup={expanded ? undefined : "menu"}
        aria-label={expanded ? undefined : section.title}
        sx={{
          ...rowSx(false, 0),
          color: sectionActive ? "var(--ix-text)" : "var(--ix-text-secondary)",
          "& .nav-icon": {
            display: "flex",
            flexShrink: 0,
            color: sectionActive ? "var(--ix-primary)" : "inherit",
          },
          // collapsed rail: show the active section as a tinted tile
          ...(!expanded && sectionActive && { backgroundColor: "var(--ix-primary-soft)" }),
        }}
      >
        <Box className="nav-icon">{section.icon}</Box>
        <Typography component="span" sx={labelSx(expanded, 0, sectionActive)}>
          {section.title}
        </Typography>
        <Box sx={chevronSx(expanded, open)}>
          <AppIcon.ChevronDown size={iconSize.sm} strokeWidth={ICON_STROKE} />
        </Box>
      </ButtonBase>
    );

    return (
      <Box key={section.title} sx={{ display: "flex", flexDirection: "column" }}>
        {withRailTooltip(section.title, header)}
        <Collapse in={expanded && open} timeout="auto" id={regionId}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: "2px", pt: "2px", pb: "4px" }}>
            {section.children.map((item) => (item.children?.length ? renderGroupItem(item) : renderLeaf(item, 1)))}
          </Box>
        </Collapse>
      </Box>
    );
  };

  /* ── Flyout (collapsed rail) ── */

  const flyoutSection = flyout?.section;
  const flyoutItems: React.ReactNode[] = [];
  const pushFlyout = (item: NavItem) => {
    if (item.children?.length) {
      flyoutItems.push(
        <ListSubheader
          key={`${item.label}-header`}
          sx={{ lineHeight: "28px", fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ix-text-muted)", bgcolor: "transparent", px: 1.25, mt: 0.5 }}
        >
          {item.label}
        </ListSubheader>,
      );
      item.children.forEach(pushFlyout);
    } else {
      flyoutItems.push(renderFlyoutItem(item));
    }
  };
  flyoutSection?.children?.forEach(pushFlyout);

  function renderFlyoutItem(item: NavItem) {
    const active = item.href === activeHref;
    return (
      <MenuItem
        key={item.href ?? item.label}
        component={Link}
        href={item.href!}
        selected={active}
        onClick={handleItemClick}
        sx={{ "& svg, & > span": { color: active ? "var(--ix-primary)" : "var(--ix-text-muted)" } }}
      >
        {item.icon}
        {item.label}
      </MenuItem>
    );
  }

  /* ── Render ── */

  const railWidth = pinned || hovered ? layout.sidebarExpanded : layout.sidebarCollapsed;

  return (
    <>
      <Box
        component="nav"
        aria-label="Main navigation"
        data-expanded={expanded ? "true" : "false"}
        onMouseEnter={() => setOpenOnDesktop(true)}
        onMouseLeave={() => {
          // keep the rail open while its flyout/menu is up
          if (!flyout) setOpenOnDesktop(false);
        }}
        onFocus={() => setOpenOnDesktop(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpenOnDesktop(false);
        }}
        sx={{
          position: "fixed",
          top: layout.headerHeight,
          left: 0,
          bottom: 0,
          display: "flex",
          flexDirection: "column",
          backgroundColor: "var(--ix-sidebar)",
          borderRight: "1px solid var(--ix-border)",
          overflow: "hidden",
          [DESKTOP]: {
            width: railWidth,
            zIndex: (t) => t.zIndex.drawer,
            transition: transitionFor(["width", "box-shadow"]),
            // opens over the page, so give it a soft edge while expanded
            boxShadow: hovered || pinned ? "var(--ix-shadow-overlay)" : "none",
          },
          [MOBILE]: {
            width: layout.sidebarExpanded,
            maxWidth: "85vw",
            zIndex: (t) => t.zIndex.drawer + 2,
            boxShadow: "var(--ix-shadow-overlay)",
            transform: mobileOpen ? "translateX(0)" : "translateX(-100%)",
            visibility: mobileOpen ? "visible" : "hidden",
            transition: `${transitionFor(["transform"])}, visibility 0s linear ${mobileOpen ? "0s" : `${motion.duration.base}ms`}`,
          },
        }}
      >
        <Box
          sx={{
            flex: 1,
            overflowY: "auto",
            overflowX: "hidden",
            py: 1.5,
            display: "flex",
            flexDirection: "column",
            gap: "2px",
            // slim 4px scrollbar (scrollbar-width must be auto for the webkit pseudo-elements to apply)
            scrollbarWidth: "auto",
            "&::-webkit-scrollbar": { width: 4 },
            "&::-webkit-scrollbar-track": { background: "transparent" },
            "&::-webkit-scrollbar-thumb": { background: "var(--ix-border-strong)", borderRadius: 4, border: 0 },
            "&::-webkit-scrollbar-thumb:hover": { background: "var(--ix-text-muted)" },
          }}
        >
          {filteredNavSections.map((section) => (
            <React.Fragment key={section.title}>{renderSection(section)}</React.Fragment>
          ))}
        </Box>

      </Box>

      <Menu
        open={!!flyout}
        anchorEl={flyout?.anchor}
        onClose={() => setFlyout(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: { ml: 1.25, minWidth: 220 } } }}
      >
        <ListSubheader
          sx={{ lineHeight: "30px", fontSize: 12, fontWeight: 600, color: "var(--ix-text)", bgcolor: "transparent", px: 1.25 }}
        >
          {flyoutSection?.title}
        </ListSubheader>
        {flyoutItems}
      </Menu>

      <Backdrop
        open={mobileOpen}
        onClick={onMobileClose}
        sx={{ zIndex: (t) => t.zIndex.drawer + 1, [DESKTOP]: { display: "none" } }}
      />
    </>
  );
}
