"use client";

import { Box, Button, Typography } from "@mui/material";
import { CloudOff, RotateCw } from "lucide-react";

export default function LoadErrorState({ title, description, onRetry, retrying = false }: {
  title: string;
  description: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  return (
    <Box aria-busy={retrying} sx={{ display: "flex", flex: 1, flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1.25, minHeight: 240, p: { xs: 3, sm: 4 }, textAlign: "center" }}>
      <Box sx={{ display: "grid", placeItems: "center", width: 52, height: 52, mb: 0.5, borderRadius: "14px", bgcolor: "var(--sidebar, #f7f9fc)", color: "var(--muted-foreground, #64748b)" }}>
        <CloudOff size={25} strokeWidth={1.5} aria-hidden="true" />
      </Box>
      <Typography component="h3" sx={{ m: 0, fontSize: 13, fontWeight: 500, fontFamily: "inherit", color: "var(--foreground, #334155)" }}>{title}</Typography>
      <Typography sx={{ m: 0, maxWidth: 320, fontSize: 12, fontWeight: 400, fontFamily: "inherit", lineHeight: 1.6, color: "var(--muted-foreground, #64748b)" }}>{description}</Typography>
      {onRetry && <Button onClick={onRetry} disabled={retrying} startIcon={<RotateCw size={14} aria-hidden="true" />} sx={{
        mt: 0.25, minHeight: 32, px: 1.5, borderRadius: "7px", textTransform: "none", fontSize: 12, fontWeight: 500, fontFamily: "inherit", color: "#f05742",
        "&:hover": { bgcolor: "var(--agent-hover, rgba(244,81,59,0.05))" },
        "& .MuiButton-startIcon": { animation: retrying ? "loadErrorRetry 1s linear infinite" : "none" },
        "@keyframes loadErrorRetry": { to: { transform: "rotate(360deg)" } },
        "@media (prefers-reduced-motion: reduce)": { "& .MuiButton-startIcon": { animation: "none" } },
      }}>{retrying ? "Retrying..." : "Try again"}</Button>}
    </Box>
  );
}
