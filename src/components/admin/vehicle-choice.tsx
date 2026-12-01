'use client';

import { useState } from 'react';
import { Field } from './ui';
import { VehicleFields } from './vehicle-fields';

type VehicleChoiceProps = {
  vehicles: { id: string; label: string }[];
  /** Value of the "+ Add a new vehicle" option; must match what the server action expects. */
  newValue: string;
};

/**
 * The car the sale is for: one of the customer's cars, or "+ Add a new vehicle", which shows the car
 * fields so it is added together with the sale. A customer without a car starts on a new one.
 */
export function VehicleChoice({ vehicles, newValue }: VehicleChoiceProps) {
  const [choice, setChoice] = useState(vehicles.length === 0 ? newValue : vehicles.length === 1 ? vehicles[0]!.id : '');
  return (
    <>
      <Field label="Vehicle">
        <select
          className="c-input"
          name="vehicleId"
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
          required
        >
          <option value="" disabled>
            Choose a vehicle
          </option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
          <option value={newValue}>+ Add a new vehicle</option>
        </select>
      </Field>
      {choice === newValue && (
        <>
          <div className="c-admin-form-section">
            <h3>New vehicle</h3>
            <p>Saved to the customer together with the sale.</p>
          </div>
          <VehicleFields />
          <div className="c-admin-form-section">
            <h3>Sale</h3>
          </div>
        </>
      )}
    </>
  );
}
