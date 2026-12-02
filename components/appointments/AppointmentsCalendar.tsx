"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { addDaysToDateKey, dayOfWeek } from "@/lib/availability";

export type DayMarker = { upcoming: number; past: number; cancelled: number };

type AppointmentsCalendarProps = {
  /** Appointments per day ("YYYY-MM-DD", in the professional's zone), split by tab. */
  markers: Record<string, DayMarker>;
  /** Today as "YYYY-MM-DD". */
  today: string;
  selectedDay: string | null;
  onSelectDay: (day: string | null) => void;
};

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const monthFormatter = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const dayFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const monthOf = (day: string) => day.slice(0, 7);
const toUtc = (day: string) => new Date(`${day}T00:00:00Z`);

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The days of a month, padded with `null` so the 1st sits under its weekday. */
function monthGrid(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const cells: (string | null)[] = Array(dayOfWeek(first)).fill(null);
  for (let day = first; monthOf(day) === month; day = addDaysToDateKey(day, 1)) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/**
 * Month overview with a dot for every kind of appointment on a day (teal upcoming, grey past,
 * rose cancelled). Days with appointments are buttons that filter the list; the others are plain.
 */
export function AppointmentsCalendar({ markers, today, selectedDay, onSelectDay }: AppointmentsCalendarProps) {
  const [month, setMonth] = useState(monthOf(selectedDay ?? today));

  return (
    <section aria-labelledby="calendar-heading" className="surface-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="calendar-heading" className="text-heading-3 font-semibold text-ink">
          {monthFormatter.format(toUtc(`${month}-01`))}
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMonth(shiftMonth(month, -1))}
            aria-label="Previous month"
            className="flex size-8 items-center justify-center rounded-lg text-ink hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setMonth(shiftMonth(month, 1))}
            aria-label="Next month"
            className="flex size-8 items-center justify-center rounded-lg text-ink hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>

      <table className="mt-3 w-full" aria-labelledby="calendar-heading">
        <thead>
          <tr>
            {WEEKDAYS.map((weekday) => (
              <th key={weekday} scope="col" className="pb-1 text-center text-caption font-medium text-muted">
                {weekday}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(month).map((week, i) => (
            <tr key={i}>
              {week.map((day, j) => {
                if (!day) return <td key={j} />;
                const marker = markers[day];
                const total = marker ? marker.upcoming + marker.past + marker.cancelled : 0;
                const isToday = day === today;
                const selected = day === selectedDay;
                const number = Number(day.slice(8));
                const base =
                  "relative mx-auto flex size-9 flex-col items-center justify-center rounded-xl text-sm tabular-nums";

                return (
                  <td key={day} className="p-0.5 text-center">
                    {marker && total > 0 ? (
                      <button
                        type="button"
                        aria-pressed={selected}
                        aria-label={`${dayFormatter.format(toUtc(day))}, ${total} ${total === 1 ? "appointment" : "appointments"}`}
                        onClick={() => onSelectDay(selected ? null : day)}
                        className={`${base} font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none ${
                          selected ? "bg-brand text-white" : "text-ink hover:bg-teal-50"
                        } ${isToday && !selected ? "ring-1 ring-brand ring-inset" : ""}`}
                      >
                        {number}
                        <span aria-hidden="true" className="absolute bottom-1 flex gap-0.5">
                          {marker.upcoming > 0 && (
                            <span className={`size-1 rounded-full ${selected ? "bg-white" : "bg-brand"}`} />
                          )}
                          {marker.past > 0 && (
                            <span className={`size-1 rounded-full ${selected ? "bg-white/70" : "bg-slate-400"}`} />
                          )}
                          {marker.cancelled > 0 && (
                            <span className={`size-1 rounded-full ${selected ? "bg-white/70" : "bg-rose-500"}`} />
                          )}
                        </span>
                      </button>
                    ) : (
                      <span
                        className={`${base} ${isToday ? "font-semibold text-brand ring-1 ring-brand ring-inset" : "text-slate-500"}`}
                      >
                        {number}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <ul aria-label="Legend" className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" /> Upcoming
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-slate-400" /> Past
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-rose-500" /> Cancelled
        </li>
      </ul>
    </section>
  );
}
