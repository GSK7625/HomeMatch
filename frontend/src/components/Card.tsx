import React from "react";
import { cn } from "@/lib/utils";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  interactive?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

const paddingClasses: Record<NonNullable<CardProps["padding"]>, string> = {
  none: "p-0",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

/**
 * Surface container card aligned with Warm Architectural Editorial elevation and stone borders.
 */
export function Card({
  className,
  children,
  interactive = false,
  padding = "md",
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "bg-surface rounded-xl border border-stone-200 shadow-card transition-all duration-200",
        interactive && "hover:shadow-card-hover hover:border-stone-300 cursor-pointer",
        paddingClasses[padding],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
