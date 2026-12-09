"use client";

import React, { useState, useRef, useEffect, useId } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface DropdownProps {
  trigger: React.ReactNode | ((isOpen: boolean) => React.ReactNode);
  children: React.ReactNode | ((close: () => void) => React.ReactNode);
  align?: "left" | "right";
  menuClassName?: string;
  className?: string;
  triggerClassName?: string;
  ariaLabel?: string;
  showChevron?: boolean;
  isActive?: boolean;
}

/**
 * Accessible dropdown menu supporting Escape, click-outside, aria-expanded, and role="menu".
 */
export function Dropdown({
  trigger,
  children,
  align = "left",
  menuClassName,
  className,
  triggerClassName,
  ariaLabel,
  showChevron = true,
  isActive = false,
}: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const close = () => setIsOpen(false);

  return (
    <div ref={containerRef} className={cn("relative inline-block", className)}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-controls={isOpen ? menuId : undefined}
        aria-label={ariaLabel}
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
          isActive || isOpen
            ? "text-primary-700 bg-primary-50"
            : "text-ink-secondary hover:text-ink-primary hover:bg-subtle",
          triggerClassName
        )}
      >
        {typeof trigger === "function" ? trigger(isOpen) : trigger}
        {showChevron && (
          <ChevronDown
            className={cn("w-3.5 h-3.5 transition-transform duration-150", isOpen && "rotate-180")}
            aria-hidden="true"
          />
        )}
      </button>

      {isOpen && (
        <div
          id={menuId}
          role="menu"
          className={cn(
            "absolute top-full mt-1.5 min-w-[210px] bg-surface rounded-xl border border-stone-200 shadow-popover py-1.5 z-50 animate-hm-fade-in",
            align === "right" ? "right-0" : "left-0",
            menuClassName
          )}
        >
          {typeof children === "function" ? children(close) : children}
        </div>
      )}
    </div>
  );
}

interface DropdownItemProps {
  href?: string;
  onClick?: () => void;
  icon?: React.ReactNode;
  children: React.ReactNode;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  className?: string;
}

export function DropdownItem({
  href,
  onClick,
  icon,
  children,
  active = false,
  danger = false,
  disabled = false,
  className,
}: DropdownItemProps) {
  const classes = cn(
    "w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:bg-subtle",
    danger
      ? "text-rose-700 hover:bg-rose-50"
      : active
      ? "text-primary-700 bg-primary-50"
      : "text-ink-secondary hover:bg-subtle hover:text-ink-primary",
    disabled && "opacity-50 pointer-events-none",
    className
  );

  if (href) {
    return (
      <Link href={href} role="menuitem" onClick={onClick} className={classes}>
        {icon && <span className="shrink-0">{icon}</span>}
        <span>{children}</span>
      </Link>
    );
  }

  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={classes}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}
