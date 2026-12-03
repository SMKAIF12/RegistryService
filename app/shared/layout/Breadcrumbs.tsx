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

    let bestMatch: {
      section?: NavSection;
      child?: NavItem;
      subChild?: NavItem;
      matchLength: number;
    } = { matchLength: 0 };

    for (const section of navSections) {
      if (section.href && (pathname === section.href || pathname.startsWith(section.href + "/"))) {
        if (section.href.length > bestMatch.matchLength) {
          bestMatch = { section, matchLength: section.href.length };
        }
      }

      if (section.children) {
        for (const child of section.children) {
          if (child.href && (pathname === child.href || pathname.startsWith(child.href + "/"))) {
            if (child.href.length > bestMatch.matchLength) {
              bestMatch = { section, child, matchLength: child.href.length };
            }
          }

          if (child.children) {
            for (const subChild of child.children) {
              if (subChild.href && (pathname === subChild.href || pathname.startsWith(subChild.href + "/"))) {
                if (subChild.href.length > bestMatch.matchLength) {
                  bestMatch = { section, child, subChild, matchLength: subChild.href.length };
                }
              }
            }
          }
        }
      }
    }
    if (bestMatch.section) {
      crumbs.push({ label: bestMatch.section.title, href: bestMatch.section.href });
    }
    if (bestMatch.child) {
      crumbs.push({ label: bestMatch.child.label, href: bestMatch.child.href });
    }
    if (bestMatch.subChild) {
      crumbs.push({ label: bestMatch.subChild.label, href: bestMatch.subChild.href });
    }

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
