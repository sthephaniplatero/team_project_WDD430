import { Clock3, Globe2 } from "lucide-react";
import {
  useController,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from "react-hook-form";
import { Input } from "@/components/ui/Input";
import { formatHoursRange, formatWorkingDays, minutesBetween } from "@/lib/schedule-format";
import { formatMinutes } from "@/lib/time-format";
import type { ProfessionalProfileInput } from "@/lib/validations/professional";

// Monday first, like most calendars.
const DAYS = [
  { value: 1, short: "Mon", label: "Monday" },
  { value: 2, short: "Tue", label: "Tuesday" },
  { value: 3, short: "Wed", label: "Wednesday" },
  { value: 4, short: "Thu", label: "Thursday" },
  { value: 5, short: "Fri", label: "Friday" },
  { value: 6, short: "Sat", label: "Saturday" },
  { value: 0, short: "Sun", label: "Sunday" },
];

const PRESETS = [
  { label: "Weekdays", days: [1, 2, 3, 4, 5] },
  { label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
  { label: "Weekend", days: [0, 6] },
];

type WorkingHoursEditorProps = {
  control: Control<ProfessionalProfileInput>;
  register: UseFormRegister<ProfessionalProfileInput>;
  setValue: UseFormSetValue<ProfessionalProfileInput>;
  errors: FieldErrors<ProfessionalProfileInput>;
  idPrefix: string;
};

const inputError = "border-danger focus:border-danger focus:ring-red-50";

export function WorkingHoursEditor({ control, register, setValue, errors, idPrefix }: WorkingHoursEditorProps) {
  const { field: workingDays } = useController({ control, name: "workingDays" });
  const [start, end] = useWatch({ control, name: ["workingHoursStart", "workingHoursEnd"] });
  const startId = `${idPrefix}-workingHoursStart`;
  const endId = `${idPrefix}-workingHoursEnd`;
  const timezoneId = `${idPrefix}-timezone`;

  const minutes = minutesBetween(start ?? "", end ?? "");
  const selected = workingDays.value as number[];
  const sameAs = (days: number[]) =>
    days.length === selected.length && days.every((d) => selected.includes(d));

  function useMyTimeZone() {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone) setValue("timezone", zone, { shouldDirty: true, shouldValidate: true });
  }

  return (
    <fieldset className="flex flex-col gap-6">
      <legend className="flex items-center gap-3 text-heading-3 font-semibold text-ink">
        <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <Clock3 className="size-5" strokeWidth={1.75} />
        </span>
        Working hours
      </legend>
      <p className="-mt-3 text-sm text-muted">Choose the days and local hours when clients can book you.</p>

      <fieldset className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <legend className="text-sm font-semibold text-ink">Working days</legend>
          <div className="flex flex-wrap gap-1.5" aria-label="Quick selection" role="group">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                aria-pressed={sameAs(preset.days)}
                onClick={() => workingDays.onChange([...preset.days].sort((a, b) => a - b))}
                className={`min-h-8 rounded-full px-3 text-caption font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none ${
                  sameAs(preset.days) ? "bg-brand text-white" : "bg-surface-container-low text-slate-700 hover:bg-slate-200"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {DAYS.map((day) => (
            <label key={day.value} className="cursor-pointer" title={day.label}>
              <input
                type="checkbox"
                name={workingDays.name}
                ref={workingDays.ref}
                checked={selected.includes(day.value)}
                onBlur={workingDays.onBlur}
                onChange={(event) => {
                  const next = event.target.checked
                    ? [...selected, day.value]
                    : selected.filter((value) => value !== day.value);
                  workingDays.onChange(next.sort((a, b) => a - b));
                }}
                aria-label={day.label}
                aria-describedby={errors.workingDays ? `${idPrefix}-workingDays-error` : undefined}
                className="peer sr-only"
              />
              <span className="flex min-h-12 items-center justify-center rounded-xl border border-outline-variant bg-card text-sm font-semibold text-slate-600 transition-colors hover:border-brand peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2">
                {day.short}
              </span>
            </label>
          ))}
        </div>
        {errors.workingDays?.message && (
          <p id={`${idPrefix}-workingDays-error`} className="text-caption font-medium text-danger" role="alert">
            {errors.workingDays.message}
          </p>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={startId} className="text-sm font-semibold text-ink">Start time</label>
          <Input
            id={startId}
            type="time"
            aria-invalid={Boolean(errors.workingHoursStart)}
            aria-describedby={errors.workingHoursStart ? `${startId}-error` : undefined}
            className={errors.workingHoursStart ? inputError : ""}
            {...register("workingHoursStart")}
          />
          {errors.workingHoursStart?.message && (
            <p id={`${startId}-error`} className="text-caption font-medium text-danger">{errors.workingHoursStart.message}</p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={endId} className="text-sm font-semibold text-ink">End time</label>
          <Input
            id={endId}
            type="time"
            aria-invalid={Boolean(errors.workingHoursEnd)}
            aria-describedby={errors.workingHoursEnd ? `${endId}-error` : undefined}
            className={errors.workingHoursEnd ? inputError : ""}
            {...register("workingHoursEnd")}
          />
          {errors.workingHoursEnd?.message && (
            <p id={`${endId}-error`} className="text-caption font-medium text-danger">{errors.workingHoursEnd.message}</p>
          )}
        </div>
      </div>

      <p className="rounded-xl bg-surface-container-low px-4 py-3 text-sm text-slate-700">
        <span className="font-semibold text-ink">{formatWorkingDays(selected)}</span>
        {" · "}
        {formatHoursRange(start ?? "", end ?? "")}
        {minutes ? <span className="text-muted"> ({formatMinutes(minutes)} a day)</span> : null}
      </p>

      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={timezoneId} className="text-sm font-semibold text-ink">Time zone</label>
          <button
            type="button"
            onClick={useMyTimeZone}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-caption font-semibold text-brand hover:bg-teal-50 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            <Globe2 aria-hidden="true" className="size-3.5" />
            Use my time zone
          </button>
        </div>
        <Input
          id={timezoneId}
          autoComplete="off"
          placeholder="Africa/Nairobi"
          aria-invalid={Boolean(errors.timezone)}
          aria-describedby={errors.timezone ? `${timezoneId}-error` : `${timezoneId}-help`}
          className={errors.timezone ? inputError : ""}
          {...register("timezone")}
        />
        <p id={`${timezoneId}-help`} className="text-caption text-muted">
          Use an IANA time zone, for example Africa/Nairobi or America/New_York.
        </p>
        {errors.timezone?.message && (
          <p id={`${timezoneId}-error`} className="text-caption font-medium text-danger">{errors.timezone.message}</p>
        )}
      </div>
    </fieldset>
  );
}
