/**
 * Utility functions for geometry, ID generation, and element manipulation.
 */
import { Point, WhiteboardElement, ElementStyle, DEFAULT_STYLE } from '../types';

/** Generate a unique ID */
export function generateId(): string {
  return Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
}

/** Generate a random seed for roughjs */
export function generateSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

/** Distance between two points */
export function distance(a: Point, b: Point): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

/** Clamp a value between min and max */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Check if a point is inside a rectangle (axis-aligned) */
export function pointInRect(
  px: number,
  py: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  const minX = Math.min(rx, rx + rw);
  const maxX = Math.max(rx, rx + rw);
  const minY = Math.min(ry, ry + rh);
  const maxY = Math.max(ry, ry + rh);
  return px >= minX && px <= maxX && py >= minY && py <= maxY;
}

/** Check if a point is near a line segment */
export function pointNearLine(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  threshold: number = 10,
): boolean {
  const A = px - x1;
  const B = py - y1;
  const C = x2 - x1;
  const D = y2 - y1;
  const dot = A * C + B * D;
  const lenSq = C * C + D * D;
  let param = lenSq !== 0 ? dot / lenSq : -1;
  param = clamp(param, 0, 1);
  const xx = x1 + param * C;
  const yy = y1 + param * D;
  const dist = Math.sqrt((px - xx) ** 2 + (py - yy) ** 2);
  return dist <= threshold;
}

/** Check if a point is inside an ellipse */
export function pointInEllipse(
  px: number,
  py: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): boolean {
  if (rx === 0 || ry === 0) return false;
  return ((px - cx) ** 2) / (rx ** 2) + ((py - cy) ** 2) / (ry ** 2) <= 1;
}

/** Check if point is inside a diamond shape */
export function pointInDiamond(
  px: number,
  py: number,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
): boolean {
  if (hw === 0 || hh === 0) return false;
  return Math.abs(px - cx) / hw + Math.abs(py - cy) / hh <= 1;
}

/** Rotate a point around an origin */
export function rotatePoint(point: Point, origin: Point, angle: number): Point {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = point.x - origin.x;
  const dy = point.y - origin.y;
  return {
    x: origin.x + dx * cos - dy * sin,
    y: origin.y + dx * sin + dy * cos,
  };
}

/** Get the center of an element */
export function getElementCenter(el: WhiteboardElement): Point {
  return {
    x: el.x + el.width / 2,
    y: el.y + el.height / 2,
  };
}

/** Get bounding box encompassing multiple elements */
export function getBoundingBox(elements: WhiteboardElement[]): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  if (elements.length === 0) return { x: 0, y: 0, width: 0, height: 0 };

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of elements) {
    const x1 = Math.min(el.x, el.x + el.width);
    const y1 = Math.min(el.y, el.y + el.height);
    const x2 = Math.max(el.x, el.x + el.width);
    const y2 = Math.max(el.y, el.y + el.height);
    minX = Math.min(minX, x1);
    minY = Math.min(minY, y1);
    maxX = Math.max(maxX, x2);
    maxY = Math.max(maxY, y2);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** Hit-test: check if a scene-space point hits an element */
export function hitTestElement(
  el: WhiteboardElement,
  sceneX: number,
  sceneY: number,
  threshold: number = 10,
): boolean {
  // If element is rotated, un-rotate the point
  let px = sceneX;
  let py = sceneY;
  if (el.angle !== 0) {
    const center = getElementCenter(el);
    const rotated = rotatePoint({ x: px, y: py }, center, -el.angle);
    px = rotated.x;
    py = rotated.y;
  }

  switch (el.type) {
    case 'rectangle':
    case 'text':
      return pointInRect(px, py, el.x, el.y, el.width, el.height);

    case 'ellipse': {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      return pointInEllipse(px, py, cx, cy, Math.abs(el.width / 2), Math.abs(el.height / 2));
    }

    case 'diamond': {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      return pointInDiamond(px, py, cx, cy, Math.abs(el.width / 2), Math.abs(el.height / 2));
    }

    case 'line':
    case 'arrow': {
      if (el.points && el.points.length >= 2) {
        for (let i = 0; i < el.points.length - 1; i++) {
          if (
            pointNearLine(
              px, py,
              el.x + el.points[i].x, el.y + el.points[i].y,
              el.x + el.points[i + 1].x, el.y + el.points[i + 1].y,
              threshold,
            )
          ) return true;
        }
        return false;
      }
      return pointNearLine(px, py, el.x, el.y, el.x + el.width, el.y + el.height, threshold);
    }

    case 'pencil': {
      if (el.points && el.points.length >= 2) {
        for (let i = 0; i < el.points.length - 1; i++) {
          if (
            pointNearLine(
              px, py,
              el.x + el.points[i].x, el.y + el.points[i].y,
              el.x + el.points[i + 1].x, el.y + el.points[i + 1].y,
              threshold,
            )
          ) return true;
        }
      }
      return false;
    }

    default:
      return pointInRect(px, py, el.x, el.y, el.width, el.height);
  }
}

/** Create a new element with defaults */
export function createElement(
  type: WhiteboardElement['type'],
  x: number,
  y: number,
  style: ElementStyle = DEFAULT_STYLE,
): WhiteboardElement {
  return {
    id: generateId(),
    type,
    x,
    y,
    width: 0,
    height: 0,
    angle: 0,
    style: { ...style },
    isLocked: false,
    groupId: null,
    points: type === 'line' || type === 'arrow' || type === 'pencil' ? [{ x: 0, y: 0 }] : undefined,
    text: type === 'text' ? '' : undefined,
    seed: generateSeed(),
  };
}

/** Deep clone an element with a new ID */
export function duplicateElement(el: WhiteboardElement, offset: number = 20): WhiteboardElement {
  return {
    ...el,
    id: generateId(),
    x: el.x + offset,
    y: el.y + offset,
    style: { ...el.style },
    points: el.points ? el.points.map(p => ({ ...p })) : undefined,
    seed: generateSeed(),
    groupId: null,
  };
}

/** Normalize element so width/height are positive */
export function normalizeElement(el: WhiteboardElement): WhiteboardElement {
  let { x, y, width, height } = el;
  if (width < 0) {
    x += width;
    width = -width;
  }
  if (height < 0) {
    y += height;
    height = -height;
  }
  return { ...el, x, y, width, height };
}

/** Convert screen coordinates to scene coordinates */
export function screenToScene(
  screenX: number,
  screenY: number,
  cameraX: number,
  cameraY: number,
  zoom: number,
): Point {
  return {
    x: (screenX - cameraX) / zoom,
    y: (screenY - cameraY) / zoom,
  };
}

/** Convert scene coordinates to screen coordinates */
export function sceneToScreen(
  sceneX: number,
  sceneY: number,
  cameraX: number,
  cameraY: number,
  zoom: number,
): Point {
  return {
    x: sceneX * zoom + cameraX,
    y: sceneY * zoom + cameraY,
  };
}
