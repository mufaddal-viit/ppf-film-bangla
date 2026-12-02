/** Date formatting for the admin panel, in the business timezone from config/site.ts. */
export function adminDates(timeZone: string) {
  const dateTime = new Intl.DateTimeFormat('en-GB', { timeZone, dateStyle: 'medium', timeStyle: 'short' });
  const date = new Intl.DateTimeFormat('en-GB', { timeZone, dateStyle: 'medium' });
  // Follow-up dates are stored at midday UTC and mean a calendar day, not a moment.
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', dateStyle: 'medium' });
  return {
    dateTime: (value: Date) => dateTime.format(value),
    date: (value: Date) => date.format(value),
    day: (value: Date) => day.format(value),
  };
}

/** "Sara Al Mansoori" -> "SA", for avatar circles. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? (words.at(-1)?.[0] ?? '') : '')).toUpperCase() || '?';
}

const measure = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });

/** 12.5 -> "12.5 m", for film lengths. */
export function metres(value: number): string {
  return `${measure.format(value)} m`;
}

/** "152 cm × 15 m", as printed on a roll and on the warranty card. */
export function rollSize(roll: { widthCm: number; lengthM: number }): string {
  return `${measure.format(roll.widthCm)} cm × ${metres(roll.lengthM)}`;
}

/** Metres still on a roll. Rounded, because repeated cuts would otherwise leave floating-point dust. */
export function rollRemaining(roll: { lengthM: number; usedM: number }): number {
  return Math.max(0, Math.round((roll.lengthM - roll.usedM) * 100) / 100);
}

/** "apex-clear-ppf" -> "Apex clear ppf", for slugs that have no display name to hand. */
export function humanize(slug: string): string {
  const text = slug.replaceAll('-', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Product choices for a sale form: "Phantom Clear PPF (Gloss), 10 years". */
export function productOptions(products: { id: string; name: string; finish: string; warrantyYears: number }[]) {
  return products.map((p) => ({
    id: p.id,
    label: `${p.name} (${p.finish}), ${p.warrantyYears} ${p.warrantyYears === 1 ? 'year' : 'years'}`,
  }));
}
