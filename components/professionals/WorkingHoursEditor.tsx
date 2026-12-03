import { useController, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { Input } from "@/components/ui/Input";
import type { ProfessionalProfileInput } from "@/lib/validations/professional";

const DAYS = [
  { value: 0, label: "Sunday" },
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
];

type WorkingHoursEditorProps = {
  control: Control<ProfessionalProfileInput>;
  register: UseFormRegister<ProfessionalProfileInput>;
  errors: FieldErrors<ProfessionalProfileInput>;
  idPrefix: string;
};

export function WorkingHoursEditor({
  control,
  register,
  errors,
  idPrefix,
}: WorkingHoursEditorProps) {
  const { field: workingDays } = useController({ control, name: "workingDays" });
  const startId = `${idPrefix}-workingHoursStart`;
  const endId = `${idPrefix}-workingHoursEnd`;
  const timezoneId = `${idPrefix}-timezone`;

  return (
    <fieldset className="flex flex-col gap-5">
      <legend className="text-heading-3 font-semibold text-ink">Working hours</legend>
      <p className="-mt-3 text-sm text-muted">
        Choose the days and local hours when clients can book you.
      </p>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-semibold text-ink">Working days</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DAYS.map((day) => (
            <label
              key={day.value}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-outline-variant bg-card px-3 py-2 text-sm text-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand"
            >
              <input
                type="checkbox"
                name={workingDays.name}
                ref={workingDays.ref}
                checked={workingDays.value.includes(day.value)}
                onBlur={workingDays.onBlur}
                onChange={(event) => {
                  const nextDays = event.target.checked
                    ? [...workingDays.value, day.value]
                    : workingDays.value.filter((value) => value !== day.value);
                  workingDays.onChange(nextDays.sort((a, b) => a - b));
                }}
                aria-describedby={
                  errors.workingDays ? `${idPrefix}-workingDays-error` : undefined
                }
                className="size-4 accent-brand"
              />
              {day.label}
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
          <label htmlFor={startId} className="text-sm font-semibold text-ink">
            Start time
          </label>
          <Input
            id={startId}
            type="time"
            aria-invalid={Boolean(errors.workingHoursStart)}
            aria-describedby={errors.workingHoursStart ? `${startId}-error` : undefined}
            className={errors.workingHoursStart ? "border-danger focus:border-danger focus:ring-red-50" : ""}
            {...register("workingHoursStart")}
          />
          {errors.workingHoursStart?.message && (
            <p id={`${startId}-error`} className="text-caption font-medium text-danger">
              {errors.workingHoursStart.message}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={endId} className="text-sm font-semibold text-ink">
            End time
          </label>
          <Input
            id={endId}
            type="time"
            aria-invalid={Boolean(errors.workingHoursEnd)}
            aria-describedby={errors.workingHoursEnd ? `${endId}-error` : undefined}
            className={errors.workingHoursEnd ? "border-danger focus:border-danger focus:ring-red-50" : ""}
            {...register("workingHoursEnd")}
          />
          {errors.workingHoursEnd?.message && (
            <p id={`${endId}-error`} className="text-caption font-medium text-danger">
              {errors.workingHoursEnd.message}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={timezoneId} className="text-sm font-semibold text-ink">
          Time zone
        </label>
        <Input
          id={timezoneId}
          autoComplete="off"
          placeholder="Africa/Nairobi"
          aria-invalid={Boolean(errors.timezone)}
          aria-describedby={errors.timezone ? `${timezoneId}-error` : `${timezoneId}-help`}
          className={errors.timezone ? "border-danger focus:border-danger focus:ring-red-50" : ""}
          {...register("timezone")}
        />
        <p id={`${timezoneId}-help`} className="text-caption text-muted">
          Use an IANA time zone, for example Africa/Nairobi or America/New_York.
        </p>
        {errors.timezone?.message && (
          <p id={`${timezoneId}-error`} className="text-caption font-medium text-danger">
            {errors.timezone.message}
          </p>
        )}
      </div>
    </fieldset>
  );
}
