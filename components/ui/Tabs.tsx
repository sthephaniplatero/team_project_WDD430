"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { ComponentProps } from "react";

export const Tabs = TabsPrimitive.Root;

const LIST_VARIANTS = {
  /** Grey track that hugs its tabs. */
  default: "inline-flex min-h-11 items-center gap-1 rounded-md bg-surface-container-low p-1 text-slate-600",
  /**
   * Full-width track with equal-width tabs, for a sliding indicator drawn by the caller
   * (an absolutely positioned child sized to one column). Pair it with the "slide" trigger.
   */
  segmented:
    "relative grid grid-flow-col auto-cols-fr items-center rounded-full bg-card p-1 text-slate-600 shadow-sm ring-1 ring-slate-900/10",
} as const;

export function TabsList({
  className = "",
  variant = "default",
  ...props
}: ComponentProps<typeof TabsPrimitive.List> & { variant?: keyof typeof LIST_VARIANTS }) {
  return <TabsPrimitive.List className={`${LIST_VARIANTS[variant]} ${className}`} {...props} />;
}

const TRIGGER_VARIANTS = {
  /** Raised white tab on a grey track. */
  default: "rounded-sm hover:text-ink data-[state=active]:bg-card data-[state=active]:text-ink data-[state=active]:shadow-sm",
  /** Solid teal pill for the active tab. */
  pill: "rounded-full hover:text-ink data-[state=active]:bg-brand data-[state=active]:text-white data-[state=active]:hover:text-white",
  /** Text only, centred in an equal-width column: the list draws a sliding indicator behind it. */
  slide:
    "relative z-10 min-h-10 w-full rounded-full hover:text-ink data-[state=active]:text-white data-[state=active]:hover:text-white",
} as const;

export function TabsTrigger({
  className = "",
  variant = "default",
  ...props
}: ComponentProps<typeof TabsPrimitive.Trigger> & { variant?: keyof typeof TRIGGER_VARIANTS }) {
  return (
    <TabsPrimitive.Trigger
      className={`inline-flex min-h-9 items-center justify-center px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${TRIGGER_VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export function TabsContent({
  className = "",
  ...props
}: ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      className={`mt-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${className}`}
      {...props}
    />
  );
}
