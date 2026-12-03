"use client";

import { Children, type ReactNode } from "react";
import { Tooltip, Typography, type SxProps, type Theme } from "@mui/material";
import { CircleHelp } from "lucide-react";
import { FIELD_LABEL_SX } from "@/app/constants";

/** Marks a required field, in the brand colour. */
export function RequiredMark() {
  return (
    <span className="text-[#e0432d] dark:text-[#ff7a66]">
      {" "}<span aria-hidden="true">*</span><span className="sr-only">(required)</span>
    </span>
  );
}

/** "Name *" becomes the label and a coloured mark. Other content is returned as it is. */
export function withRequiredMark(content: ReactNode): ReactNode {
  const parts = Children.toArray(content);
  if (!parts.length || !parts.every((part) => typeof part === "string" || typeof part === "number")) return content;
  const text = parts.join("").trim();
  if (!text) return content;
  return text.endsWith("*") ? <>{text.slice(0, -1).trim()}<RequiredMark /></> : text;
}

/** Help icon that explains a field on hover, focus or tap. */
export function FieldHelp({ text, label }: Readonly<{ text: string; label?: string }>) {
  return (
    <Tooltip title={text} arrow placement="top" enterTouchDelay={0} leaveTouchDelay={6000}
      slotProps={{
        popper: { sx: { zIndex: 10050 } },
        tooltip: { sx: { maxWidth: 300, px: 1.5, py: 1, fontSize: 12, fontWeight: 400, lineHeight: 1.5 } },
      }}>
      <button type="button" aria-label={label ? `About ${label}` : "About this field"} onClick={(event) => event.preventDefault()}
        className="inline-grid h-[18px] w-[18px] shrink-0 cursor-help place-items-center rounded-full border-0 bg-transparent p-0 align-top text-[#8592a6] transition-colors hover:text-[#e0432d] focus-visible:outline-2 focus-visible:outline-[#f4513b] dark:text-[#8b98ad] dark:hover:text-[#ff9c8f]">
        <CircleHelp size={14} aria-hidden="true" />
      </button>
    </Tooltip>
  );
}

interface FieldLabelProps {
  /** Label text. A trailing * marks the field as required. */
  children: ReactNode;
  /** One or two plain sentences about the field, shown from a help icon. */
  help?: string;
  htmlFor?: string;
  sx?: SxProps<Theme>;
}

/** Label above a form field. */
export default function FieldLabel({ children, help, htmlFor, sx }: Readonly<FieldLabelProps>) {
  const text = Children.toArray(children).filter((part) => typeof part === "string").join("").replace(/\*\s*$/, "").trim();
  return (
    <Typography component={htmlFor ? "label" : "p"} {...(htmlFor ? { htmlFor } : {})}
      sx={[FIELD_LABEL_SX, { display: "block" }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}>
      {withRequiredMark(children)}
      {help && <> <FieldHelp text={help} label={text} /></>}
    </Typography>
  );
}
