import { BriefcaseBusiness, ChevronRight, LayoutDashboard, Search, UserRound } from "lucide-react";
import Link from "next/link";
import { ShareProfileButton } from "@/components/appointments/ShareProfileButton";
import type { Role } from "@/lib/constants";

type AppointmentsAsideProps = {
  role: Role;
  profilePath: string;
  /** Rendered first, e.g. the month calendar. */
  children?: React.ReactNode;
};

const linkRow =
  "group flex items-center gap-3 rounded-xl p-3 text-sm font-medium text-ink transition-colors hover:bg-surface-container-low focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none";

function QuickLink({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className={linkRow}>
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-brand">
          {icon}
        </span>
        <span className="flex-1">{children}</span>
        <ChevronRight aria-hidden="true" className="size-4 text-muted transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  );
}

/**
 * Right-hand column: the month calendar and shortcuts. It is kept short and sticky on wide
 * screens, so it follows the list instead of leaving a gap under it.
 */
export function AppointmentsAside({ role, profilePath, children }: AppointmentsAsideProps) {
  const isClient = role === "CLIENT";

  return (
    <aside aria-label="Calendar and shortcuts" className="flex flex-col gap-6 xl:sticky xl:top-24">
      {children}

      <section aria-labelledby="quick-actions" className="surface-card p-5">
        <h2 id="quick-actions" className="text-heading-3 font-semibold text-ink">
          Quick actions
        </h2>
        <ul className="mt-2 flex flex-col">
          {isClient ? (
            <>
              <QuickLink href="/professionals" icon={<Search className="size-4" strokeWidth={1.75} />}>
                Browse professionals
              </QuickLink>
              <QuickLink href="/dashboard" icon={<LayoutDashboard className="size-4" strokeWidth={1.75} />}>
                Back to overview
              </QuickLink>
            </>
          ) : (
            <>
              <QuickLink href="/dashboard/services" icon={<BriefcaseBusiness className="size-4" strokeWidth={1.75} />}>
                Manage services
              </QuickLink>
              <QuickLink href="/dashboard/profile" icon={<UserRound className="size-4" strokeWidth={1.75} />}>
                Profile &amp; working hours
              </QuickLink>
            </>
          )}
        </ul>
        {!isClient && (
          <div className="mt-3 border-t border-slate-200 pt-4">
            <ShareProfileButton profilePath={profilePath} />
          </div>
        )}
      </section>
    </aside>
  );
}
