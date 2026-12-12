/**
 * tests/renderer/stores/history-store -- Unit tests for bounded command-pattern Undo/Redo stack (M33 foundation).
 * Layer: tests/renderer  Rank: test  (verifies model/stores/history-store)
 * Invariant: Stack trims at maxEntries, new push clears future redo stack, and re-entrant pushes during undo/redo are ignored.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_MAX_HISTORY, useHistoryStore } from '../../../src/renderer/model/stores/history-store';

describe('useHistoryStore', () => {
  beforeEach(() => {
    useHistoryStore.getState().reset();
  });

  it('pushes_undoes_redoes_commands_and_clears_redo_stack_on_new_push', async () => {
    let value = 0;
    const makeAdd = (delta: number, label: string) => ({
      id: `add-${delta}-${value}`,
      label,
      undo: () => {
        value -= delta;
      },
      redo: () => {
        value += delta;
      }
    });

    expect(useHistoryStore.getState().canUndo).toBe(false);
    expect(useHistoryStore.getState().canRedo).toBe(false);

    value += 1;
    useHistoryStore.getState().push(makeAdd(1, 'Add 1'));
    value += 2;
    useHistoryStore.getState().push(makeAdd(2, 'Add 2'));

    expect(value).toBe(3);
    expect(useHistoryStore.getState().canUndo).toBe(true);
    expect(useHistoryStore.getState().undoLabel).toBe('Add 2');

    expect(await useHistoryStore.getState().undo()).toBe(true);
    expect(value).toBe(1);
    expect(useHistoryStore.getState().canRedo).toBe(true);
    expect(useHistoryStore.getState().redoLabel).toBe('Add 2');

    expect(await useHistoryStore.getState().redo()).toBe(true);
    expect(value).toBe(3);
    expect(useHistoryStore.getState().canRedo).toBe(false);

    // Undo once then push a new command -> redo branch is cleared
    await useHistoryStore.getState().undo();
    expect(useHistoryStore.getState().canRedo).toBe(true);
    value += 5;
    useHistoryStore.getState().push(makeAdd(5, 'Add 5'));
    expect(useHistoryStore.getState().canRedo).toBe(false);
    expect(useHistoryStore.getState().undoLabel).toBe('Add 5');
  });

  it('bounds_history_to_DEFAULT_MAX_HISTORY_and_ignores_reentrant_pushes', async () => {
    for (let i = 0; i < DEFAULT_MAX_HISTORY + 10; i += 1) {
      useHistoryStore.getState().push({
        id: `cmd-${i}`,
        label: `Step ${i}`,
        undo: () => {
          // Attempting to push during undo must be ignored by the re-entrancy guard.
          useHistoryStore.getState().push({
            id: 'nested',
            label: 'Nested',
            undo: () => {},
            redo: () => {}
          });
        },
        redo: () => {}
      });
    }

    expect(useHistoryStore.getState().past).toHaveLength(DEFAULT_MAX_HISTORY);
    expect(useHistoryStore.getState().undoLabel).toBe(`Step ${DEFAULT_MAX_HISTORY + 9}`);

    await useHistoryStore.getState().undo();
    expect(useHistoryStore.getState().past).toHaveLength(DEFAULT_MAX_HISTORY - 1);
    expect(useHistoryStore.getState().future).toHaveLength(1);
  });
});
