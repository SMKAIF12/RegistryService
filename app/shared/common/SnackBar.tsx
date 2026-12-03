"use client";
import type { ReactNode } from "react";
import { Snackbar, type AlertColor } from "@mui/material";
import ToastSurface, { toastDuration } from "@/app/shared/common/toast/ToastSurface";

interface ReusableSnackbarProps {
  open: boolean;
  message: ReactNode;
  severity?: AlertColor;
  onClose: () => void;
  /** Milliseconds. Errors and warnings stay longer when left out. */
  autoHideDuration?: number;
}

export default function SnackbarPopUp({
  open,
  message,
  severity = "success",
  onClose,
  autoHideDuration = toastDuration(severity),
}: ReusableSnackbarProps) {
  return (
    // The card times itself, and a click elsewhere on the page does not close it before it is read.
    <Snackbar
      open={open}
      anchorOrigin={{ vertical: "top", horizontal: "right" }}
      sx={{ top: { xs: "72px", sm: "80px" }, left: { xs: "16px", sm: "auto" }, right: { xs: "16px", sm: "24px" } }}
    >
      <div>
        <ToastSurface tone={severity} onClose={onClose} duration={open ? autoHideDuration : 0}>
          {message}
        </ToastSurface>
      </div>
    </Snackbar>
  );
}
