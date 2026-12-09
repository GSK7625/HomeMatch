import React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  variant?: "default" | "glass";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  sm: "w-8 h-8",
  md: "w-9 h-9",
  lg: "w-10 h-10",
};

/**
 * HomeMatch brand emblem rendered from the official PNG logo mark.
 */
export function BrandLogo({
  size = "md",
  variant = "default",
  className,
}: BrandLogoProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative inline-flex items-center justify-center shrink-0 select-none",
        SIZE_CLASSES[size],
        variant === "glass" ? "drop-shadow-md" : "drop-shadow-sm",
        className
      )}
    >
      <Image
        src="/logo.png"
        alt=""
        width={40}
        height={40}
        priority
        className="w-full h-full object-contain"
      />
    </div>
  );
}
