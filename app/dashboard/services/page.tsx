import { Suspense } from "react";
import { ServicesManager } from "@/components/services/ServicesManager";
import { Skeleton } from "@/components/ui/Skeleton";
import { getProfessionalUser } from "@/lib/auth";
import { listServicesByProfessional } from "@/lib/services";

/** Services CRUD (US2). Professional-only: clients are redirected to /dashboard (§11.1). */
export default function ServicesPage() {
  return (
    <Suspense fallback={<ServicesSkeleton />}>
      <ServicesContent />
    </Suspense>
  );
}

async function ServicesContent() {
  const user = await getProfessionalUser();
  const services = await listServicesByProfessional(user.id);
  return <ServicesManager services={services} />;
}

function ServicesSkeleton() {
  return (
    <div className="flex flex-col" role="status" aria-label="Loading services">
      <Skeleton className="h-52 rounded-3xl" />
      <div className="relative z-10 -mt-14 flex flex-col gap-6 sm:-mt-16">
        <div className="grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
