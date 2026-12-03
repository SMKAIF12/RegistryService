"use client";
import React from "react";
import Image from "next/image";
import { Box, type SxProps, type Theme } from "@mui/material";

/** Source assets (public/). The full logo is 2065×519; the mark is 62×59. */
const FULL_LOGO = { src: "/inextlabs-logo.png", width: 2065, height: 519 };
const MARK_LOGO = { src: "/inextlabs-head-logo.png", width: 62, height: 59 };

interface BrandLogoProps {
  /** Rendered height in px (width follows the aspect ratio). */
  height?: number;
  /** Load eagerly (above-the-fold usage such as the header or login). */
  priority?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * iNextLabs logo that adapts to the colour mode without touching the DOM.
 *
 * Both treatments are always rendered; CSS keyed off `html[data-theme-mode="dark"]`
 * decides which one is visible. The server render and the first client render are
 * therefore identical (no hydration mismatch), and switching theme needs no re-render.
 *  - light: the full-colour logo image
 *  - dark:  the coral mark + a live-text "iNextLabs" wordmark in the foreground colour
 *    (the image's charcoal wordmark is unreadable on a dark surface)
 */
export default function BrandLogo({ height = 30, priority = false, sx }: Readonly<BrandLogoProps>) {
  const fullWidth = Math.round((height * FULL_LOGO.width) / FULL_LOGO.height);
  const markHeight = Math.round(height * 1.02);
  const markWidth = Math.round((markHeight * MARK_LOGO.width) / MARK_LOGO.height);

  return (
    <Box
      role="img"
      aria-label="iNextLabs"
      sx={[
        {
          display: "inline-flex",
          alignItems: "center",
          height,
          flexShrink: 0,
          lineHeight: 0,
          "& .brand-logo-light": { display: "inline-flex" },
          "& .brand-logo-dark": { display: "none" },
          '[data-theme-mode="dark"] &': {
            "& .brand-logo-light": { display: "none" },
            "& .brand-logo-dark": { display: "inline-flex" },
          },
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      <Box component="span" className="brand-logo-light" aria-hidden>
        <Image
          src={FULL_LOGO.src}
          alt=""
          width={fullWidth}
          height={height}
          priority={priority}
          style={{ width: "auto", height }}
        />
      </Box>
      <Box component="span" className="brand-logo-dark" aria-hidden sx={{ alignItems: "center", gap: `${Math.round(height * 0.22)}px` }}>
        <Image
          src={MARK_LOGO.src}
          alt=""
          width={markWidth}
          height={markHeight}
          priority={priority}
          style={{ width: "auto", height: markHeight }}
        />
        <Box
          component="span"
          sx={{
            color: "var(--ix-text)",
            fontSize: Math.round(height * 0.68),
            fontWeight: 700,
            letterSpacing: "-0.02em",
            lineHeight: 1,
            whiteSpace: "nowrap",
          }}
        >
          iNextLabs
        </Box>
      </Box>
    </Box>
  );
}
