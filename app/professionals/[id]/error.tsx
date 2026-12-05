"use client";

import { RouteError } from "@/components/ui/RouteError";

export default function ProfessionalError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <RouteError
      title="We couldn't load this profile"
      description="Something went wrong while loading this professional's profile. Please try again."
      retry={retry}
    />
  );
}
