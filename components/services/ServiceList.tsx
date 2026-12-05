import type { CSSProperties } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { ServiceCard } from "@/components/services/ServiceCard";

type ServiceItem = {
  serviceId: string;
  title: string;
  description: string;
  durationMinutes: number;
  priceLabel: string;
  isActive: boolean;
};

type ServiceListProps = {
  services: ServiceItem[];
  mode: "public";
  emptyTitle?: string;
  emptyDescription?: string;
};

type DashboardServiceListProps = {
  services: ServiceItem[];
  mode: "dashboard";
  onEdit: (serviceId: string) => void;
  onDelete: (serviceId: string) => void;
  emptyTitle?: string;
  emptyDescription?: string;
};

export function ServiceList(
  props: ServiceListProps | DashboardServiceListProps,
) {
  const {
    services,
    emptyTitle = "No services yet",
    emptyDescription = "Services will appear here when they are available.",
  } = props;

  if (services.length === 0) {
    return (
      <EmptyState title={emptyTitle} description={emptyDescription} />
    );
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {services.map((service, index) => (
        // The cards appear one after another (see .fade-up in globals.css).
        <div key={service.serviceId} className="fade-up h-full" style={{ "--i": Math.min(index, 8) } as CSSProperties}>
          {props.mode === "dashboard" ? (
            <ServiceCard {...service} mode="dashboard" onEdit={props.onEdit} onDelete={props.onDelete} />
          ) : (
            <ServiceCard {...service} mode="public" />
          )}
        </div>
      ))}
    </div>
  );
}
