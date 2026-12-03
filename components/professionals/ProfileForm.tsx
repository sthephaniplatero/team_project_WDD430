"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { WorkingHoursEditor } from "@/components/professionals/WorkingHoursEditor";
import { readApiError } from "@/lib/api-client";
import { CATEGORIES } from "@/lib/constants";
import {
  professionalProfileSchema,
  type ProfessionalProfileInput,
} from "@/lib/validations/professional";

type ProfileFormProps = {
  professional: {
    id: string;
    name: string;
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

export function ProfileForm({ professional }: ProfileFormProps) {
  const idPrefix = useId();
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const [saved, setSaved] = useState(false);
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProfessionalProfileInput>({
    resolver: zodResolver(professionalProfileSchema),
    defaultValues: {
      ...professional.profile,
      phone: professional.phone,
      workingDays: [...professional.profile.workingDays],
    },
  });

  const fieldProps = (name: keyof ProfessionalProfileInput) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${idPrefix}-${name}-error` : undefined,
    className: errors[name] ? "border-danger focus:border-danger focus:ring-red-50" : "",
  });

  async function onSubmit(values: ProfessionalProfileInput) {
    setFormError("");
    setSaved(false);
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

      setSaved(true);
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

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="flex flex-col gap-6"
      aria-busy={isSubmitting || undefined}
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-caption font-semibold uppercase tracking-wider text-brand">
            Your public presence
          </p>
          <h1 className="mt-1 text-headline-lg-mobile text-ink md:text-headline-lg">
            Edit your profile
          </h1>
          <p className="mt-2 text-body text-muted">
            Keep your details and availability up to date for clients.
          </p>
        </div>
        <Link
          href={`/professionals/${professional.id}`}
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-outline-variant bg-card px-4 py-2 text-sm font-semibold text-brand hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        >
          View public profile
        </Link>
      </header>

      {formError && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {formError}
        </p>
      )}
      {saved && (
        <p role="status" aria-live="polite" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          Your profile and working hours have been saved.
        </p>
      )}

      <section className="flex flex-col gap-5 rounded-2xl border border-outline-variant bg-card p-5 shadow-sm sm:p-7" aria-labelledby={`${idPrefix}-details-heading`}>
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
          <p id={`${idPrefix}-headline-help`} className="text-caption text-muted">
            A short introduction, up to 80 characters.
          </p>
          {fieldError("headline")}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${idPrefix}-category`} className="text-sm font-semibold text-ink">
              Category
            </label>
            <Select
              id={`${idPrefix}-category`}
              {...register("category")}
              {...fieldProps("category")}
            >
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category.charAt(0).toUpperCase() + category.slice(1)}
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
          <p id={`${idPrefix}-bio-help`} className="text-caption text-muted">
            Up to 1,000 characters.
          </p>
          {fieldError("bio")}
        </div>
      </section>

      <section className="rounded-2xl border border-outline-variant bg-card p-5 shadow-sm sm:p-7">
        <WorkingHoursEditor
          control={control}
          register={register}
          errors={errors}
          idPrefix={idPrefix}
        />
      </section>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button
          type="submit"
          variant="accent"
          loading={isSubmitting}
          className="sm:min-w-40"
        >
          Save changes
        </Button>
      </div>
    </form>
  );
}
