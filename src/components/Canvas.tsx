/**
 * Canvas component – the heart of the whiteboard.
 * Handles all pointer interactions: drawing, selecting, moving, resizing,
 * rotating, panning, and zooming.
 */
import React, { useRef, useEffect, useCallback, useState } from 'react';
import { useAppState } from '../state/store';
import { renderScene } from '../renderers/canvasRenderer';
import {
  screenToScene,
  hitTestElement,
  createElement,
  normalizeElement,
  getElementCenter,
  getBoundingBox,
  clamp,
  pointInRect,
} from '../utils';
import { WhiteboardElement, Point, HandlePosition } from '../types';

type InteractionMode =
  | 'none'
  | 'drawing'
  | 'moving'
  | 'resizing'
  | 'rotating'
  | 'panning'
  | 'selecting';

interface DragState {
  mode: InteractionMode;
  startSceneX: number;
  startSceneY: number;
  startScreenX: number;
  startScreenY: number;
  elementId?: string;
  handle?: HandlePosition;
  originals?: Map<string, { x: number; y: number; width: number; height: number; angle: number }>;
}

const Canvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { state, dispatch } = useAppState();
  const [selectionRect, setSelectionRect] = useState<{
    x: number; y: number; w: number; h: number;
  } | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const drawingElRef = useRef<string | null>(null);
  const textInputRef = useRef<HTMLTextAreaElement>(null);
  const [textEditing, setTextEditing] = useState<{
    id: string; x: number; y: number; width: number; height: number;
  } | null>(null);

  // ─── Render loop ────────────────────────────────────────────────────
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderScene(canvas, state.elements, state.camera, state.selectedElementIds, selectionRect);
  }, [state.elements, state.camera, state.selectedElementIds, selectionRect]);

  useEffect(() => {
    const id = requestAnimationFrame(render);
    return () => cancelAnimationFrame(id);
  }, [render]);

  // ─── Resize observer ───────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => render());
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [render]);

  // ─── Get scene coordinates from mouse event ────────────────────────
  const getScenePos = useCallback(
    (e: React.PointerEvent | PointerEvent): Point => {
      const rect = canvasRef.current!.getBoundingClientRect();
      return screenToScene(
        e.clientX - rect.left,
        e.clientY - rect.top,
        state.camera.x,
        state.camera.y,
        state.camera.zoom,
      );
    },
    [state.camera],
  );

  // ─── Check if clicking on a resize handle ──────────────────────────
  const getHandleAtPoint = useCallback(
    (sceneX: number, sceneY: number): { elementId: string; handle: HandlePosition } | null => {
      const handleSize = 10 / state.camera.zoom;
      const selectedEls = state.elements.filter(el => state.selectedElementIds.has(el.id));

      for (const el of selectedEls) {
        const x = Math.min(el.x, el.x + el.width);
        const y = Math.min(el.y, el.y + el.height);
        const w = Math.abs(el.width);
        const h = Math.abs(el.height);

        // Rotation handle
        const rotY = y - 25 / state.camera.zoom;
        if (Math.abs(sceneX - (x + w / 2)) < handleSize && Math.abs(sceneY - rotY) < handleSize) {
          return { elementId: el.id, handle: 'rotation' };
        }

        // Corner handles
        const corners: { pos: HandlePosition; cx: number; cy: number }[] = [
          { pos: 'top-left', cx: x, cy: y },
          { pos: 'top-right', cx: x + w, cy: y },
          { pos: 'bottom-left', cx: x, cy: y + h },
          { pos: 'bottom-right', cx: x + w, cy: y + h },
        ];

        for (const c of corners) {
          if (Math.abs(sceneX - c.cx) < handleSize && Math.abs(sceneY - c.cy) < handleSize) {
            return { elementId: el.id, handle: c.pos };
          }
        }
      }
      return null;
    },
    [state.elements, state.selectedElementIds, state.camera.zoom],
  );

  // ─── Pointer Down ──────────────────────────────────────────────────
  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current!;
      canvas.setPointerCapture(e.pointerId);

      const rect = canvas.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      const scene = screenToScene(screenX, screenY, state.camera.x, state.camera.y, state.camera.zoom);

      // Middle mouse or space+click = pan
      if (e.button === 1 || state.isPanning) {
        dragRef.current = {
          mode: 'panning',
          startSceneX: scene.x,
          startSceneY: scene.y,
          startScreenX: e.clientX,
          startScreenY: e.clientY,
        };
        return;
      }

      const tool = state.activeTool;

      if (tool === 'selection') {
        // Check for handle interaction first
        const handleHit = getHandleAtPoint(scene.x, scene.y);
        if (handleHit) {
          const el = state.elements.find(e => e.id === handleHit.elementId)!;
          const originals = new Map<string, any>();
          state.elements
            .filter(e => state.selectedElementIds.has(e.id))
            .forEach(e => originals.set(e.id, { x: e.x, y: e.y, width: e.width, height: e.height, angle: e.angle }));

          dragRef.current = {
            mode: handleHit.handle === 'rotation' ? 'rotating' : 'resizing',
            startSceneX: scene.x,
            startSceneY: scene.y,
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            elementId: handleHit.elementId,
            handle: handleHit.handle,
            originals,
          };
          return;
        }

        // Check for element hit
        const hitElement = [...state.elements].reverse().find(el =>
          !el.isLocked && hitTestElement(el, scene.x, scene.y, 10 / state.camera.zoom),
        );

        if (hitElement) {
          // If element is in a group, select all group members
          const groupMembers = hitElement.groupId
            ? state.elements.filter(el => el.groupId === hitElement.groupId).map(el => el.id)
            : [hitElement.id];

          if (e.shiftKey) {
            dispatch({ type: 'ADD_TO_SELECTION', ids: groupMembers });
          } else if (!state.selectedElementIds.has(hitElement.id)) {
            dispatch({ type: 'SELECT_ELEMENTS', ids: groupMembers });
          }

          const originals = new Map<string, any>();
          const idsToMove = e.shiftKey
            ? [...state.selectedElementIds, ...groupMembers]
            : state.selectedElementIds.has(hitElement.id)
              ? [...state.selectedElementIds]
              : groupMembers;

          state.elements
            .filter(el => idsToMove.includes(el.id) || new Set(idsToMove).has(el.id))
            .forEach(el => originals.set(el.id, { x: el.x, y: el.y, width: el.width, height: el.height, angle: el.angle }));

          dragRef.current = {
            mode: 'moving',
            startSceneX: scene.x,
            startSceneY: scene.y,
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            originals,
          };
        } else {
          // Start selection rectangle
          if (!e.shiftKey) dispatch({ type: 'CLEAR_SELECTION' });
          dragRef.current = {
            mode: 'selecting',
            startSceneX: scene.x,
            startSceneY: scene.y,
            startScreenX: e.clientX,
            startScreenY: e.clientY,
          };
        }
      } else if (tool === 'text') {
        // Create text element and show input
        const el = createElement('text', scene.x, scene.y, state.currentStyle);
        el.width = 200;
        el.height = 30;
        dispatch({ type: 'ADD_ELEMENT', element: el });
        dispatch({ type: 'PUSH_HISTORY' });

        // Position text input
        const screenPos = {
          x: scene.x * state.camera.zoom + state.camera.x + rect.left,
          y: scene.y * state.camera.zoom + state.camera.y + rect.top,
        };
        setTextEditing({
          id: el.id,
          x: screenPos.x,
          y: screenPos.y,
          width: 200 * state.camera.zoom,
          height: 30 * state.camera.zoom,
        });
      } else {
        // Drawing mode for shapes, lines, pencil
        dispatch({ type: 'CLEAR_SELECTION' });
        const el = createElement(tool, scene.x, scene.y, state.currentStyle);
        dispatch({ type: 'ADD_ELEMENT', element: el });
        dispatch({ type: 'SET_DRAWING', isDrawing: true });
        drawingElRef.current = el.id;

        dragRef.current = {
          mode: 'drawing',
          startSceneX: scene.x,
          startSceneY: scene.y,
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          elementId: el.id,
        };
      }
    },
    [state, dispatch, getHandleAtPoint],
  );

  // ─── Pointer Move ──────────────────────────────────────────────────
  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      if (!drag) return;

      const scene = getScenePos(e);

      switch (drag.mode) {
        case 'panning': {
          const dx = e.clientX - drag.startScreenX;
          const dy = e.clientY - drag.startScreenY;
          dispatch({
            type: 'SET_CAMERA',
            camera: {
              x: state.camera.x + dx,
              y: state.camera.y + dy,
            },
          });
          drag.startScreenX = e.clientX;
          drag.startScreenY = e.clientY;
          break;
        }

        case 'drawing': {
          const dx = scene.x - drag.startSceneX;
          const dy = scene.y - drag.startSceneY;
          const elId = drag.elementId!;
          const el = state.elements.find(e => e.id === elId);
          if (!el) break;

          if (el.type === 'pencil') {
            const newPoints = [...(el.points || []), { x: scene.x - el.x, y: scene.y - el.y }];
            dispatch({ type: 'UPDATE_ELEMENT', id: elId, updates: { points: newPoints } });
          } else if (el.type === 'line' || el.type === 'arrow') {
            const endPoint = { x: scene.x - el.x, y: scene.y - el.y };
            dispatch({
              type: 'UPDATE_ELEMENT',
              id: elId,
              updates: { points: [{ x: 0, y: 0 }, endPoint], width: dx, height: dy },
            });
          } else {
            dispatch({
              type: 'UPDATE_ELEMENT',
              id: elId,
              updates: { width: dx, height: dy },
            });
          }
          break;
        }

        case 'moving': {
          const dx = scene.x - drag.startSceneX;
          const dy = scene.y - drag.startSceneY;
          drag.originals!.forEach((orig, id) => {
            dispatch({
              type: 'UPDATE_ELEMENT',
              id,
              updates: { x: orig.x + dx, y: orig.y + dy },
            });
          });
          break;
        }

        case 'resizing': {
          const elId = drag.elementId!;
          const orig = drag.originals!.get(elId)!;
          const handle = drag.handle!;
          const dx = scene.x - drag.startSceneX;
          const dy = scene.y - drag.startSceneY;

          let newX = orig.x;
          let newY = orig.y;
          let newW = orig.width;
          let newH = orig.height;

          if (handle.includes('right')) newW = orig.width + dx;
          if (handle.includes('left')) {
            newX = orig.x + dx;
            newW = orig.width - dx;
          }
          if (handle.includes('bottom')) newH = orig.height + dy;
          if (handle.includes('top')) {
            newY = orig.y + dy;
            newH = orig.height - dy;
          }

          dispatch({
            type: 'UPDATE_ELEMENT',
            id: elId,
            updates: { x: newX, y: newY, width: newW, height: newH },
          });
          break;
        }

        case 'rotating': {
          const elId = drag.elementId!;
          const el = state.elements.find(e => e.id === elId)!;
          const center = getElementCenter(el);
          const angle = Math.atan2(scene.y - center.y, scene.x - center.x) + Math.PI / 2;
          dispatch({ type: 'UPDATE_ELEMENT', id: elId, updates: { angle } });
          break;
        }

        case 'selecting': {
          const x = Math.min(drag.startSceneX, scene.x);
          const y = Math.min(drag.startSceneY, scene.y);
          const w = Math.abs(scene.x - drag.startSceneX);
          const h = Math.abs(scene.y - drag.startSceneY);
          setSelectionRect({ x, y, w, h });

          // Select elements that intersect
          const hitIds = state.elements
            .filter(el => {
              const elMinX = Math.min(el.x, el.x + el.width);
              const elMinY = Math.min(el.y, el.y + el.height);
              const elMaxX = Math.max(el.x, el.x + el.width);
              const elMaxY = Math.max(el.y, el.y + el.height);
              return !(elMaxX < x || elMinX > x + w || elMaxY < y || elMinY > y + h);
            })
            .map(el => el.id);
          dispatch({ type: 'SELECT_ELEMENTS', ids: hitIds });
          break;
        }
      }
    },
    [state, dispatch, getScenePos],
  );

  // ─── Pointer Up ────────────────────────────────────────────────────
  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      if (!drag) return;

      if (drag.mode === 'drawing') {
        const elId = drag.elementId!;
        const el = state.elements.find(e => e.id === elId);
        if (el) {
          // Normalize and finalize
          if (el.type !== 'pencil' && el.type !== 'line' && el.type !== 'arrow') {
            const normalized = normalizeElement(el);
            dispatch({
              type: 'UPDATE_ELEMENT',
              id: elId,
              updates: { x: normalized.x, y: normalized.y, width: normalized.width, height: normalized.height },
            });
          }
          dispatch({ type: 'SELECT_ELEMENTS', ids: [elId] });
          dispatch({ type: 'SET_TOOL', tool: 'selection' });
        }
        dispatch({ type: 'SET_DRAWING', isDrawing: false });
        dispatch({ type: 'PUSH_HISTORY' });
      } else if (drag.mode === 'moving' || drag.mode === 'resizing' || drag.mode === 'rotating') {
        dispatch({ type: 'PUSH_HISTORY' });
      }

      setSelectionRect(null);
      drawingElRef.current = null;
      dragRef.current = null;
    },
    [state, dispatch],
  );

  // ─── Wheel (zoom + pan) ────────────────────────────────────────────
  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const rect = canvasRef.current!.getBoundingClientRect();

      if (e.ctrlKey || e.metaKey) {
        // Zoom
        const delta = -e.deltaY * 0.01;
        const newZoom = clamp(state.camera.zoom * (1 + delta), 0.1, 10);
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        // Zoom toward mouse position
        const zoomFactor = newZoom / state.camera.zoom;
        const newCamX = mouseX - (mouseX - state.camera.x) * zoomFactor;
        const newCamY = mouseY - (mouseY - state.camera.y) * zoomFactor;

        dispatch({ type: 'SET_CAMERA', camera: { x: newCamX, y: newCamY, zoom: newZoom } });
      } else {
        // Pan
        dispatch({
          type: 'SET_CAMERA',
          camera: {
            x: state.camera.x - e.deltaX,
            y: state.camera.y - e.deltaY,
          },
        });
      }
    },
    [state.camera, dispatch],
  );

  // ─── Double click for text editing ─────────────────────────────────
  const handleDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const rect = canvasRef.current!.getBoundingClientRect();
      const scene = screenToScene(
        e.clientX - rect.left,
        e.clientY - rect.top,
        state.camera.x,
        state.camera.y,
        state.camera.zoom,
      );

      const hitEl = [...state.elements].reverse().find(el =>
        el.type === 'text' && hitTestElement(el, scene.x, scene.y),
      );

      if (hitEl) {
        const screenPos = {
          x: hitEl.x * state.camera.zoom + state.camera.x + rect.left,
          y: hitEl.y * state.camera.zoom + state.camera.y + rect.top,
        };
        setTextEditing({
          id: hitEl.id,
          x: screenPos.x,
          y: screenPos.y,
          width: Math.max(hitEl.width, 100) * state.camera.zoom,
          height: Math.max(hitEl.height, 30) * state.camera.zoom,
        });
      }
    },
    [state],
  );

  // ─── Text editing finish ───────────────────────────────────────────
  const finishTextEditing = useCallback(() => {
    if (!textEditing) return;
    const textarea = textInputRef.current;
    if (textarea) {
      const text = textarea.value;
      if (text.trim() === '') {
        dispatch({ type: 'DELETE_ELEMENTS', ids: [textEditing.id] });
      } else {
        // Measure text
        const canvas = canvasRef.current!;
        const ctx = canvas.getContext('2d')!;
        const el = state.elements.find(e => e.id === textEditing.id);
        if (el) {
          ctx.font = `${el.style.fontSize}px sans-serif`;
          const lines = text.split('\n');
          const maxWidth = Math.max(...lines.map(l => ctx.measureText(l).width), 10);
          const height = lines.length * el.style.fontSize * 1.3;
          dispatch({
            type: 'UPDATE_ELEMENT',
            id: textEditing.id,
            updates: { text, width: maxWidth + 10, height: height + 10 },
          });
        }
      }
      dispatch({ type: 'PUSH_HISTORY' });
    }
    setTextEditing(null);
  }, [textEditing, state.elements, dispatch]);

  // ─── Cursor style ──────────────────────────────────────────────────
  const getCursor = (): string => {
    if (state.isPanning) return 'grabbing';
    switch (state.activeTool) {
      case 'selection': return 'default';
      case 'text': return 'text';
      default: return 'crosshair';
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          cursor: getCursor(),
          touchAction: 'none',
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
      />

      {/* Inline text editor */}
      {textEditing && (
        <textarea
          ref={textInputRef}
          autoFocus
          defaultValue={
            state.elements.find(e => e.id === textEditing.id)?.text || ''
          }
          style={{
            position: 'fixed',
            left: textEditing.x,
            top: textEditing.y,
            minWidth: textEditing.width,
            minHeight: textEditing.height,
            fontSize: `${(state.elements.find(e => e.id === textEditing.id)?.style.fontSize || 20) * state.camera.zoom}px`,
            fontFamily: 'sans-serif',
            background: 'transparent',
            border: '2px solid #4a90d9',
            outline: 'none',
            resize: 'none',
            overflow: 'hidden',
            padding: '2px 4px',
            zIndex: 1000,
            color: state.elements.find(e => e.id === textEditing.id)?.style.strokeColor || '#1e1e1e',
          }}
          onBlur={finishTextEditing}
          onKeyDown={(e) => {
            if (e.key === 'Escape') finishTextEditing();
            e.stopPropagation();
          }}
        />
      )}
    </div>
  );
};

export default Canvas;
