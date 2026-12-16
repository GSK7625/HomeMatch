import React from "react";
import { cn } from "@/lib/utils";

/**
 * Responsive data table primitives with tabular-nums alignment and stone borders.
 */
export function Table({
  className,
  children,
  ...props
}: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="w-full overflow-x-auto rounded-xl border border-stone-200 bg-surface shadow-card">
      <table className={cn("w-full border-collapse text-left text-sm", className)} {...props}>
        {children}
      </table>
    </div>
  );
}

export function TableHeader({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn("bg-subtle border-b border-stone-200 sticky top-0 z-10", className)}
      {...props}
    >
      {children}
    </thead>
  );
}

export function TableBody({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody className={cn("divide-y divide-stone-200", className)} {...props}>
      {children}
    </tbody>
  );
}

export function TableRow({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr className={cn("transition-colors hover:bg-canvas/80", className)} {...props}>
      {children}
    </tr>
  );
}

interface TableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  numeric?: boolean;
}

export function TableHead({ className, numeric = false, children, ...props }: TableHeadProps) {
  return (
    <th
      scope="col"
      className={cn(
        "px-4 py-3 text-xs font-semibold text-ink-muted whitespace-nowrap",
        numeric && "text-right",
        className
      )}
      {...props}
    >
      {children}
    </th>
  );
}

interface TableCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  numeric?: boolean;
}

export function TableCell({ className, numeric = false, children, ...props }: TableCellProps) {
  return (
    <td
      className={cn(
        "px-4 py-3.5 text-sm text-ink-primary align-middle",
        numeric && "text-right tabular-nums font-medium whitespace-nowrap",
        className
      )}
      {...props}
    >
      {children}
    </td>
  );
}
