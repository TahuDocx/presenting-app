/**
 * renderer/views/ui/Tooltip -- Portaled studio tooltip primitive with optional shortcut badge.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; NEVER imports model/ or stores)
 * Invariant: Wraps its own TooltipProvider so standalone and nested usages both portal cleanly.
 */
import * as RadixTooltip from '@radix-ui/react-tooltip';
import { isValidElement } from 'react';
import type { ReactNode } from 'react';
import './overlays.css';

export interface TooltipProps {
  content: ReactNode;
  shortcut?: string;
  placement?: 'top' | 'right' | 'bottom' | 'left';
  delayDuration?: number;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Render a dark portaled tooltip with an optional monospace keyboard shortcut badge.
 * Side effect: portals tooltip content into document.body at --z-popover on hover/focus.
 */
export const Tooltip = ({
  content,
  shortcut,
  placement = 'top',
  delayDuration = 350,
  disabled = false,
  className,
  children
}: TooltipProps) => {
  if (disabled || content === null || content === undefined || content === '') {
    return <>{children}</>;
  }

  const trigger_node = isValidElement(children) ? (
    <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
  ) : (
    <RadixTooltip.Trigger asChild>
      <span>{children}</span>
    </RadixTooltip.Trigger>
  );

  return (
    <RadixTooltip.Provider delayDuration={delayDuration}>
      <RadixTooltip.Root>
        {trigger_node}
        <RadixTooltip.Portal>
          <RadixTooltip.Content
            side={placement}
            sideOffset={6}
            className={className ? `ui-tooltip-content ${className}` : 'ui-tooltip-content'}
          >
            <span>{content}</span>
            {shortcut && <kbd className="ui-tooltip-shortcut">{shortcut}</kbd>}
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      </RadixTooltip.Root>
    </RadixTooltip.Provider>
  );
};
