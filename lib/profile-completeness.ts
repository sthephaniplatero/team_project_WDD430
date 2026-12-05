/**
 * How complete a professional's public profile is, shown as a meter beside the editor.
 * Pure, so it is unit-tested.
 */
export type CompletenessInput = {
  headline: string;
  bio: string;
  location: string;
  phone: string;
  workingDays: readonly number[];
};

export type CompletenessItem = { key: keyof CompletenessInput; label: string; done: boolean };

/** A bio shorter than this still reads as a placeholder. */
export const MIN_BIO_LENGTH = 50;

export function profileCompleteness(values: CompletenessInput): { percent: number; items: CompletenessItem[] } {
  const items: CompletenessItem[] = [
    { key: "headline", label: "Add a headline", done: values.headline.trim().length > 0 },
    { key: "bio", label: `Write a bio (${MIN_BIO_LENGTH}+ characters)`, done: values.bio.trim().length >= MIN_BIO_LENGTH },
    { key: "location", label: "Say where you work", done: values.location.trim().length > 0 },
    { key: "phone", label: "Add a phone number", done: values.phone.trim().length > 0 },
    { key: "workingDays", label: "Choose your working days", done: values.workingDays.length > 0 },
  ];
  const done = items.filter((item) => item.done).length;
  return { percent: Math.round((done / items.length) * 100), items };
}
