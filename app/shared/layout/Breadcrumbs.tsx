"use client";
import React from "react";
import Link from "next/link";
import { Breadcrumbs as MUIBreadcrumbs, Typography } from "@mui/material";
import { ChevronRight } from "lucide-react";

interface NavItem {
  label: string;
  href?: string;
  children?: NavItem[];
}

interface NavSection {
  title: string;
  href?: string;
  children?: NavItem[];
}

interface BreadcrumbsProps {
  pathname: string;
  navSections: NavSection[];
}

export default function Breadcrumbs({
  pathname,
  navSections,
}: Readonly<BreadcrumbsProps>) {
  const buildBreadcrumbs = (): { label: string; href?: string }[] => {
    const crumbs: { label: string; href?: string }[] = [
      { label: "Home", href: "/" },
    ];

    // Deepest nav path (section > item > group > item) whose href matches the page.
    type Crumb = { label: string; href?: string };
    let best: { path: Crumb[]; length: number } = { path: [], length: 0 };
    const matches = (href?: string) => !!href && (pathname === href || pathname.startsWith(href + "/"));
    const visit = (items: NavItem[] | undefined, path: Crumb[]) => {
      items?.forEach((item) => {
        const here = [...path, { label: item.label, href: item.href }];
        if (matches(item.href) && item.href!.length > best.length) best = { path: here, length: item.href!.length };
        visit(item.children, here);
      });
    };
    for (const section of navSections) {
      const root = [{ label: section.title, href: section.href }];
      if (matches(section.href) && section.href!.length > best.length) best = { path: root, length: section.href!.length };
      visit(section.children, root);
    }
    crumbs.push(...best.path);

    return crumbs;
  };

  const crumbs = buildBreadcrumbs();

  return (
    <MUIBreadcrumbs
      aria-label="Breadcrumb"
      separator={<ChevronRight size={12} style={{ opacity: 0.45 }} aria-hidden="true" />}
      sx={{
        px: { xs: "16px", sm: "24px", md: "32px" },
        pt: "18px",
        position: "relative",
        fontSize: 12,
        color: "text.secondary",
        "& .MuiBreadcrumbs-ol": { alignItems: "center" },
        "& .MuiBreadcrumbs-separator": { mx: 0.75 },
        "& a": { color: "inherit", textDecoration: "none", borderRadius: "4px", transition: "color 140ms" },
        "& a:hover": { color: "primary.main" },
      }}
    >
      {crumbs.map((crumb, index) => {
        const isLast = index === crumbs.length - 1;
        if (isLast || !crumb.href) {
          return (
            <Typography key={`${crumb.label}-${index}`} component="span" aria-current={isLast ? "page" : undefined}
              sx={{ fontSize: "inherit", fontWeight: isLast ? 500 : 400, color: isLast ? "text.primary" : "inherit" }}>
              {crumb.label}
            </Typography>
          );
        }
        return <Link key={`${crumb.label}-${index}`} href={crumb.href}>{crumb.label}</Link>;
      })}
    </MUIBreadcrumbs>
  );
}
