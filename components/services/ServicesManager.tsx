"use client";

import { Archive, BriefcaseBusiness, CheckCircle2, Hourglass, Plus, Search, SearchX, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useId, useMemo, useState, useTransition } from "react";
import { KpiStrip, type Kpi } from "@/components/layout/KpiStrip";
import { PageHero } from "@/components/layout/PageHero";
import { DeleteServiceDialog } from "@/components/services/DeleteServiceDialog";
import { ServiceFormModal } from "@/components/services/ServiceFormModal";
import { ServiceList } from "@/components/services/ServiceList";
import { EmptyState } from "@/components/ui/EmptyState";
import { Toast } from "@/components/ui/Toast";
import { readApiError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";
import type { ServiceDTO } from "@/lib/services";
import { formatMinutes } from "@/lib/time-format";
import type { ServiceInput } from "@/lib/validations/service";

type Dialog =
  | { kind: "closed" }
  | { kind: "form"; service: ServiceDTO | null }
  | { kind: "delete"; service: ServiceDTO };

type Filter = "all" | "active" | "archived";

const FILTER_LABELS: Record<Filter, string> = { all: "All", active: "Active", archived: "Archived" };

const addButtonBase =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-ink shadow-sm transition-all hover:bg-amber-400 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 motion-safe:active:scale-[0.98]";
/** On the teal hero the focus ring is white; on a white card it is teal. */
const addButtonOnHero = `${addButtonBase} focus-visible:ring-white focus-visible:ring-offset-brand`;
const addButtonOnLight = `${addButtonBase} focus-visible:ring-brand focus-visible:ring-offset-white`;

/** Services CRUD for /dashboard/services: summary, filters, list + create/edit modal + delete dialog. */
export function ServicesManager({ services }: { services: ServiceDTO[] }) {
  const router = useRouter();
  const searchId = useId();
  const [dialog, setDialog] = useState<Dialog>({ kind: "closed" });
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [isRefreshing, startRefresh] = useTransition();
  const dismissNotice = useCallback(() => setNotice(null), []);

  const close = () => setDialog({ kind: "closed" });
  // Re-runs the Server Component so the list shows the saved data right away.
  const refresh = () => startRefresh(() => router.refresh());
  const findService = (id: string) => services.find((s) => s.id === id);

  const counts = useMemo(
    () => ({
      all: services.length,
      active: services.filter((s) => s.isActive).length,
      archived: services.filter((s) => !s.isActive).length,
    }),
    [services],
  );

  const needle = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      services.filter(
        (s) =>
          (filter === "all" || (filter === "active") === s.isActive) &&
          (!needle || s.title.toLowerCase().includes(needle) || s.description.toLowerCase().includes(needle)),
      ),
    [services, filter, needle],
  );

  const averageMinutes = services.length
    ? Math.round(services.reduce((sum, s) => sum + s.durationMinutes, 0) / services.length)
    : 0;
  const kpis: Kpi[] = [
    {
      label: "Active services",
      value: String(counts.active),
      detail: "bookable by clients",
      icon: <CheckCircle2 className="size-5" strokeWidth={1.75} />,
      tone: "bg-teal-50 text-brand",
    },
    {
      label: "Archived",
      value: String(counts.archived),
      detail: "hidden from your profile",
      icon: <Archive className="size-5" strokeWidth={1.75} />,
      tone: "bg-indigo-50 text-indigo-700",
    },
    {
      label: "Average duration",
      value: services.length ? formatMinutes(averageMinutes) : "—",
      detail: services.length ? "per session" : "Add a service to see it",
      icon: <Hourglass className="size-5" strokeWidth={1.75} />,
      tone: "bg-amber-50 text-amber-700",
    },
  ];

  async function saveService(input: ServiceInput, existing: ServiceDTO | null) {
    const response = await fetch(existing ? `/api/services/${existing.id}` : "/api/services", {
      method: existing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!response.ok) {
      const error = await readApiError(response);
      if (error.fields) return { fields: error.fields };
      throw new Error(error.message);
    }
    close();
    setNotice(existing ? `“${input.title}” was updated.` : `“${input.title}” was added.`);
    refresh();
  }

  async function deleteService(service: ServiceDTO) {
    const response = await fetch(`/api/services/${service.id}`, { method: "DELETE" });
    if (!response.ok) {
      throw new Error((await readApiError(response)).message);
    }
    const { data } = (await response.json()) as { data: { result: "deleted" | "archived" } };
    close();
    setNotice(
      data.result === "archived"
        ? `“${service.title}” has appointments, so it was archived instead of deleted.`
        : `“${service.title}” was deleted.`,
    );
    refresh();
  }

  const formService = dialog.kind === "form" ? dialog.service : null;
  const deleteTarget = dialog.kind === "delete" ? dialog.service : null;
  const openCreate = () => setDialog({ kind: "form", service: null });

  return (
    <div className="flex flex-col">
      <PageHero
        crumbs={[{ label: "Workspace", href: "/dashboard" }, { label: "Services" }]}
        title="My services"
        description="What clients can book with you: set the duration and price, and archive what you no longer offer."
        icon={<BriefcaseBusiness className="size-9" strokeWidth={1.5} />}
      >
        {services.length > 0 && (
          <button type="button" className={addButtonOnHero} onClick={openCreate}>
            <Plus aria-hidden="true" className="size-4" strokeWidth={2.25} />
            Add service
          </button>
        )}
      </PageHero>

      {/* Pulled up so the key numbers overlap the bottom edge of the hero. */}
      <div className="relative z-10 -mt-14 flex flex-col gap-6 sm:-mt-16" aria-busy={isRefreshing || undefined}>
        {services.length > 0 && <KpiStrip items={kpis} label="Your services at a glance" />}

        {services.length === 0 ? (
          <EmptyState
            icon={<BriefcaseBusiness aria-hidden="true" className="size-6" />}
            title="Create your first service"
            description="Add the sessions you offer, with their duration and price, so clients can book them."
            action={
              <button type="button" className={addButtonOnLight} onClick={openCreate}>
                <Plus aria-hidden="true" className="size-4" strokeWidth={2.25} />
                Add service
              </button>
            }
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Filter services by status"
                className="flex w-full rounded-full bg-card p-1 shadow-sm ring-1 ring-slate-900/10 sm:w-auto"
              >
                {(Object.keys(FILTER_LABELS) as Filter[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filter === key}
                    onClick={() => setFilter(key)}
                    className={`inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:flex-none ${
                      filter === key ? "bg-brand text-white" : "text-slate-600 hover:text-ink"
                    }`}
                  >
                    {FILTER_LABELS[key]}
                    <span
                      className={`min-w-5 rounded-full px-1.5 text-center text-caption font-semibold tabular-nums ${
                        filter === key ? "bg-white/25 text-white" : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {counts[key]}
                    </span>
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-72">
                <label htmlFor={searchId} className="sr-only">
                  Search your services
                </label>
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
                <input
                  id={searchId}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search services…"
                  className="min-h-12 w-full rounded-xl border-0 bg-card pr-10 pl-9 text-body text-ink shadow-sm ring-1 ring-slate-900/10 placeholder:text-muted focus:ring-2 focus:ring-brand focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-slate-100 hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                )}
              </div>
            </div>

            <div className={isRefreshing ? "opacity-60 transition-opacity" : ""}>
              {visible.length === 0 ? (
                <EmptyState
                  icon={<SearchX aria-hidden="true" className="size-6" strokeWidth={1.75} />}
                  title="No matching services"
                  description="Try another search, or show every service."
                  action={
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        setFilter("all");
                      }}
                      className="inline-flex min-h-12 items-center justify-center rounded-md border border-slate-300 bg-card px-4 py-2 text-sm font-semibold text-ink hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                      Show all services
                    </button>
                  }
                />
              ) : (
                <ServiceList
                  mode="dashboard"
                  services={visible.map((s) => ({
                    serviceId: s.id,
                    title: s.title,
                    description: s.description,
                    durationMinutes: s.durationMinutes,
                    priceLabel: formatMoney(s.price, s.currency),
                    isActive: s.isActive,
                  }))}
                  onEdit={(id) => {
                    const service = findService(id);
                    if (service) setDialog({ kind: "form", service });
                  }}
                  onDelete={(id) => {
                    const service = findService(id);
                    if (service) setDialog({ kind: "delete", service });
                  }}
                />
              )}
            </div>
          </>
        )}
      </div>

      <ServiceFormModal
        open={dialog.kind === "form"}
        onOpenChange={(open) => !open && close()}
        service={formService}
        onSubmit={(input) => saveService(input, formService)}
      />
      <DeleteServiceDialog
        open={dialog.kind === "delete"}
        onOpenChange={(open) => !open && close()}
        service={deleteTarget}
        onConfirm={() => (deleteTarget ? deleteService(deleteTarget) : Promise.resolve())}
      />

      <Toast message={notice} onDismiss={dismissNotice} />
    </div>
  );
}
