import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import type { Role } from "@/lib/constants";

export type PersonSummary = {
  id: string;
  name: string;
  image: string | null;
  /** The service of your most recent appointment together. */
  lastService: string;
  sessions: number;
};

/** Who the user works with: "Your professionals" for a client, "Your clients" for a professional. */
export function PeoplePanel({ people, role }: { people: PersonSummary[]; role: Role }) {
  const isClient = role === "CLIENT";
  const title = isClient ? "Your professionals" : "Your clients";

  return (
    <section aria-labelledby="people-heading" className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="people-heading" className="text-heading-3 font-semibold text-ink">
          {title}
        </h2>
        <span className="text-caption text-muted">{people.length}</span>
      </div>

      {people.length === 0 ? (
        <p className="mt-3 text-body-sm text-muted">
          {isClient
            ? "Professionals you book with will appear here for quick rebooking."
            : "Clients who book with you will appear here."}
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {people.map((person) => (
            <li key={person.id} className="flex items-center gap-3 rounded-xl bg-surface-container-low p-3">
              <Avatar name={person.name} src={person.image} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{person.name}</p>
                <p className="truncate text-caption text-muted">
                  {person.lastService} · {person.sessions} {person.sessions === 1 ? "session" : "sessions"}
                </p>
              </div>
              {isClient && (
                <Link
                  href={`/professionals/${person.id}`}
                  className="shrink-0 rounded-md bg-accent px-3 py-1.5 text-caption font-semibold text-ink transition-colors hover:bg-amber-400 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                  Book again
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
