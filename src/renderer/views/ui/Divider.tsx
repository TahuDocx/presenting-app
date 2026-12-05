/**
 * renderer/views/ui/Divider -- Horizontal or vertical separator primitive.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; never imports model/ or stores)
 * Invariant: Uses design tokens from atoms.css/tokens.css only; exposes WAI-ARIA separator semantics.
 */
import './atoms.css';

export interface DividerProps {
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

/**
 * Render a horizontal or vertical hairline separator with role="separator".
 */
export const Divider = ({ orientation = 'horizontal', className }: DividerProps) => {
  const joined_class = className ? `ui-divider ${className}` : 'ui-divider';

  return (
    <div
      role="separator"
      aria-orientation={orientation}
      data-orientation={orientation}
      className={joined_class}
    />
  );
};
