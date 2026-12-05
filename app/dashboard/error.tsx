"use client";

import { RouteError } from "@/components/ui/RouteError";

export default function DashboardError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <RouteError
      title="We couldn't load your dashboard"
      description="Something went wrong while loading your dashboard. Please try again."
      retry={retry}
    />
  );
}
