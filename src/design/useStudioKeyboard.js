// src/design/useStudioKeyboard.js — Full Design Studio keyboard shortcut map (§9.1).
import { useEffect } from 'react';

export function useStudioKeyboard({
  room,
  selection,
  placingKind,
  onClearToGap,
  onDuplicate,
  onNudgePosition,
  onResizeStep,
  onCycleModule,
  onEscape,
  onFitView,
}) {
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }

      const key = e.key;
      const lower = key.toLowerCase();

      if (key === 'Escape') {
        e.preventDefault();
        onEscape && onEscape();
        return;
      }

      if (lower === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        onFitView && onFitView();
        return;
      }

      if (key === '[' || key === ']') {
        e.preventDefault();
        onCycleModule && onCycleModule(key === ']' ? 1 : -1);
        return;
      }

      if (selection?.kind !== 'module' || !room) return;

      if (key === 'Delete' || key === 'Backspace') {
        e.preventDefault();
        onClearToGap && onClearToGap(selection);
      } else if ((e.ctrlKey || e.metaKey) && lower === 'd') {
        e.preventDefault();
        onDuplicate && onDuplicate(selection);
      } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
        e.preventDefault();
        const dir = key === 'ArrowRight' ? 1 : -1;
        if (e.shiftKey) {
          onResizeStep && onResizeStep(selection, dir * 0.25);
        } else {
          onNudgePosition && onNudgePosition(selection, dir);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    room,
    selection,
    placingKind,
    onClearToGap,
    onDuplicate,
    onNudgePosition,
    onResizeStep,
    onCycleModule,
    onEscape,
    onFitView,
  ]);
}

export default useStudioKeyboard;
