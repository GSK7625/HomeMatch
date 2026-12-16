import React, { useId } from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface FormFieldProps {
  label?: string;
  htmlFor?: string;
  feedbackId?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Accessible form field wrapper pairing label, control, hint, and error message.
 */
export function FormField({
  label,
  htmlFor,
  feedbackId,
  error,
  hint,
  required,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-[13px] font-semibold text-ink-secondary leading-snug"
        >
          {label}
          {required && <span className="text-rose-700 ml-0.5" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={feedbackId} role="alert" className="flex items-center gap-1.5 text-xs font-medium text-rose-700">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={feedbackId} className="text-xs text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  containerClassName?: string;
}

/**
 * Standardized text input (44px mobile / 40px desktop, 16px on mobile to prevent iOS auto-zoom).
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    error,
    hint,
    leftIcon,
    rightIcon,
    required,
    id,
    className,
    containerClassName,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const feedbackId = `${inputId}-feedback`;

  const inputEl = (
    <div className={cn("relative flex items-center", !label && !error && !hint && containerClassName)}>
      {leftIcon && (
        <span
          className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
          aria-hidden="true"
        >
          {leftIcon}
        </span>
      )}
      <input
        ref={ref}
        id={inputId}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error || hint ? feedbackId : undefined}
        className={cn(
          "w-full h-11 sm:h-10 px-3.5 text-base sm:text-sm font-medium rounded-lg border bg-surface text-ink-primary placeholder:text-ink-muted placeholder:font-normal transition-colors focus:outline-none focus:ring-2 disabled:opacity-60 disabled:bg-subtle disabled:cursor-not-allowed",
          leftIcon ? "pl-10" : "",
          rightIcon ? "pr-10" : "",
          error
            ? "border-rose-500 focus:border-rose-600 focus:ring-rose-500/20"
            : "border-stone-300 hover:border-stone-400 focus:border-primary-600 focus:ring-primary-600/20",
          className
        )}
        {...props}
      />
      {rightIcon && (
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted">
          {rightIcon}
        </span>
      )}
    </div>
  );

  if (!label && !error && !hint) return inputEl;

  return (
    <FormField
      label={label}
      htmlFor={inputId}
      feedbackId={feedbackId}
      error={error}
      hint={hint}
      required={required}
      className={containerClassName}
    >
      {inputEl}
    </FormField>
  );
});

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
  containerClassName?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, hint, required, id, className, containerClassName, rows = 3, ...props },
  ref
) {
  const generatedId = useId();
  const textareaId = id || generatedId;
  const feedbackId = `${textareaId}-feedback`;

  const textareaEl = (
    <textarea
      ref={ref}
      id={textareaId}
      rows={rows}
      required={required}
      aria-invalid={Boolean(error) || undefined}
      aria-describedby={error || hint ? feedbackId : undefined}
      className={cn(
        "w-full px-3.5 py-2.5 text-base sm:text-sm font-medium rounded-lg border bg-surface text-ink-primary placeholder:text-ink-muted placeholder:font-normal transition-colors focus:outline-none focus:ring-2 disabled:opacity-60 disabled:bg-subtle disabled:cursor-not-allowed",
        error
          ? "border-rose-500 focus:border-rose-600 focus:ring-rose-500/20"
          : "border-stone-300 hover:border-stone-400 focus:border-primary-600 focus:ring-primary-600/20",
        className
      )}
      {...props}
    />
  );

  if (!label && !error && !hint) return textareaEl;

  return (
    <FormField
      label={label}
      htmlFor={textareaId}
      feedbackId={feedbackId}
      error={error}
      hint={hint}
      required={required}
      className={containerClassName}
    >
      {textareaEl}
    </FormField>
  );
});
