import { ArrowRight, BriefcaseBusiness, Clock3, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

type ServiceCardBaseProps = {
  serviceId: string;
  title: string;
  description: string;
  durationMinutes: number;
  priceLabel: string;
  isActive: boolean;
};

type ServiceCardProps = ServiceCardBaseProps &
  (
    | {
        mode: "public";
        onEdit?: never;
        onDelete?: never;
      }
    | {
        mode: "dashboard";
        onEdit: (serviceId: string) => void;
        onDelete: (serviceId: string) => void;
      }
  );

/**
 * A service, as the professional manages it ("dashboard") or as a client sees it ("public").
 * Archived services are dimmed and lose their accent colour, so the active ones stand out.
 */
export function ServiceCard(props: ServiceCardProps) {
  const { serviceId, title, description, durationMinutes, priceLabel, isActive } = props;

  return (
    <article
      className={`surface-card group flex h-full flex-col overflow-hidden transition-all duration-200 motion-safe:hover:-translate-y-0.5 hover:shadow-lg ${
        isActive ? "" : "opacity-85"
      }`}
    >
      <div
        aria-hidden="true"
        className={`h-1.5 ${isActive ? "bg-gradient-to-r from-brand to-brand-container" : "bg-slate-300"}`}
      />

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <span
            aria-hidden="true"
            className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
              isActive ? "bg-teal-50 text-brand" : "bg-slate-100 text-slate-500"
            }`}
          >
            <BriefcaseBusiness className="size-5" strokeWidth={1.75} />
          </span>
          <Badge variant={isActive ? "active" : "archived"}>{isActive ? "Active" : "Archived"}</Badge>
        </div>

        <h3 className="mt-4 text-heading-3 font-semibold text-ink">{title}</h3>
        <p className="mt-2 line-clamp-3 flex-1 text-body-sm text-muted">
          {description || "No description yet."}
        </p>

        <div className="mt-5 flex items-end justify-between gap-3 border-t border-slate-200 pt-4">
          <div>
            <p className="text-headline-sm font-bold text-ink tabular-nums">{priceLabel}</p>
            <p className="text-caption text-muted">per session</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1.5 text-caption font-semibold text-slate-700">
            <Clock3 aria-hidden="true" className="size-3.5" strokeWidth={2} />
            {durationMinutes} min
          </span>
        </div>

        {props.mode === "public" ? (
          isActive ? (
            <Link
              href={`?service=${encodeURIComponent(serviceId)}#booking`}
              className="mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
            >
              Book
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          ) : (
            <span className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-muted">
              Not currently available
            </span>
          )
        ) : (
          <div className="mt-4 flex gap-2">
            <Button type="button" variant="outline" className="min-h-10 flex-1" onClick={() => props.onEdit(serviceId)}>
              <Pencil aria-hidden="true" className="size-4" strokeWidth={1.75} />
              Edit
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="min-h-10 flex-1 text-danger hover:bg-red-50"
              onClick={() => props.onDelete(serviceId)}
            >
              <Trash2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
              Delete
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}
