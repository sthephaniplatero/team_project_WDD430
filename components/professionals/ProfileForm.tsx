"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Circle, ExternalLink, TriangleAlert, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { PageHero } from "@/components/layout/PageHero";
import { WorkingHoursEditor } from "@/components/professionals/WorkingHoursEditor";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Toast } from "@/components/ui/Toast";
import { readApiError } from "@/lib/api-client";
import { CATEGORIES } from "@/lib/constants";
import { profileCompleteness } from "@/lib/profile-completeness";
import { formatHoursRange, formatWorkingDays } from "@/lib/schedule-format";
import {
  professionalProfileSchema,
  type ProfessionalProfileInput,
} from "@/lib/validations/professional";

type ProfileFormProps = {
  professional: {
    id: string;
    name: string;
    image: string | null;
    phone: string;
    profile: Omit<ProfessionalProfileInput, "phone">;
  };
};

const PROFILE_FIELDS = [
  "headline",
  "bio",
  "category",
  "phone",
  "location",
  "workingDays",
  "workingHoursStart",
  "workingHoursEnd",
  "timezone",
] as const satisfies readonly (keyof ProfessionalProfileInput)[];

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function ProfileForm({ professional }: ProfileFormProps) {
  const idPrefix = useId();
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const dismissNotice = useCallback(() => setNotice(null), []);
  const {
    control,
    register,
    handleSubmit,
    setError,
    setValue,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfessionalProfileInput>({
    resolver: zodResolver(professionalProfileSchema),
    defaultValues: {
      ...professional.profile,
      phone: professional.phone,
      workingDays: [...professional.profile.workingDays],
    },
  });

  const live = useWatch({ control });
  const completeness = profileCompleteness({
    headline: live.headline ?? "",
    bio: live.bio ?? "",
    location: live.location ?? "",
    phone: live.phone ?? "",
    workingDays: live.workingDays ?? [],
  });

  const fieldProps = (name: keyof ProfessionalProfileInput) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${idPrefix}-${name}-error` : undefined,
    className: errors[name] ? "border-danger focus:border-danger focus:ring-red-50" : "",
  });

  async function onSubmit(values: ProfessionalProfileInput) {
    setFormError("");
    try {
      const response = await fetch(`/api/professionals/${professional.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        const apiError = await readApiError(response);
        if (apiError.fields) {
          for (const [name, message] of Object.entries(apiError.fields)) {
            if ((PROFILE_FIELDS as readonly string[]).includes(name)) {
              setError(name as keyof ProfessionalProfileInput, { message });
            } else {
              setFormError(message);
            }
          }
        } else {
          setFormError(apiError.message);
        }
        return;
      }

      // The saved values become the new baseline, so "unsaved changes" clears.
      reset(values);
      setNotice("Your profile and working hours have been saved.");
      router.refresh();
    } catch {
      setFormError("We couldn't save your profile. Check your connection and try again.");
    }
  }

  function fieldError(name: keyof ProfessionalProfileInput) {
    const message = errors[name]?.message;
    return message ? (
      <p id={`${idPrefix}-${name}-error`} className="text-caption font-medium text-danger">
        {message}
      </p>
    ) : null;
  }

  const section = "surface-card flex flex-col gap-5 p-5 sm:p-7";
  const bioLength = (live.bio ?? "").length;
  const headline = (live.headline ?? "").trim();

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col" aria-busy={isSubmitting || undefined}>
      <PageHero
        crumbs={[{ label: "Workspace", href: "/dashboard" }, { label: "Profile" }]}
        title="Edit your profile"
        description="Keep your details and availability up to date so clients know when and how to book you."
        icon={<UserRound className="size-9" strokeWidth={1.5} />}
      >
        <Link
          href={`/professionals/${professional.id}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/15 px-4 text-sm font-semibold text-white ring-1 ring-white/30 backdrop-blur-sm transition-colors hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
        >
          View public profile
          <ExternalLink aria-hidden="true" className="size-4" />
        </Link>
      </PageHero>

      <div className="relative z-10 -mt-14 grid items-start gap-6 sm:-mt-16 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6">
          {formError && (
            <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 shadow-sm">
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {formError}
            </p>
          )}

          <section className={section} aria-labelledby={`${idPrefix}-details-heading`}>
            <div>
              <h2 id={`${idPrefix}-details-heading`} className="text-heading-3 font-semibold text-ink">
                Profile details
              </h2>
              <p className="mt-1 text-sm text-muted">This information appears on your public profile.</p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${idPrefix}-headline`} className="text-sm font-semibold text-ink">
                Headline
              </label>
              <Input
                id={`${idPrefix}-headline`}
                maxLength={80}
                placeholder="e.g. Math & Physics Tutor"
                {...register("headline")}
                {...fieldProps("headline")}
                aria-describedby={`${idPrefix}-headline-help${errors.headline ? ` ${idPrefix}-headline-error` : ""}`}
              />
              <div className="flex items-start justify-between gap-3">
                <p id={`${idPrefix}-headline-help`} className="text-caption text-muted">
                  A short introduction, up to 80 characters.
                </p>
                <span className="text-caption text-muted tabular-nums">{headline.length}/80</span>
              </div>
              {fieldError("headline")}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${idPrefix}-category`} className="text-sm font-semibold text-ink">
                  Category
                </label>
                <Select id={`${idPrefix}-category`} {...register("category")} {...fieldProps("category")}>
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {capitalize(category)}
                    </option>
                  ))}
                </Select>
                {fieldError("category")}
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${idPrefix}-phone`} className="text-sm font-semibold text-ink">
                  Phone <span className="font-normal text-muted">(optional)</span>
                </label>
                <Input
                  id={`${idPrefix}-phone`}
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="+254712345678"
                  {...register("phone")}
                  {...fieldProps("phone")}
                />
                {fieldError("phone")}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${idPrefix}-location`} className="text-sm font-semibold text-ink">
                Location
              </label>
              <Input
                id={`${idPrefix}-location`}
                maxLength={120}
                autoComplete="address-level2"
                placeholder="e.g. Nairobi, Kenya"
                {...register("location")}
                {...fieldProps("location")}
              />
              {fieldError("location")}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${idPrefix}-bio`} className="text-sm font-semibold text-ink">
                Bio
              </label>
              <Textarea
                id={`${idPrefix}-bio`}
                maxLength={1000}
                rows={5}
                placeholder="Tell clients about your experience and approach."
                {...register("bio")}
                {...fieldProps("bio")}
                aria-describedby={`${idPrefix}-bio-help${errors.bio ? ` ${idPrefix}-bio-error` : ""}`}
              />
              <div className="flex items-start justify-between gap-3">
                <p id={`${idPrefix}-bio-help`} className="text-caption text-muted">
                  Up to 1,000 characters.
                </p>
                <span className="text-caption text-muted tabular-nums">{bioLength}/1000</span>
              </div>
              {fieldError("bio")}
            </div>
          </section>

          <section className="surface-card p-5 sm:p-7">
            <WorkingHoursEditor
              control={control}
              register={register}
              setValue={setValue}
              errors={errors}
              idPrefix={idPrefix}
            />
          </section>
        </div>

        <aside className="flex flex-col gap-6 lg:sticky lg:top-6" aria-label="Profile preview and progress">
          <div className="surface-card overflow-hidden">
            <div aria-hidden="true" className="h-16 bg-gradient-to-br from-teal-800 via-brand to-brand-container" />
            <div className="-mt-9 flex flex-col items-center gap-1 px-5 pb-5 text-center">
              <Avatar name={professional.name} src={professional.image} size="lg" className="size-[4.5rem] border-4 border-white text-lg" />
              <p className="mt-2 text-heading-3 font-semibold text-ink">{professional.name}</p>
              <p className="text-body-sm text-muted">{headline || "Your headline appears here"}</p>
              <span className="mt-2 rounded-full bg-teal-50 px-3 py-1 text-caption font-semibold text-brand">
                {capitalize(live.category ?? "")}
              </span>
              <dl className="mt-4 w-full divide-y divide-slate-200 text-left text-sm">
                <div className="flex justify-between gap-3 py-2">
                  <dt className="text-muted">Location</dt>
                  <dd className="truncate font-medium text-ink">{live.location?.trim() || "—"}</dd>
                </div>
                <div className="flex justify-between gap-3 py-2">
                  <dt className="text-muted">Days</dt>
                  <dd className="font-medium text-ink">{formatWorkingDays(live.workingDays ?? [])}</dd>
                </div>
                <div className="flex justify-between gap-3 py-2">
                  <dt className="text-muted">Hours</dt>
                  <dd className="font-medium text-ink">
                    {formatHoursRange(live.workingHoursStart ?? "", live.workingHoursEnd ?? "")}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="surface-card p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-ink">Profile strength</h2>
              <span className="text-heading-3 font-bold text-brand tabular-nums">{completeness.percent}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="Profile completeness"
              aria-valuenow={completeness.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand to-brand-container transition-[width] duration-300"
                style={{ width: `${completeness.percent}%` }}
              />
            </div>
            <ul className="mt-4 flex flex-col gap-2">
              {completeness.items.map((item) => (
                <li key={item.key} className={`flex items-center gap-2 text-sm ${item.done ? "text-muted" : "text-ink"}`}>
                  {item.done ? (
                    <Check aria-hidden="true" className="size-4 text-emerald-600" strokeWidth={2.5} />
                  ) : (
                    <Circle aria-hidden="true" className="size-4 text-slate-300" />
                  )}
                  <span className={item.done ? "line-through" : ""}>{item.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      <div className="sticky bottom-4 z-20 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card/95 px-5 py-3 shadow-lg ring-1 ring-slate-900/10 backdrop-blur">
        <p className="text-sm text-muted" aria-live="polite">
          {isDirty ? (
            <span className="font-medium text-amber-700">You have unsaved changes</span>
          ) : (
            "All changes saved"
          )}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" disabled={!isDirty || isSubmitting} onClick={() => reset()}>
            Discard
          </Button>
          <Button type="submit" variant="accent" loading={isSubmitting} disabled={!isDirty} className="sm:min-w-40">
            Save changes
          </Button>
        </div>
      </div>

      <Toast message={notice} onDismiss={dismissNotice} />
    </form>
  );
}
