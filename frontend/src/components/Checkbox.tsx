import React, { useId } from "react";
import { cn } from "@/lib/utils";

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: React.ReactNode;
  description?: string;
  containerClassName?: string;
}

/**
 * Accessible checkbox control with associated label, keyboard focus-visible ring, and comfortable touch area.
 */
export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, description, id, className, containerClassName, disabled, ...props },
  ref
) {
  const generatedId = useId();
  const checkboxId = id || generatedId;

  return (
    <label
      htmlFor={checkboxId}
      className={cn(
        "inline-flex items-start gap-2.5 min-h-[36px] py-1 select-none",
        disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
        containerClassName
      )}
    >
      <input
        ref={ref}
        id={checkboxId}
        type="checkbox"
        disabled={disabled}
        className={cn(
          "mt-0.5 h-4 w-4 rounded border-stone-300 text-primary-600 accent-primary-600 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed",
          className
        )}
        {...props}
      />
      {(label || description) && (
        <span className="flex flex-col text-sm leading-snug">
          {label && <span className="font-medium text-ink-primary">{label}</span>}
          {description && <span className="text-xs text-ink-muted mt-0.5">{description}</span>}
        </span>
      )}
    </label>
  );
});
