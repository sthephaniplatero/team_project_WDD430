"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function RouteError({
  title,
  description,
  retry,
}: {
  title: string;
  description: string;
  retry: () => void;
}) {
  return (
    <section className="mx-auto flex min-h-72 w-full max-w-3xl flex-col items-center justify-center px-4 py-12 text-center" role="alert">
      <span className="mb-4 flex size-12 items-center justify-center rounded-full bg-red-50 text-danger">
        <AlertTriangle aria-hidden="true" className="size-6" />
      </span>
      <h1 className="text-headline-lg-mobile text-ink md:text-headline-lg">{title}</h1>
      <p className="mt-2 max-w-lg text-body text-muted">{description}</p>
      <Button type="button" variant="outline" onClick={retry} className="mt-6">
        Try again
      </Button>
    </section>
  );
}
