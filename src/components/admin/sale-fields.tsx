import { ROLL_LIMITS } from '@/lib/admin/constants';
import { PhotoInput } from './photo-input';
import { PhotoUnavailable } from './photo-unavailable';
import { Field } from './ui';

type SaleFieldsProps = {
  /** Products on sale, labelled with finish and warranty years. */
  products: { id: string; label: string }[];
  /** Allowed installation dates (YYYY-MM-DD), the same range the server accepts. */
  dates: { min: string; max: string };
  maxAgeDays: number;
  notesMaxLength: number;
  /** Whether photo storage is set up; without it the photo field explains why it is unavailable. */
  photos: { enabled: boolean; accept: string };
};

/** The sale itself: product, area, installer, film, date, card details and photo. */
export function SaleFields({ products, dates, maxAgeDays, notesMaxLength, photos }: SaleFieldsProps) {
  return (
    <>
      <Field label="Product" hint="Sets the warranty period.">
        <select className="c-input" name="productId" defaultValue="" required>
          <option value="" disabled>
            Choose a product
          </option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Area covered" hint="e.g. Full front, hood, fenders, mirrors">
        <input className="c-input" name="area" autoComplete="off" maxLength={200} required />
      </Field>
      <Field label="Fitted by" hint="Name of the installer, printed on the card.">
        <input className="c-input" name="installer" autoComplete="off" minLength={2} maxLength={100} required />
      </Field>
      <Field label="Metres used" half>
        <input
          className="c-input"
          type="number"
          name="metresUsed"
          min={ROLL_LIMITS.lengthM.min}
          max={ROLL_LIMITS.lengthM.max}
          step={0.01}
          inputMode="decimal"
          required
        />
      </Field>
      <Field label="LOT number" hint="Optional, from the roll label." half>
        <input className="c-input" name="lotNumber" autoComplete="off" maxLength={40} />
      </Field>
      <Field label="Installation date" hint={`Today or up to ${maxAgeDays} days ago.`} half>
        <input
          className="c-input"
          type="date"
          name="installedAt"
          defaultValue={dates.max}
          min={dates.min}
          max={dates.max}
          required
        />
      </Field>
      <Field label="Hidden tag" hint="Optional, the number on the tag hidden on the car." half>
        <input className="c-input" name="hiddenTag" autoComplete="off" maxLength={40} />
      </Field>
      <Field label="Notes" hint="Optional, printed on the warranty card.">
        <textarea className="c-input" name="notes" rows={3} maxLength={notesMaxLength} />
      </Field>
      <Field label="Vehicle photo" hint="Optional, printed on the warranty card. You can also add it later.">
        {photos.enabled ? <PhotoInput accept={photos.accept} /> : <PhotoUnavailable />}
      </Field>
    </>
  );
}
