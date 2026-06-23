/**
 * Core type definitions for the whiteboard application.
 * All element shapes, styling, and state types are defined here.
 */

/** Supported drawing tool types */
export type ToolType =
  | 'selection'
  | 'rectangle'
  | 'ellipse'
  | 'diamond'
  | 'line'
  | 'arrow'
  | 'pencil'
  | 'text';

/** Stroke style options */
export type StrokeStyle = 'solid' | 'dashed' | 'dotted';

/** Fill style options */
export type FillStyle = 'solid' | 'hachure' | 'cross-hatch' | 'none';

/** Font family options */
export type FontFamily = 'hand' | 'normal' | 'code';

/** Text alignment */
export type TextAlign = 'left' | 'center' | 'right';

/** A 2D point */
export interface Point {
  x: number;
  y: number;
}

/** Style properties shared by all elements */
export interface ElementStyle {
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  opacity: number;
  roughness: number;         // 0 = smooth, 1+ = sketchy
  fillStyle: FillStyle;
  strokeStyle: StrokeStyle;
  fontFamily: FontFamily;
  fontSize: number;
  textAlign: TextAlign;
}

/** Base element all shapes extend */
export interface BaseElement {
  id: string;
  type: ToolType;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;             // rotation in radians
  style: ElementStyle;
  isLocked: boolean;
  groupId: string | null;
  points?: Point[];          // for line, arrow, pencil
  text?: string;             // for text elements
  seed: number;              // roughjs seed for consistent rendering
}

/** Alias for convenience */
export type WhiteboardElement = BaseElement;

/** Camera / viewport state */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

/** Selection bounding box with handles */
export interface SelectionBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Handle positions for resize */
export type HandlePosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'rotation';

/** Application state snapshot for history */
export interface AppStateSnapshot {
  elements: WhiteboardElement[];
}

/** Complete application state */
export interface AppState {
  elements: WhiteboardElement[];
  selectedElementIds: Set<string>;
  activeTool: ToolType;
  camera: Camera;
  currentStyle: ElementStyle;
  isDrawing: boolean;
  isPanning: boolean;
  history: AppStateSnapshot[];
  historyIndex: number;
  clipboard: WhiteboardElement[];
  groupCounter: number;
}

/** Default element style */
export const DEFAULT_STYLE: ElementStyle = {
  strokeColor: '#1e1e1e',
  fillColor: 'transparent',
  strokeWidth: 2,
  opacity: 1,
  roughness: 1,
  fillStyle: 'hachure',
  strokeStyle: 'solid',
  fontFamily: 'hand',
  fontSize: 20,
  textAlign: 'left',
};
