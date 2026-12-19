import type { HTMLAttributes } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean;
}

export function Card({ hover = false, className = "", ...props }: CardProps) {
  return (
    <div
      className={`bg-[var(--background-card)] border border-[var(--border-default)] rounded-[var(--radius-lg)] p-4 ${hover ? "hover:bg-[var(--background-card-hover)] transition-colors cursor-pointer" : ""} ${className}`}
      {...props}
    />
  );
}
