import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { FilterBar } from "@/components/professionals/FilterBar";
import { ProfessionalCard } from "@/components/professionals/ProfessionalCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { CATEGORIES } from "@/lib/constants";
import { listProfessionals } from "@/lib/professionals";

export const metadata: Metadata = {
  title: "Find a professional | Viable",
  description: "Browse independent professionals and find a service that fits your needs.",
};

type SearchValue = string | string[] | undefined;
type ProfessionalsPageProps = {
  searchParams: Promise<{ q?: SearchValue; category?: SearchValue }>;
};

export default function ProfessionalsPage({ searchParams }: ProfessionalsPageProps) {
  return (
    <Suspense fallback={<ProfessionalsLoading />}>
      <ProfessionalsDirectory searchParams={searchParams} />
    </Suspense>
  );
}

async function ProfessionalsDirectory({ searchParams }: ProfessionalsPageProps) {
  await connection();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const requestedCategory =
    typeof params.category === "string" ? params.category : "";
  const category = CATEGORIES.find((item) => item === requestedCategory) ?? "";
  const professionals = await listProfessionals({ q, category: category || undefined });

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <header className="max-w-3xl">
        <p className="text-caption font-semibold uppercase tracking-wider text-brand">
          Find your person
        </p>
        <h1 className="mt-2 text-headline-lg-mobile text-ink md:text-headline-lg">
          Discover professionals
        </h1>
        <p className="mt-3 text-body text-muted">
          Explore trusted independent professionals and find a time that works for you.
        </p>
      </header>

      <FilterBar q={q} category={category} />

      <section aria-labelledby="professionals-results-heading">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="professionals-results-heading" className="text-heading-3 font-semibold text-ink">
            {q || category ? "Search results" : "All professionals"}
          </h2>
          <p className="text-sm text-muted" aria-live="polite">
            {professionals.length} {professionals.length === 1 ? "professional" : "professionals"}
          </p>
        </div>

        {professionals.length ? (
          <ul className="grid list-none gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3">
            {professionals.map((professional) => (
              <li key={professional.id}>
                <ProfessionalCard professional={professional} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="No professionals found"
            description={
              q || category
                ? "Try a different name or category, or clear your filters to see everyone."
                : "There are no professionals to show right now. Please check back soon."
            }
          />
        )}
      </section>
    </div>
  );
}

function ProfessionalsLoading() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-4 py-8 sm:px-6 sm:py-12 lg:px-8" role="status" aria-label="Loading professionals">
      <div className="space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-72 max-w-full" />
        <Skeleton className="h-5 w-full max-w-2xl" />
      </div>
      <Skeleton className="h-40 rounded-2xl" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-52 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
