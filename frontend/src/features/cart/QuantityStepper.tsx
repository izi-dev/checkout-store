import { MinusIcon, PlusIcon } from '../../shared/ui/icons';

interface QuantityStepperProps {
  value: number;
  max: number;
  label: string;
  onChange: (value: number) => void;
}

export function QuantityStepper({ value, max, label, onChange }: QuantityStepperProps) {
  return (
    <div className="stepper" role="group" aria-label={`Cantidad de ${label}`}>
      <button
        type="button"
        className="stepper__button"
        aria-label="Disminuir cantidad"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <MinusIcon size={16} />
      </button>
      <output className="stepper__value" aria-live="polite">
        {value}
      </output>
      <button
        type="button"
        className="stepper__button"
        aria-label="Aumentar cantidad"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <PlusIcon size={16} />
      </button>
    </div>
  );
}
