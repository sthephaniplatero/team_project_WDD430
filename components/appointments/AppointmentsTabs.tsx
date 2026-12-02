"use client";

import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { ArrowDownUp, CalendarDays, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useId, useMemo, useState, useTransition } from "react";
import { AppointmentList } from "@/components/appointments/AppointmentList";
import { AppointmentsAside } from "@/components/appointments/AppointmentsAside";
import { AppointmentsCalendar, type DayMarker } from "@/components/appointments/AppointmentsCalendar";
import { AppointmentsPolicies } from "@/components/appointments/AppointmentsPolicies";
import { AppointmentsKpis } from "@/components/appointments/AppointmentsKpis";
import { useNow } from "@/components/appointments/useNow";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Toast } from "@/components/ui/Toast";
import { APPOINTMENT_TABS, type AppointmentTab } from "@/lib/appointment-tabs";
import type { AppointmentListItem } from "@/lib/appointments";
import { PROFESSIONAL_PROFILE_DEFAULTS, type Role } from "@/lib/constants";

const TAB_LABELS: Record<AppointmentTab, string> = {
  upcoming: "Upcoming",
  past: "Past",
  cancelled: "Cancelled",
};

const SORT_LABELS: Record<AppointmentTab, string> = {
  upcoming: "Earliest first",
  past: "Most recent first",
  cancelled: "Most recent first",
};

const dayLabelFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** The calendar day of an appointment in its own (the professional's) time zone. */
const dayKey = (a: AppointmentListItem) => format(new TZDate(a.startTime, a.timezone), "yyyy-MM-dd");

type AppointmentsTabsProps = {
  appointments: Record<AppointmentTab, AppointmentListItem[]>;
  initialTab: AppointmentTab;
  role: Role;
  profilePath: string;
  /** Server time (ms) when the page rendered. */
  serverNow: number;
};

/**
 * The appointments board (SPECIFICATION.md §6.2, US6): week-at-a-glance numbers, tabs with
 * counts, a search box, a month calendar that filters by day, the list and a side column.
 * All three lists are loaded by the page, so switching tabs, searching and filtering are
 * instant; the chosen tab is kept in the URL (?tab=) so a refresh or a shared link opens the same one.
 */
export function AppointmentsTabs({ appointments, initialTab, role, profilePath, serverNow }: AppointmentsTabsProps) {
  const router = useRouter();
  const searchId = useId();
  const [tab, setTab] = useState<AppointmentTab>(initialTab);
  const [query, setQuery] = useState("");
  const [day, setDay] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isRefreshing, startRefresh] = useTransition();
  const dismissNotice = useCallback(() => setNotice(null), []);
  const now = useNow(serverNow);

  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => {
    // Search the service title and the other person's name, and optionally one calendar day.
    const matches = (a: AppointmentListItem) =>
      (!needle || a.serviceTitle.toLowerCase().includes(needle) || a.otherPartyName.toLowerCase().includes(needle)) &&
      (!day || dayKey(a) === day);
    return {
      upcoming: appointments.upcoming.filter(matches),
      past: appointments.past.filter(matches),
      cancelled: appointments.cancelled.filter(matches),
    };
  }, [appointments, needle, day]);

  // The calendar always shows every appointment, whatever the search says.
  const markers = useMemo(() => {
    const result: Record<string, DayMarker> = {};
    for (const key of APPOINTMENT_TABS) {
      for (const a of appointments[key]) {
        const d = dayKey(a);
        (result[d] ??= { upcoming: 0, past: 0, cancelled: 0 })[key] += 1;
      }
    }
    return result;
  }, [appointments]);

  const zone =
    appointments.upcoming[0]?.timezone ??
    appointments.past[0]?.timezone ??
    appointments.cancelled[0]?.timezone ??
    PROFESSIONAL_PROFILE_DEFAULTS.timezone;
  const today = format(new TZDate(now, zone), "yyyy-MM-dd");
  const activeFilter = query.trim() || (day ? dayLabelFormatter.format(new Date(`${day}T00:00:00Z`)) : "");

  // A rescheduled, cancelled or completed appointment changes tab and counts: re-run the Server Component.
  function handleChanged(message: string) {
    setNotice(message);
    startRefresh(() => router.refresh());
  }

  function changeTab(value: string) {
    const next = value as AppointmentTab;
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  }

  function selectDay(next: string | null) {
    setDay(next);
    if (!next) return;
    // Jump to the first tab that has something on that day.
    const hasDay = (key: AppointmentTab) => appointments[key].some((a) => dayKey(a) === next);
    const target = [tab, ...APPOINTMENT_TABS].find(hasDay);
    if (target && target !== tab) changeTab(target);
  }

  const tabIndex = APPOINTMENT_TABS.indexOf(tab);

  return (
    <div className="flex flex-col gap-6" aria-busy={isRefreshing || undefined}>
      <AppointmentsKpis upcoming={appointments.upcoming} serverNow={serverNow} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <label htmlFor={searchId} className="sr-only">
            Filter appointments by {role === "CLIENT" ? "professional" : "client"} or service
          </label>
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Filter by ${role === "CLIENT" ? "professional" : "client"} or service…`}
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

        {role === "CLIENT" && (
          <Link
            href="/professionals"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-teal-800 hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none motion-safe:active:scale-[0.98]"
          >
            <Plus aria-hidden="true" className="size-4" strokeWidth={2.25} />
            Book new appointment
          </Link>
        )}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
        <Tabs value={tab} onValueChange={changeTab} className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList aria-label="Appointment status" variant="segmented" className="w-full sm:w-[26rem]">
              {/* Sliding indicator: one third of the track, moved with a transform. */}
              <span
                aria-hidden="true"
                className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full bg-brand shadow-sm transition-transform duration-300 ease-out motion-reduce:transition-none"
                style={{ transform: `translateX(${tabIndex * 100}%)` }}
              />
              {APPOINTMENT_TABS.map((value) => (
                <TabsTrigger key={value} value={value} variant="slide" className="group gap-2">
                  {TAB_LABELS[value]}
                  <span
                    aria-label={`${visible[value].length} appointments`}
                    className="min-w-5 rounded-full bg-slate-200 px-1.5 text-center text-caption font-semibold text-slate-700 tabular-nums transition-colors group-data-[state=active]:bg-white/25 group-data-[state=active]:text-white"
                  >
                    {visible[value].length}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>

            <p className="inline-flex items-center gap-1.5 text-caption text-muted">
              <ArrowDownUp aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
              Sorted by: <span className="font-semibold text-ink">{SORT_LABELS[tab]}</span>
            </p>
          </div>

          {day && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-teal-50 py-1 pr-1 pl-3 text-body-sm font-medium text-brand">
              <CalendarDays aria-hidden="true" className="size-4" strokeWidth={1.75} />
              Showing {dayLabelFormatter.format(new Date(`${day}T00:00:00Z`))}
              <button
                type="button"
                onClick={() => setDay(null)}
                aria-label="Show all days"
                className="flex size-6 items-center justify-center rounded-full hover:bg-teal-200/60 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            </p>
          )}

          {APPOINTMENT_TABS.map((value) => (
            <TabsContent key={value} value={value} className={isRefreshing ? "opacity-60 transition-opacity" : ""}>
              <AppointmentList
                appointments={visible[value]}
                tab={value}
                role={role}
                profilePath={profilePath}
                query={activeFilter}
                onClearQuery={() => {
                  setQuery("");
                  setDay(null);
                }}
                serverNow={serverNow}
                onChanged={handleChanged}
              />
            </TabsContent>
          ))}
        </Tabs>

        <AppointmentsPolicies recentPast={appointments.past.slice(0, 3)} />
        </div>

        <AppointmentsAside role={role} profilePath={profilePath}>
          <AppointmentsCalendar markers={markers} today={today} selectedDay={day} onSelectDay={selectDay} />
        </AppointmentsAside>
      </div>

      <Toast message={notice} onDismiss={dismissNotice} />
    </div>
  );
}
