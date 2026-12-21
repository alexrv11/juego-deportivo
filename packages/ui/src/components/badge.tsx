import type { HTMLAttributes } from "react";
import type { RiskLevel } from "@cashbet/types";

type BadgeVariant = "success" | "warning" | "danger" | "info" | "neutral";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantStyles: Record<BadgeVariant, string> = {
  success: "bg-green-500/15 text-green-400 border-green-500/30",
  warning: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  danger: "bg-red-500/15 text-red-400 border-red-500/30",
  info: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  neutral: "bg-slate-500/15 text-slate-400 border-slate-500/30",
};

export function Badge({ variant = "neutral", className = "", ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-[var(--radius-sm)] border ${variantStyles[variant]} ${className}`}
      {...props}
    />
  );
}

const riskVariantMap: Record<RiskLevel, BadgeVariant> = {
  LOW: "success",
  MEDIUM: "warning",
  HIGH: "danger",
  BLOCKED: "neutral",
};

export function RiskBadge({ level }: { level: RiskLevel }) {
  return <Badge variant={riskVariantMap[level]}>{level}</Badge>;
}
