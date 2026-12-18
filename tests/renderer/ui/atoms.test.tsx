/**
 * tests/renderer/ui/atoms.test -- Unit and interaction tests for M0.2 Atom & Control UI primitives.
 * Layer: tests/renderer/ui  Rank: 1  (verifies views/ui leaf primitives)
 * Invariant: Tests all 12 primitives, states, ARIA roles, keyboard interactions, NumberInput clamping, and Chip remove.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Badge } from '@/views/ui/Badge';
import { Button } from '@/views/ui/Button';
import { Card } from '@/views/ui/Card';
import { Checkbox } from '@/views/ui/Checkbox';
import { Chip } from '@/views/ui/Chip';
import { Divider } from '@/views/ui/Divider';
import { IconButton } from '@/views/ui/IconButton';
import { NumberInput } from '@/views/ui/NumberInput';
import { Radio, RadioGroup } from '@/views/ui/Radio';
import { Slider } from '@/views/ui/Slider';
import { Spinner } from '@/views/ui/Spinner';
import { Toggle } from '@/views/ui/Toggle';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

describe('M0.2 Atom & Control UI primitives', () => {
  describe('Button', () => {
    it('renders variants and sizes and triggers onClick', async () => {
      const user = userEvent.setup();
      const handleClick = vi.fn();

      render(
        <Button variant="primary" size="lg" state="hover" onClick={handleClick}>
          Present Live
        </Button>
      );

      const button = screen.getByRole('button', { name: 'Present Live' });
      expect(button).toHaveAttribute('data-variant', 'primary');
      expect(button).toHaveAttribute('data-size', 'lg');
      expect(button).toHaveAttribute('data-state', 'hover');
      expect(button).not.toBeDisabled();

      await user.click(button);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('renders loading spinner, sets disabled and aria-busy, and blocks clicks', async () => {
      const user = userEvent.setup();
      const handleClick = vi.fn();

      render(
        <Button variant="danger" loading onClick={handleClick}>
          Deleting
        </Button>
      );

      const button = screen.getByRole('button', { name: /Deleting/i });
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('aria-busy', 'true');
      expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();

      await user.click(button);
      expect(handleClick).not.toHaveBeenCalled();
    });
  });

  describe('IconButton', () => {
    it('sets aria-label and title and renders optional inlineLabel', async () => {
      const user = userEvent.setup();
      const handleClick = vi.fn();

      render(
        <IconButton
          label="Next Slide"
          icon={<span data-testid="next-icon">→</span>}
          variant="primary"
          size="sm"
          inlineLabel="Next"
          onClick={handleClick}
        />
      );

      const button = screen.getByRole('button', { name: 'Next Slide' });
      expect(button).toHaveAttribute('title', 'Next Slide');
      expect(button).toHaveAttribute('data-variant', 'primary');
      expect(button).toHaveAttribute('data-size', 'sm');
      expect(screen.getByTestId('next-icon')).toBeInTheDocument();
      expect(screen.getByText('Next')).toBeInTheDocument();

      await user.click(button);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });
  });

  describe('Toggle', () => {
    it('toggles switch state via click and keyboard Space', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();

      render(<Toggle label="Lock Output" defaultChecked={false} onCheckedChange={handleChange} />);

      const toggle = screen.getByRole('switch', { name: 'Lock Output' });
      expect(toggle).toHaveAttribute('aria-checked', 'false');

      await user.click(toggle);
      expect(toggle).toHaveAttribute('aria-checked', 'true');
      expect(handleChange).toHaveBeenLastCalledWith(true);

      toggle.focus();
      await user.keyboard(' ');
      expect(toggle).toHaveAttribute('aria-checked', 'false');
      expect(handleChange).toHaveBeenLastCalledWith(false);
    });

    it('does not toggle when disabled', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();

      render(<Toggle label="Stage Sync" checked disabled onCheckedChange={handleChange} />);

      const toggle = screen.getByRole('switch', { name: 'Stage Sync' });
      expect(toggle).toBeDisabled();

      await user.click(toggle);
      expect(handleChange).not.toHaveBeenCalled();
    });
  });

  describe('Checkbox', () => {
    it('supports checked, unchecked, and indeterminate states with Tabler icons', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();

      const { rerender } = render(
        <Checkbox label="Include Chords" checked="indeterminate" onCheckedChange={handleChange} />
      );

      const checkbox = screen.getByRole('checkbox', { name: 'Include Chords' });
      expect(checkbox).toHaveAttribute('aria-checked', 'mixed');
      expect(checkbox.querySelector('[data-icon="indeterminate"]')).toBeInTheDocument();

      await user.click(checkbox);
      expect(handleChange).toHaveBeenCalledWith(true);

      rerender(<Checkbox label="Include Chords" checked={true} onCheckedChange={handleChange} />);
      expect(checkbox).toHaveAttribute('aria-checked', 'true');
      expect(checkbox.querySelector('[data-icon="checked"]')).toBeInTheDocument();
    });

    it('toggles via keyboard Space when uncontrolled', async () => {
      const user = userEvent.setup();
      render(<Checkbox label="Auto Shrink" defaultChecked={false} />);

      const checkbox = screen.getByRole('checkbox', { name: 'Auto Shrink' });
      checkbox.focus();
      await user.keyboard(' ');
      expect(checkbox).toHaveAttribute('aria-checked', 'true');
    });
  });

  describe('RadioGroup & Radio', () => {
    it('switches selection on click and keyboard arrow keys', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();

      render(
        <RadioGroup ariaLabel="End of deck action" defaultValue="stop" onValueChange={handleChange}>
          <Radio value="stop" label="Stop" />
          <Radio value="clear" label="Clear" />
          <Radio value="advance" label="Advance" />
        </RadioGroup>
      );

      const group = screen.getByRole('radiogroup', { name: 'End of deck action' });
      expect(group).toBeInTheDocument();

      const stop_radio = screen.getByRole('radio', { name: 'Stop' });
      const clear_radio = screen.getByRole('radio', { name: 'Clear' });
      const advance_radio = screen.getByRole('radio', { name: 'Advance' });

      expect(stop_radio).toHaveAttribute('aria-checked', 'true');

      await user.click(clear_radio);
      expect(clear_radio).toHaveAttribute('aria-checked', 'true');
      expect(handleChange).toHaveBeenLastCalledWith('clear');

      clear_radio.focus();
      await user.keyboard('{ArrowDown>}');
      await waitFor(() => {
        expect(advance_radio).toHaveAttribute('aria-checked', 'true');
      });
      await user.keyboard('{/ArrowDown}');
      expect(handleChange).toHaveBeenLastCalledWith('advance');
    });

    it('respects disabled items', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();

      render(
        <RadioGroup ariaLabel="Background Priority" defaultValue="media" onValueChange={handleChange}>
          <Radio value="media" label="Media" selected />
          <Radio value="slide" label="Slide" disabled />
        </RadioGroup>
      );

      const slide_radio = screen.getByRole('radio', { name: 'Slide' });
      expect(slide_radio).toBeDisabled();

      await user.click(slide_radio);
      expect(handleChange).not.toHaveBeenCalled();
    });
  });

  describe('Spinner', () => {
    it('renders status role with default and custom aria-label', () => {
      const { rerender } = render(<Spinner size="sm" />);
      const spinner = screen.getByRole('status', { name: 'Loading' });
      expect(spinner).toHaveAttribute('data-size', 'sm');

      rerender(<Spinner size="lg" label="Transcoding video" />);
      expect(screen.getByRole('status', { name: 'Transcoding video' })).toHaveAttribute('data-size', 'lg');
    });
  });

  describe('Divider', () => {
    it('renders horizontal and vertical separators', () => {
      const { rerender } = render(<Divider />);
      const separator = screen.getByRole('separator');
      expect(separator).toHaveAttribute('aria-orientation', 'horizontal');

      rerender(<Divider orientation="vertical" />);
      expect(screen.getByRole('separator')).toHaveAttribute('aria-orientation', 'vertical');
    });
  });

  describe('Badge', () => {
    it('renders all tones with expected data-tone attribute', () => {
      const tones = ['neutral', 'accent', 'success', 'warning', 'danger', 'info'] as const;
      render(
        <div>
          {tones.map((tone) => (
            <Badge key={tone} tone={tone}>
              {tone}
            </Badge>
          ))}
        </div>
      );

      for (const tone of tones) {
        expect(screen.getByText(tone)).toHaveAttribute('data-tone', tone);
      }
    });
  });

  describe('Chip', () => {
    it('calls onRemove without triggering onClick when remove button is clicked', async () => {
      const user = userEvent.setup();
      const handleClick = vi.fn();
      const handleRemove = vi.fn();

      render(
        <Chip selected onClick={handleClick} onRemove={handleRemove}>
          Worship
        </Chip>
      );

      const trigger = screen.getByRole('button', { name: 'Worship' });
      expect(trigger).toHaveAttribute('aria-pressed', 'true');
      expect(trigger.closest('[data-selected="true"]')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Remove' }));
      expect(handleRemove).toHaveBeenCalledTimes(1);
      expect(handleClick).not.toHaveBeenCalled();

      await user.click(trigger);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('blocks interactions when disabled', async () => {
      const user = userEvent.setup();
      const handleClick = vi.fn();
      const handleRemove = vi.fn();

      render(
        <Chip disabled onClick={handleClick} onRemove={handleRemove}>
          Hymn
        </Chip>
      );

      await user.click(screen.getByRole('button', { name: 'Hymn' }));
      await user.click(screen.getByRole('button', { name: 'Remove' }));
      expect(handleClick).not.toHaveBeenCalled();
      expect(handleRemove).not.toHaveBeenCalled();
    });
  });

  describe('Card', () => {
    it('renders default, elevated, and selected variants and forwards attributes', () => {
      const { rerender } = render(
        <Card variant="default" data-testid="card">
          Slide 1
        </Card>
      );
      expect(screen.getByTestId('card')).toHaveAttribute('data-variant', 'default');

      rerender(
        <Card variant="elevated" data-testid="card">
          Slide 1
        </Card>
      );
      expect(screen.getByTestId('card')).toHaveAttribute('data-variant', 'elevated');

      rerender(
        <Card variant="selected" data-testid="card">
          Slide 1
        </Card>
      );
      expect(screen.getByTestId('card')).toHaveAttribute('data-variant', 'selected');
    });
  });

  describe('NumberInput', () => {
    it('increments, decrements, and clamps typed values between min and max', async () => {
      const user = userEvent.setup();

      const ControlledNumber = () => {
        const [val, setVal] = useState(5);
        return (
          <NumberInput
            label="Max Lines"
            value={val}
            onChange={setVal}
            min={2}
            max={8}
            step={2}
          />
        );
      };

      render(<ControlledNumber />);

      const spinbutton = screen.getByRole('spinbutton', { name: 'Max Lines' });
      const increase_btn = screen.getByRole('button', { name: 'Increase' });
      const decrease_btn = screen.getByRole('button', { name: 'Decrease' });

      expect(spinbutton).toHaveValue(5);

      await user.click(increase_btn);
      expect(spinbutton).toHaveValue(7);

      // Next step (7 + 2 = 9) clamps to max=8
      await user.click(increase_btn);
      expect(spinbutton).toHaveValue(8);
      expect(increase_btn).toBeDisabled();

      await user.click(decrease_btn);
      expect(spinbutton).toHaveValue(6);

      // Typing out-of-range values clamps to min/max
      fireEvent.change(spinbutton, { target: { value: '99' } });
      expect(spinbutton).toHaveValue(8);

      fireEvent.change(spinbutton, { target: { value: '0' } });
      expect(spinbutton).toHaveValue(2);
      expect(decrease_btn).toBeDisabled();
    });

    it('shows the suffix after the value and parses typed text with the suffix', async () => {
      const user = userEvent.setup();
      const ControlledPercent = () => {
        const [val, setVal] = useState(10);
        return (
          <NumberInput label="X" value={val} onChange={setVal} min={0} max={100} step={1} suffix="%" />
        );
      };

      render(<ControlledPercent />);

      const field = screen.getByRole('spinbutton', { name: 'X' });
      expect(field).toHaveValue('10%');

      await user.click(screen.getByRole('button', { name: 'Increase' }));
      expect(field).toHaveValue('11%');

      fireEvent.change(field, { target: { value: '250%' } });
      expect(field).toHaveValue('100%');
    });
  });

  describe('Slider', () => {
    it('renders slider ARIA attributes and updates on keyboard arrows', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();

      render(
        <Slider
          ariaLabel="Safe area margin"
          defaultValue={[4]}
          min={0}
          max={10}
          step={1}
          onValueChange={handleChange}
        />
      );

      const slider = screen.getByRole('slider', { name: 'Safe area margin' });
      expect(slider).toHaveAttribute('aria-valuemin', '0');
      expect(slider).toHaveAttribute('aria-valuemax', '10');
      expect(slider).toHaveAttribute('aria-valuenow', '4');

      slider.focus();
      await user.keyboard('{ArrowRight}');
      expect(handleChange).toHaveBeenLastCalledWith([5]);
      expect(slider).toHaveAttribute('aria-valuenow', '5');
    });

    it('prevents interaction when disabled', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();

      render(
        <Slider
          ariaLabel="Master volume"
          value={[50]}
          min={0}
          max={100}
          disabled
          onValueChange={handleChange}
        />
      );

      const slider = screen.getByRole('slider', { name: 'Master volume' });
      slider.focus();
      await user.keyboard('{ArrowRight}');
      expect(handleChange).not.toHaveBeenCalled();
    });
  });
});
