"use client";
import React, { useState } from "react";
import { usePathname } from "next/navigation";
import { Box } from "@mui/material";
import { keyframes } from "@emotion/react";
import Header from "@/app/shared/layout/Header";
import Sidebar, { navSections } from "@/app/shared/layout/Sidebar";
import Breadcrumbs from "@/app/shared/layout/Breadcrumbs";
import { layout, motion } from "@/app/theme";

const pageEnter = keyframes`
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: none; }
`;

export default function PortalLayout({
  children,
  showBreadcrumbs = true,
}: Readonly<{ children: React.ReactNode; showBreadcrumbs?: boolean }>) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close the mobile drawer whenever the route changes (render-time state adjustment).
  const [drawerPath, setDrawerPath] = useState(pathname);
  if (drawerPath !== pathname) {
    setDrawerPath(pathname);
    setMobileOpen(false);
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh", backgroundColor: "var(--ix-bg)" }}>
      <Header onMenuClick={() => setMobileOpen((open) => !open)} />
      {/* The rail is always collapsed in the layout and opens over the page on hover, so content never shifts. */}
      <Sidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />
      <Box
        component="main"
        id="main-content"
        className="mp-canvas"
        sx={{
          marginTop: `${layout.headerHeight}px`,
          marginLeft: 0,
          "@media (min-width:768px)": { marginLeft: `${layout.sidebarCollapsed}px` },
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          minHeight: `calc(100vh - ${layout.headerHeight}px)`,
        }}
      >
        {showBreadcrumbs && <Breadcrumbs pathname={pathname ?? ""} navSections={navSections} />}
        {/* Keyed by route for a subtle enter animation; fill-mode "backwards" leaves no lingering transform. */}
        <Box
          key={pathname}
          sx={{
            flex: 1,
            minWidth: 0,
            animation: `${pageEnter} ${motion.duration.slow}ms ${motion.easing.emphasized} backwards`,
          }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
}
