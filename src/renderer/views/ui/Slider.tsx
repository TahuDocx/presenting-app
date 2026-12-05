/**
 * renderer/views/ui/Slider -- Radix Slider primitive with studio track, range, and thumb styling.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; never imports model/ or stores)
 * Invariant: Uses Radix Slider for accessible role="slider" and keyboard arrow navigation.
 */
import * as SliderPrimitive from '@radix-ui/react-slider';
import './atoms.css';

export interface SliderProps {
  value?: number[];
  defaultValue?: number[];
  onValueChange?: (value: number[]) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  ariaLabel?: string;
  state?: string;
  className?: string;
}

/**
 * Render an accessible range slider backed by Radix Slider.
 */
export const Slider = ({
  value,
  defaultValue,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  disabled = false,
  ariaLabel,
  state,
  className
}: SliderProps) => {
  const joined_class = className ? `ui-slider-root ${className}` : 'ui-slider-root';
  const thumb_count = Math.max(1, (value ?? defaultValue ?? [min]).length);

  return (
    <SliderPrimitive.Root
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      data-ui-state={state}
      className={joined_class}
    >
      <SliderPrimitive.Track className="ui-slider-track">
        <SliderPrimitive.Range className="ui-slider-range" />
      </SliderPrimitive.Track>
      {Array.from({ length: thumb_count }, (_, thumb_index) => (
        <SliderPrimitive.Thumb
          key={thumb_index}
          aria-label={ariaLabel}
          className="ui-slider-thumb"
        />
      ))}
    </SliderPrimitive.Root>
  );
};
