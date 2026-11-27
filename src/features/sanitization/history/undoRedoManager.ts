import type { SanitizationConfigSnapshot } from '../types/redaction.ts';

export const MAX_UNDO_HISTORY = 25;

export interface UndoRedoStack {
  past: ReadonlyArray<SanitizationConfigSnapshot>;
  future: ReadonlyArray<SanitizationConfigSnapshot>;
}

export function createEmptyUndoRedoStack(): UndoRedoStack {
  return { past: [], future: [] };
}

export function pushUndoSnapshot(
  stack: UndoRedoStack,
  snapshot: SanitizationConfigSnapshot,
): UndoRedoStack {
  const nextPast = [...stack.past, snapshot];
  if (nextPast.length > MAX_UNDO_HISTORY) {
    nextPast.shift();
  }
  return {
    past: nextPast,
    future: [],
  };
}

export function undoSnapshot(
  stack: UndoRedoStack,
  currentSnapshot: SanitizationConfigSnapshot,
): { nextStack: UndoRedoStack; restored: SanitizationConfigSnapshot | null } {
  if (stack.past.length === 0) {
    return { nextStack: stack, restored: null };
  }

  const candidate = stack.past[stack.past.length - 1];
  if (!candidate || candidate.sourceTextSnapshot !== currentSnapshot.sourceTextSnapshot) {
    return { nextStack: stack, restored: null };
  }

  return {
    nextStack: {
      past: stack.past.slice(0, -1),
      future: [currentSnapshot, ...stack.future].slice(0, MAX_UNDO_HISTORY),
    },
    restored: candidate,
  };
}

export function redoSnapshot(
  stack: UndoRedoStack,
  currentSnapshot: SanitizationConfigSnapshot,
): { nextStack: UndoRedoStack; restored: SanitizationConfigSnapshot | null } {
  if (stack.future.length === 0) {
    return { nextStack: stack, restored: null };
  }

  const candidate = stack.future[0];
  if (!candidate || candidate.sourceTextSnapshot !== currentSnapshot.sourceTextSnapshot) {
    return { nextStack: stack, restored: null };
  }

  return {
    nextStack: {
      past: [...stack.past, currentSnapshot].slice(-MAX_UNDO_HISTORY),
      future: stack.future.slice(1),
    },
    restored: candidate,
  };
}
