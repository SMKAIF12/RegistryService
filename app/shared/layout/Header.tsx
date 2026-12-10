"use client";
import React from "react";
import {
  AppBar, Toolbar, IconButton, Avatar, Box, ButtonBase, Tooltip, Divider, Typography, Menu, MenuItem, Switch, ListSubheader,
} from "@mui/material";
import { Check, FlaskConical, RotateCcw, ShieldCheck } from "lucide-react";
import { useThemeContext } from "@/context/ThemeContext";
import { useMockUser } from "@/context/MockUserContext";
import { MOCK_USERS } from "@/lib/mockUsers";
import { REGISTRY_MODE, SCOPE } from "@/lib/registry/api";
import { resetDb, updateSettings } from "@/lib/registry/mock/store";
import { toast } from "@/app/shared/common/toast/Toast";
import { AppIcon } from "@/app/shared/icons";
import { ICON_STROKE, iconSize, layout } from "@/app/theme";
import BrandLogo from "@/app/shared/layout/BrandLogo";

function getInitials(name?: string | null): string {
  if (!name?.trim()) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface HeaderProps {
  onMenuClick: () => void;
}

const avatarSx = (size: number) => ({
  width: size, height: size, fontSize: Math.round(size * 0.38), fontWeight: 600, bgcolor: "primary.main", color: "primary.contrastText",
});

const accountItemSx = {
  mx: 1, px: 1.25, py: 0.75, gap: 1.5, minHeight: 46, borderRadius: "12px", fontSize: 13, fontWeight: 500, transition: "background-color 150ms",
  "& .account-tile": { display: "grid", placeItems: "center", width: 34, height: 34, borderRadius: "10px", flexShrink: 0, transition: "transform 180ms", fontSize: 12, fontWeight: 700 },
  "&:hover .account-tile": { transform: "scale(1.06)" },
};

const roleText = (roles: string[]) => roles.filter((role) => role !== "Registry.TenantContext" && role !== "Registry.Read").map((role) => role.replace("Registry.", "")).join(", ") || "Read";

export default function Header({ onMenuClick }: Readonly<HeaderProps>) {
  const { themeMode, toggleTheme } = useThemeContext();
  const { user, setUser, settings } = useMockUser();
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const [mockEl, setMockEl] = React.useState<null | HTMLElement>(null);
  const menuOpen = Boolean(anchorEl);
  const isDark = themeMode === "dark";
  const userInitials = getInitials(user.name);

  return (
    <AppBar position="fixed" color="default" elevation={0}
      sx={{ backgroundColor: "var(--ix-surface)", backdropFilter: "saturate(180%) blur(8px)", borderBottom: "1px solid var(--ix-border)", height: layout.headerHeight, zIndex: (t) => t.zIndex.drawer + 1, width: "100%", color: "text.primary" }}>
      <Toolbar sx={{ height: layout.headerHeight, minHeight: `${layout.headerHeight}px !important`, px: { xs: 1.5, sm: 2.5 }, gap: 1 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexGrow: 1, minWidth: 0 }}>
          <IconButton onClick={onMenuClick} aria-label="Open navigation" sx={{ display: "none", "@media (max-width: 767.95px)": { display: "inline-flex" } }}>
            <AppIcon.Menu size={iconSize.xl} strokeWidth={ICON_STROKE} />
          </IconButton>
          <BrandLogo height={28} priority />
          <Divider orientation="vertical" flexItem sx={{ height: 22, alignSelf: "center", mx: 0.5, display: "none", "@media (min-width: 768px)": { display: "flex" } }} />
          <Typography component="span" sx={{ fontSize: 14, fontWeight: 600, letterSpacing: "-0.01em", color: "text.primary", whiteSpace: "nowrap", display: "none", "@media (min-width: 768px)": { display: "block" } }}>
            Management Portal
          </Typography>
          {/* Scope every Registry call runs in: client > product line > namespace. */}
          <Tooltip title="Registry scope: client / product line / namespace">
            <Box component="span" sx={{ display: "none", "@media (min-width: 1024px)": { display: "inline-flex" }, alignItems: "center", gap: 0.75, ml: 1, px: 1.25, py: 0.5, borderRadius: 99, border: "1px solid var(--ix-border)", fontSize: 12, color: "text.secondary", fontFamily: "var(--ix-font-mono)" }}>
              {SCOPE.clientId} / {SCOPE.productLine} / {SCOPE.namespace}
            </Box>
          </Tooltip>
          {REGISTRY_MODE === "mock" && (
            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 1, py: "2px", borderRadius: 99, fontSize: 11, fontWeight: 600, color: isDark ? "#fcd34d" : "#b54708", bgcolor: isDark ? "#2d2210" : "#fffaeb", border: "1px solid", borderColor: isDark ? "#5c4416" : "#fedf89" }}>
              <FlaskConical size={12} aria-hidden="true" /> Mock data
            </Box>
          )}
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          {REGISTRY_MODE === "mock" && (
            <Tooltip title="Mock settings">
              <IconButton aria-label="Mock settings" onClick={(event) => setMockEl(event.currentTarget)}>
                <FlaskConical size={iconSize.lg} strokeWidth={ICON_STROKE} />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title={isDark ? "Switch to light mode" : "Switch to dark mode"}>
            <IconButton onClick={toggleTheme} aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}>
              {isDark ? <AppIcon.ThemeLight size={iconSize.lg} strokeWidth={ICON_STROKE} /> : <AppIcon.ThemeDark size={iconSize.lg} strokeWidth={ICON_STROKE} />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Notifications">
            <IconButton aria-label="Notifications"><AppIcon.Notifications size={iconSize.lg} strokeWidth={ICON_STROKE} /></IconButton>
          </Tooltip>

          <Divider orientation="vertical" flexItem sx={{ height: 22, alignSelf: "center", mx: 1 }} />

          <ButtonBase onClick={(event) => setAnchorEl(event.currentTarget)} aria-haspopup="menu" aria-expanded={menuOpen} aria-label={`Acting as ${user.name}. Change user`}
            sx={{ display: "flex", alignItems: "center", gap: 1, borderRadius: "10px", py: 0.5, pl: 0.5, pr: { xs: 0.5, md: 1 }, transition: "background-color 140ms", "&:hover": { backgroundColor: "action.hover" }, "&.Mui-focusVisible": { boxShadow: "0 0 0 3px var(--ix-focus-ring)" } }}>
            <Avatar sx={avatarSx(32)}>{userInitials}</Avatar>
            <Box sx={{ display: "none", textAlign: "left", "@media (min-width: 768px)": { display: "block" } }}>
              <Typography sx={{ fontSize: 13, fontWeight: 600, color: "text.primary", lineHeight: 1.3 }}>{user.name}</Typography>
              <Typography sx={{ fontSize: 12, color: "text.secondary", lineHeight: 1.3 }}>{user.title}</Typography>
            </Box>
            <Box sx={{ display: "none", "@media (min-width: 768px)": { display: "flex" }, color: "text.secondary", transform: menuOpen ? "rotate(180deg)" : "none", transition: "transform 200ms" }}>
              <AppIcon.ChevronDown size={iconSize.sm} strokeWidth={ICON_STROKE} />
            </Box>
          </ButtonBase>

          {/* Acting as: one sample user per Registry role. */}
          <Menu anchorEl={anchorEl} open={menuOpen} onClose={() => setAnchorEl(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{ paper: { sx: { mt: 1.25, width: 320, maxWidth: "calc(100vw - 24px)", borderRadius: "18px", overflow: "hidden", border: "1px solid var(--ix-border)", backgroundImage: "none", boxShadow: "0 4px 10px rgba(15,30,54,0.06), 0 30px 60px -20px rgba(15,30,54,0.4)" } }, list: { sx: { p: 0, pb: 1 } } }}>
            <Box component="li" role="presentation" sx={{ listStyle: "none" }}>
              <Box aria-hidden="true" sx={{ position: "relative", height: 60, overflow: "hidden", background: "linear-gradient(120deg, #ff8a70, #f4513b)" }}>
                <Box sx={{ position: "absolute", right: -20, top: -44, width: 120, height: 120, borderRadius: "50%", bgcolor: "rgba(255,255,255,0.15)" }} />
              </Box>
              <Box sx={{ px: 2.25, mt: "-26px", pb: 1.5, position: "relative" }}>
                <Avatar sx={{ ...avatarSx(52), borderRadius: "16px", background: "linear-gradient(140deg, #ff8a70, #d63d28)", color: "#fff", border: "3px solid", borderColor: "background.paper" }}>{userInitials}</Avatar>
                <Typography className="mp-display" sx={{ mt: 1, fontSize: 16, fontWeight: 700 }}>{user.name}</Typography>
                <Typography sx={{ fontSize: 12, color: "text.secondary" }} noWrap>{user.title}</Typography>
                <Typography sx={{ mt: 0.5, fontSize: 11, color: "text.secondary" }}>Roles: {roleText(user.roles)}</Typography>
              </Box>
            </Box>
            <Divider sx={{ mb: 1, mt: "0 !important" }} />
            <ListSubheader sx={{ lineHeight: "26px", fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ix-text-muted)", bgcolor: "transparent", px: 2.25 }}>
              Act as
            </ListSubheader>
            {MOCK_USERS.map((item) => (
              <MenuItem key={item.id} selected={item.id === user.id} onClick={() => { setUser(item.id); setAnchorEl(null); toast.info(`Now acting as ${item.name} (${item.title})`); }} sx={accountItemSx}>
                <Box className="account-tile" aria-hidden="true" sx={{ bgcolor: item.id === user.id ? "var(--ix-primary-soft)" : "action.hover", color: item.id === user.id ? "var(--ix-primary)" : "text.secondary" }}>
                  {getInitials(item.name)}
                </Box>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{item.name}</Typography>
                  <Typography sx={{ fontSize: 11, color: "text.secondary" }} noWrap>{item.title} · {roleText(item.roles)}</Typography>
                </Box>
                {item.id === user.id && <Check size={15} aria-hidden="true" />}
              </MenuItem>
            ))}
          </Menu>

          {/* Mock-only switches. */}
          <Menu anchorEl={mockEl} open={Boolean(mockEl)} onClose={() => setMockEl(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{ paper: { sx: { mt: 1.25, width: 330, borderRadius: "16px", border: "1px solid var(--ix-border)", backgroundImage: "none" } } }}>
            <ListSubheader sx={{ lineHeight: "32px", fontSize: 12, fontWeight: 700, color: "text.primary", bgcolor: "transparent" }}>Mock settings</ListSubheader>
            <MenuItem onClick={() => updateSettings({ enforceRoles: !settings.enforceRoles })} sx={{ gap: 1.25, alignItems: "flex-start", whiteSpace: "normal" }}>
              <ShieldCheck size={16} style={{ marginTop: 3 }} aria-hidden="true" />
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>Enforce roles</Typography>
                <Typography sx={{ fontSize: 11, color: "text.secondary" }}>The dev service runs with ENFORCE_ROLES=false. Turn on to see 403s and hidden buttons.</Typography>
              </Box>
              <Switch size="small" checked={settings.enforceRoles} tabIndex={-1} />
            </MenuItem>
            <Divider />
            <MenuItem onClick={() => { resetDb(); setMockEl(null); toast.success("Mock data reset to the seed"); }} sx={{ gap: 1.25, color: "error.main" }}>
              <RotateCcw size={16} aria-hidden="true" /> Reset mock data
            </MenuItem>
          </Menu>
        </Box>
      </Toolbar>
    </AppBar>
  );
}
