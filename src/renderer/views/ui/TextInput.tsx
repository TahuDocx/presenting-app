/**
 * renderer/views/ui/TextInput -- Studio-dense text input primitive with built-in 7-item dark ContextMenu.
 * Layer: renderer/views/ui  Rank: 1  (Pure UI primitive leaf; NEVER imports model/ or stores)
 * Invariant: Right-clicking any TextInput opens the dark portaled studio edit menu instead of a browser menu.
 */
import { useCallback, useId, useMemo, useRef } from 'react';
import type { InputHTMLAttributes, Ref } from 'react';
import { ContextMenu, createTextEditContextMenuItems } from './ContextMenu';
import './overlays.css';

export interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  helperText?: string;
  errorText?: string;
  state?: string;
  className?: string;
  ref?: Ref<HTMLInputElement>;
}

function assignForwardedRef<T>(forwarded_ref: Ref<T> | undefined, node: T | null): void {
  if (!forwarded_ref) return;
  if (typeof forwarded_ref === 'function') {
    forwarded_ref(node);
    return;
  }
  forwarded_ref.current = node;
}

/**
 * Render a labeled studio text input wrapped in the standard 7-item text-edit ContextMenu.
 * Side effect: suppresses native browser contextmenu on the input and opens a portaled menu.
 */
export const TextInput = ({
  label,
  helperText,
  errorText,
  state,
  className,
  id,
  ref,
  ...rest
}: TextInputProps) => {
  const generated_id = useId();
  const input_id = id ?? generated_id;
  const helper_id = `${input_id}-helper`;
  const error_id = `${input_id}-error`;
  const input_ref = useRef<HTMLInputElement | null>(null);

  const handleRef = useCallback(
    (node: HTMLInputElement | null) => {
      input_ref.current = node;
      assignForwardedRef(ref, node);
    },
    [ref]
  );

  const menu_items = useMemo(() => createTextEditContextMenuItems(input_ref), []);
  const described_by = errorText ? error_id : helperText ? helper_id : undefined;

  return (
    <div
      className={className ? `ui-field ${className}` : 'ui-field'}
      data-state={errorText ? 'error' : state}
    >
      {label && (
        <label className="ui-field-label" htmlFor={input_id}>
          {label}
        </label>
      )}
      <ContextMenu items={menu_items}>
        <input
          {...rest}
          ref={handleRef}
          id={input_id}
          className="ui-input"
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
