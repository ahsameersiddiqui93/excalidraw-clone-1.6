/**
 * Keyboard shortcuts hook.
 * Handles undo/redo, copy/paste, delete, duplicate, select all,
 * zoom controls, tool switching, and space-to-pan.
 */
import { useEffect } from 'react';
import { useAppState } from '../state/store';
import { ToolType } from '../types';
import { clamp } from '../utils';

export function useKeyboardShortcuts(): void {
  const { state, dispatch } = useAppState();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore when typing in an input/textarea
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const ctrl = e.ctrlKey || e.metaKey;
      const shift = e.shiftKey;
      const key = e.key.toLowerCase();

      // ─── Space to pan ─────────────────────────────────────
      if (e.code === 'Space' && !state.isPanning) {
        e.preventDefault();
        dispatch({ type: 'SET_PANNING', isPanning: true });
        return;
      }

      // ─── Undo / Redo ──────────────────────────────────────
      if (ctrl && !shift && key === 'z') {
        e.preventDefault();
        dispatch({ type: 'UNDO' });
        return;
      }
      if (ctrl && shift && key === 'z') {
        e.preventDefault();
        dispatch({ type: 'REDO' });
        return;
      }
      if (ctrl && key === 'y') {
        e.preventDefault();
        dispatch({ type: 'REDO' });
        return;
      }

      // ─── Copy / Paste ─────────────────────────────────────
      if (ctrl && key === 'c') {
        e.preventDefault();
        dispatch({ type: 'COPY' });
        return;
      }
      if (ctrl && key === 'v') {
        e.preventDefault();
        dispatch({ type: 'PASTE' });
        dispatch({ type: 'PUSH_HISTORY' });
        return;
      }
      if (ctrl && key === 'x') {
        e.preventDefault();
        dispatch({ type: 'COPY' });
        dispatch({ type: 'DELETE_ELEMENTS', ids: [...state.selectedElementIds] });
        dispatch({ type: 'PUSH_HISTORY' });
        return;
      }

      // ─── Duplicate ────────────────────────────────────────
      if (ctrl && key === 'd') {
        e.preventDefault();
        dispatch({ type: 'DUPLICATE' });
        dispatch({ type: 'PUSH_HISTORY' });
        return;
      }

      // ─── Select All ───────────────────────────────────────
      if (ctrl && key === 'a') {
        e.preventDefault();
        dispatch({ type: 'SELECT_ALL' });
        return;
      }

      // ─── Group / Ungroup ──────────────────────────────────
      if (ctrl && !shift && key === 'g') {
        e.preventDefault();
        dispatch({ type: 'GROUP_SELECTED' });
        dispatch({ type: 'PUSH_HISTORY' });
        return;
      }
      if (ctrl && shift && key === 'g') {
        e.preventDefault();
        dispatch({ type: 'UNGROUP_SELECTED' });
        dispatch({ type: 'PUSH_HISTORY' });
        return;
      }

      // ─── Delete ────────────────────────────────────────────
      if (key === 'delete' || key === 'backspace') {
        if (state.selectedElementIds.size > 0) {
          e.preventDefault();
          dispatch({ type: 'DELETE_ELEMENTS', ids: [...state.selectedElementIds] });
          dispatch({ type: 'PUSH_HISTORY' });
        }
        return;
      }

      // ─── Escape ────────────────────────────────────────────
      if (key === 'escape') {
        dispatch({ type: 'CLEAR_SELECTION' });
        dispatch({ type: 'SET_TOOL', tool: 'selection' });
        return;
      }

      // ─── Zoom controls ────────────────────────────────────
      if (ctrl && (key === '=' || key === '+')) {
        e.preventDefault();
        const newZoom = clamp(state.camera.zoom * 1.2, 0.1, 10);
        dispatch({ type: 'SET_CAMERA', camera: { zoom: newZoom } });
        return;
      }
      if (ctrl && key === '-') {
        e.preventDefault();
        const newZoom = clamp(state.camera.zoom / 1.2, 0.1, 10);
        dispatch({ type: 'SET_CAMERA', camera: { zoom: newZoom } });
        return;
      }
      if (ctrl && key === '0') {
        e.preventDefault();
        dispatch({ type: 'SET_CAMERA', camera: { x: 0, y: 0, zoom: 1 } });
        return;
      }

      // ─── Tool switching ───────────────────────────────────
      if (!ctrl && !shift) {
        const toolMap: Record<string, ToolType> = {
          v: 'selection',
          s: 'selection',
          r: 'rectangle',
          o: 'ellipse',
          d: 'diamond',
          l: 'line',
          a: 'arrow',
          p: 'pencil',
          t: 'text',
        };
        if (toolMap[key]) {
          dispatch({ type: 'SET_TOOL', tool: toolMap[key] });
          return;
        }
      }

      // ─── Layer ordering ────────────────────────────────────
      if (ctrl && key === ']') {
        e.preventDefault();
        dispatch({ type: 'BRING_FORWARD', ids: [...state.selectedElementIds] });
        dispatch({ type: 'PUSH_HISTORY' });
        return;
      }
      if (ctrl && key === '[') {
        e.preventDefault();
        dispatch({ type: 'SEND_BACKWARD', ids: [...state.selectedElementIds] });
        dispatch({ type: 'PUSH_HISTORY' });
        return;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        dispatch({ type: 'SET_PANNING', isPanning: false });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [state, dispatch]);
}
