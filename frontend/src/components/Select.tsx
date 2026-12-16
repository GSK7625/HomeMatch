import React, { useId } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { FormField } from "@/components/Input";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  containerClassName?: string;
}

/**
 * Standardized native <select> with appearance-none and single vertically centered chevron icon.
 */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    label,
    error,
    hint,
    leftIcon,
    required,
    id,
    className,
    containerClassName,
    style,
    children,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const selectId = id || generatedId;

  const selectEl = (
    <div className={cn("relative flex items-center", !label && !error && !hint && containerClassName)}>
      {leftIcon && (
        <span
          className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
          aria-hidden="true"
        >
          {leftIcon}
        </span>
      )}
      <select
        ref={ref}
        id={selectId}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        style={{
          WebkitAppearance: "none",
          MozAppearance: "none",
          appearance: "none",
          ...style,
        }}
        className={cn(
          "w-full h-11 sm:h-10 py-0 px-3.5 pr-9 text-base sm:text-sm font-medium leading-normal rounded-lg border bg-surface text-ink-primary appearance-none cursor-pointer transition-colors focus:outline-none focus:ring-2 disabled:opacity-60 disabled:bg-subtle disabled:cursor-not-allowed",
          leftIcon ? "pl-10" : "",
          error
            ? "border-rose-500 focus:border-rose-600 focus:ring-rose-500/20"
            : "border-stone-300 hover:border-stone-400 focus:border-primary-600 focus:ring-primary-600/20",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="w-4 h-4 text-ink-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      />
    </div>
  );

  if (!label && !error && !hint) return selectEl;

  return (
    <FormField
      label={label}
      htmlFor={selectId}
      error={error}
      hint={hint}
      required={required}
      className={containerClassName}
    >
      {selectEl}
    </FormField>
  );
});
