"use client";

import { RouteError } from "@/components/ui/RouteError";

export default function ProfessionalsError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <RouteError
      title="We couldn't load professionals"
      description="Something went wrong while finding professionals. Please try again."
      retry={retry}
    />
  );
}
