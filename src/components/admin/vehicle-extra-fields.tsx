import { Field } from './ui';

/** Trim and VIN: optional vehicle details printed on the warranty card. */
export function VehicleExtraFields() {
  return (
    <>
      <Field label="Trim (optional)" half>
        <input className="c-input" name="trim" autoComplete="off" placeholder="GXR" maxLength={40} />
      </Field>
      <Field label="VIN (optional)" hint="17 characters, on the windscreen or registration card." half>
        <input
          className="c-input"
          name="vin"
          dir="ltr"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          minLength={17}
          maxLength={20}
        />
      </Field>
    </>
  );
}
