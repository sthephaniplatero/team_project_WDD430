import { Clock3, MapPin } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import type { ProfessionalDirectoryEntry } from "@/lib/professionals";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function ProfessionalCard({
  professional,
}: {
  professional: ProfessionalDirectoryEntry;
}) {
  const days = professional.workingDays
    .filter((day) => DAY_LABELS[day] !== undefined)
    .map((day) => DAY_LABELS[day])
    .join(", ");

  return (
    <article className="h-full rounded-2xl border border-outline-variant bg-card p-5 shadow-sm transition-shadow hover:shadow-lg sm:p-6">
      <Link
        href={`/professionals/${professional.id}`}
        aria-labelledby={`professional-${professional.id}`}
        className="group flex h-full flex-col rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-4"
      >
        <div className="flex items-start gap-4">
          <Avatar
            name={professional.name}
            src={professional.image}
            size="lg"
            className="size-16"
          />
          <div className="min-w-0 flex-1">
            <p className="text-caption font-semibold uppercase tracking-wider text-brand">
              {professional.category}
            </p>
            <h2
              id={`professional-${professional.id}`}
              className="mt-1 text-title-md font-semibold text-ink group-hover:text-brand"
            >
              {professional.name}
            </h2>
            {professional.headline && (
              <p className="mt-1 text-sm font-medium text-muted">
                {professional.headline}
              </p>
            )}
          </div>
        </div>
        <div className="mt-auto flex flex-col gap-2 pt-5 text-sm text-muted">
          {professional.location && (
            <span className="flex items-start gap-2">
              <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
              <span>{professional.location}</span>
            </span>
          )}
          <span className="flex items-start gap-2">
            <Clock3 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>
              {days || "Hours vary"} · {professional.workingHoursStart}–
              {professional.workingHoursEnd} ({professional.timezone})
            </span>
          </span>
        </div>
      </Link>
    </article>
  );
}
