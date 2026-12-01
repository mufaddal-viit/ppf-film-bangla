import { Field } from './ui';
import { VehicleExtraFields } from './vehicle-extra-fields';

type VehicleFieldsProps = {
  /** Every field optional (add customer); make and model become required once any field is filled. */
  optional?: boolean;
};

/** Make, model, year, plate, trim and VIN. Shared by every form that adds a car. */
export function VehicleFields({ optional }: VehicleFieldsProps) {
  return (
    <>
      <Field label="Make" half>
        <input
          className="c-input"
          name="make"
          autoComplete="off"
          autoCapitalize="words"
          placeholder="Toyota"
          maxLength={40}
          required={!optional}
        />
      </Field>
      <Field label="Model" half>
        <input
          className="c-input"
          name="model"
          autoComplete="off"
          autoCapitalize="words"
          placeholder="Land Cruiser"
          maxLength={40}
          required={!optional}
        />
      </Field>
      <Field label="Year (optional)" half>
        <input className="c-input" name="year" inputMode="numeric" autoComplete="off" maxLength={4} />
      </Field>
      <Field label="Plate (optional)" half>
        <input
          className="c-input"
          name="plate"
          dir="ltr"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
        />
      </Field>
      <VehicleExtraFields />
    </>
  );
}
