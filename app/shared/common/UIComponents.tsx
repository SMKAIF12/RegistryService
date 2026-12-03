"use client";
import React from "react";
import { CheckCircle2, XCircle, AlertTriangle, Clock } from "lucide-react";
import { Badge as SharedBadge } from "./badge";

export { SharedBadge };
export type { BadgeVariant, BadgeSize, BadgeProps } from "./badge";

export type BadgeTone = "neutral" | "success" | "danger" | "info" | "warning" | "purple" | "violet";

interface BadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const toneToVariant: Record<BadgeTone, string> = {
  neutral: "neutral",
  success: "success",
  danger: "destructive",
  info: "info",
  warning: "warning",
  purple: "default",
  violet: "violet",
};

export function Badge({ children, tone = "neutral", className = "" }: BadgeProps) {
  return (
    <SharedBadge variant={toneToVariant[tone]} className={className}>
      {children}
    </SharedBadge>
  );
}

export function Status({
  value,
  size = "default",
  className = "",
}: {
  value?: string;
  size?: "default" | "sm" | "lg";
  className?: string;
}) {
  const norm = (value || "").toLowerCase();

  if (norm === "active" || norm === "live") {
    return (
      <SharedBadge
        variant="success"
        size={size}
        className={className}
        icon={<CheckCircle2 className="w-3 h-3 text-[#329b81] shrink-0" />}
      >
        Active
      </SharedBadge>
    );
  }
  if (norm === "inactive") {
    return (
      <SharedBadge
        variant="neutral"
        size={size}
        className={className}
        icon={<XCircle className="w-3 h-3 text-gray-500 shrink-0" />}
      >
        Inactive
      </SharedBadge>
    );
  }
  if (norm === "invited") {
    return (
      <SharedBadge
        variant="info"
        size={size}
        className={className}
        icon={<Clock className="w-3 h-3 shrink-0" />}
      >
        Invited
      </SharedBadge>
    );
  }
  if (norm === "unavailable") {
    return (
      <SharedBadge
        variant="destructive"
        size={size}
        className={className}
        icon={<AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />}
      >
        Unavailable
      </SharedBadge>
    );
  }
  if (norm === "draft") {
    return (
      <SharedBadge
        variant="warning"
        size={size}
        className={className}
        icon={<Clock className="w-3 h-3 text-amber-600 shrink-0" />}
      >
        Draft
      </SharedBadge>
    );
  }

  return (
    <SharedBadge variant="neutral" size={size} className={className}>
      {value || "—"}
    </SharedBadge>
  );
}

export function ScopeBadge({ scope, productName }: { scope?: string; productName?: string }) {
  if (!scope) return <span className="text-slate-400 text-[11px]">Not set</span>;
  const norm = scope.toLowerCase();
  if (norm === "product") {
    return <Badge tone="violet">{productName || "Product"}</Badge>;
  }
  const tone: BadgeTone = norm === "platform" ? "purple" : norm === "client" ? "info" : "neutral";
  return <Badge tone={tone}>{norm.charAt(0).toUpperCase() + norm.slice(1)}</Badge>;
}
