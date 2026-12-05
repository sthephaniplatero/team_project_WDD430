import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type Crumb = { label: string; href?: string };

type PageHeroProps = {
  /** Breadcrumb trail; the last item is the current page and needs no link. */
  crumbs: Crumb[];
  title: string;
  description: string;
  /** Decorative icon in a glass tile on the right (hidden on small screens). */
  icon: ReactNode;
  /** Actions under the description, e.g. a primary button. */
  children?: ReactNode;
};

/**
 * Page header for dashboard screens: teal gradient, breadcrumb, title and a glass icon tile.
 * It reserves extra bottom padding so the next block can overlap it with a negative margin
 * (`-mt-14 sm:-mt-16`) and look like it floats over the banner.
 */
export function PageHero({ crumbs, title, description, icon, children }: PageHeroProps) {
  return (
    <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-brand to-brand-container px-6 pt-6 pb-20 text-white shadow-[0_24px_48px_-24px_rgb(0_92_85/60%)] sm:px-8 sm:pt-8 sm:pb-24">
      <span aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-white/10 blur-2xl" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-32 left-1/3 size-72 rounded-full bg-amber-400/25 blur-3xl" />

      <div className="relative flex items-start justify-between gap-6">
        <div className="flex min-w-0 flex-col gap-2">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-caption text-teal-100">
            {crumbs.map((crumb, index) => {
              const last = index === crumbs.length - 1;
              return (
                <span key={crumb.label} className="flex items-center gap-1.5">
                  {last || !crumb.href ? (
                    <span aria-current={last ? "page" : undefined} className={last ? "font-semibold text-white" : ""}>
                      {crumb.label}
                    </span>
                  ) : (
                    <Link href={crumb.href} className="hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-white">
                      {crumb.label}
                    </Link>
                  )}
                  {!last && <ChevronRight aria-hidden="true" className="size-3.5" />}
                </span>
              );
            })}
          </nav>
          <h1 className="text-headline-lg-mobile text-white md:text-headline-lg">{title}</h1>
          <p className="max-w-xl text-body text-teal-50">{description}</p>
          {children && <div className="mt-3 flex flex-wrap items-center gap-3">{children}</div>}
        </div>

        <span
          aria-hidden="true"
          className="hidden size-20 shrink-0 items-center justify-center rounded-3xl bg-white/10 ring-1 ring-white/25 backdrop-blur-sm sm:flex"
        >
          {icon}
        </span>
      </div>
    </header>
  );
}
