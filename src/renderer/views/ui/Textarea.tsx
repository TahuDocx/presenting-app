/**
 * renderer/views/ui/Textarea -- Studio multiline textarea primitive with autoGrow and 7-item dark ContextMenu.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; NEVER imports model/ or stores)
 * Invariant: Right-clicking any Textarea opens the dark portaled studio edit menu instead of a browser menu.
 */
import { useCallback, useEffect, useId, useMemo, useRef } from 'react';
import type { InputEvent, Ref, TextareaHTMLAttributes } from 'react';
import { ContextMenu, createTextEditContextMenuItems } from './ContextMenu';
import './overlays.css';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  errorText?: string;
  autoGrow?: boolean;
  state?: string;
  className?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

function assignForwardedRef<T>(forwarded_ref: Ref<T> | undefined, node: T | null): void {
  if (!forwarded_ref) return;
  if (typeof forwarded_ref === 'function') {
    forwarded_ref(node);
    return;
  }
  forwarded_ref.current = node;
}

function resizeTextareaToContent(element: HTMLTextAreaElement | null): void {
  if (!element || element.scrollHeight <= 0) {
    return;
  }
  element.style.height = 'auto';
  element.style.height = `${element.scrollHeight}px`;
}

/**
 * Render a labeled studio textarea with optional auto-grow and the standard 7-item text-edit ContextMenu.
 * Side effect: suppresses native browser contextmenu and adjusts inline height when autoGrow is enabled.
 */
export const Textarea = ({
  label,
  helperText,
  errorText,
  autoGrow = false,
  state,
  className,
  id,
  onInput,
  value,
  ref,
  ...rest
}: TextareaProps) => {
  const generated_id = useId();
  const textarea_id = id ?? generated_id;
  const helper_id = `${textarea_id}-helper`;
  const error_id = `${textarea_id}-error`;
  const textarea_ref = useRef<HTMLTextAreaElement | null>(null);

  const handleRef = useCallback(
    (node: HTMLTextAreaElement | null) => {
      textarea_ref.current = node;
      assignForwardedRef(ref, node);
    },
    [ref]
  );

  useEffect(() => {
    if (autoGrow) {
      resizeTextareaToContent(textarea_ref.current);
    }
  }, [autoGrow, value]);

  const handleInput = useCallback(
    (event: InputEvent<HTMLTextAreaElement>) => {
      if (autoGrow) {
        resizeTextareaToContent(event.currentTarget);
      }
      onInput?.(event);
    },
    [autoGrow, onInput]
  );

  const menu_items = useMemo(() => createTextEditContextMenuItems(textarea_ref), []);
  const described_by = errorText ? error_id : helperText ? helper_id : undefined;

  return (
    <div
      className={className ? `ui-field ${className}` : 'ui-field'}
      data-state={errorText ? 'error' : state}
    >
      {label && (
        <label className="ui-field-label" htmlFor={textarea_id}>
          {label}
        </label>
      )}
      <ContextMenu items={menu_items}>
        <textarea
          {...rest}
          ref={handleRef}
          id={textarea_id}
          value={value}
          onInput={handleInput}
          className="ui-textarea"
          data-autogrow={autoGrow ? 'true' : undefined}
          aria-invalid={errorText ? true : rest['aria-invalid']}
          aria-describedby={described_by ?? rest['aria-describedby']}
        />
      </ContextMenu>
      {errorText ? (
        <span id={error_id} className="ui-field-error" role="alert">
          {errorText}
        </span>
      ) : helperText ? (
        <span id={helper_id} className="ui-field-helper">
          {helperText}
        </span>
      ) : null}
    </div>
  );
};
