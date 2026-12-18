/**
 * renderer/views/ui/NumberInput -- Clamped numeric stepper and spinbutton input primitive.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; never imports model/ or stores)
 * Invariant: Clamps all stepped and typed values between optional min and max bounds.
 */
import IconMinus from '@tabler/icons-react/icons/IconMinus';
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import type { ChangeEvent } from 'react';
import { useId } from 'react';
import './atoms.css';

export interface NumberInputProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  label?: string;
  ariaLabel?: string;
  state?: string;
  className?: string;
  /** Unit shown after the value (for example `%`). The field becomes a text input that parses the number back out. */
  suffix?: string;
}

function clampValue(raw_value: number, min?: number, max?: number): number {
  let clamped = raw_value;
  if (min !== undefined && clamped < min) {
    clamped = min;
  }
  if (max !== undefined && clamped > max) {
    clamped = max;
  }
  return clamped;
}

function roundToStepPrecision(raw_value: number, step_value: number): number {
  const step_text = String(step_value);
  const decimal_index = step_text.indexOf('.');
  if (decimal_index === -1) {
    return raw_value;
  }
  const precision = step_text.length - decimal_index - 1;
  return Number(raw_value.toFixed(precision));
}

/**
 * Render a numeric input with Decrease/Increase stepper buttons and min/max clamping.
 */
export const NumberInput = ({
  value,
  onChange,
  min,
  max,
  step = 1,
  disabled = false,
  label,
  ariaLabel,
  state,
  className,
  suffix
}: NumberInputProps) => {
  const input_id = useId();
  const safe_step = step > 0 ? step : 1;
  const is_at_min = min !== undefined && value <= min;
  const is_at_max = max !== undefined && value >= max;
  const field_class = className ? `ui-number-field ${className}` : 'ui-number-field';

  const handleStep = (delta: number): void => {
    if (disabled) {
      return;
    }
    const next_value = roundToStepPrecision(value + delta, safe_step);
    onChange(clampValue(next_value, min, max));
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const raw_text = suffix ? event.target.value.split(suffix).join('').trim() : event.target.value;
    if (raw_text === '') {
      return;
    }
    const parsed = Number(raw_text);
    if (Number.isFinite(parsed)) {
      onChange(clampValue(parsed, min, max));
    }
  };

  return (
    <div className={field_class} data-state={state}>
      {label && (
        <label htmlFor={input_id} className="ui-number-label">
          {label}
        </label>
      )}
      <div className="ui-number-group" data-disabled={disabled ? 'true' : 'false'}>
        <button
          type="button"
          aria-label="Decrease"
          className="ui-number-btn"
          disabled={disabled || is_at_min}
          onClick={() => handleStep(-safe_step)}
        >
          <IconMinus size={14} stroke={2} aria-hidden="true" />
        </button>
        <input
          id={input_id}
          type={suffix ? 'text' : 'number'}
          inputMode={suffix ? 'decimal' : undefined}
          role="spinbutton"
          className="ui-number-input"
          aria-label={ariaLabel}
          value={suffix ? `${value}${suffix}` : value}
          min={suffix ? undefined : min}
          max={suffix ? undefined : max}
          step={suffix ? undefined : safe_step}
          disabled={disabled}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          onChange={handleInputChange}
        />
        <button
          type="button"
          aria-label="Increase"
          className="ui-number-btn"
          disabled={disabled || is_at_max}
          onClick={() => handleStep(safe_step)}
        >
          <IconPlus size={14} stroke={2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
