/**
 * Centralized state management using React context + useReducer.
 * Provides undo/redo, element CRUD, selection, camera, and clipboard.
 */
import React, { createContext, useContext } from 'react';
import {
  WhiteboardElement,
  AppState,
  ToolType,
  Camera,
  ElementStyle,
  DEFAULT_STYLE,
  AppStateSnapshot,
} from '../types';
import { duplicateElement, generateId } from '../utils';

// ─── Actions ────────────────────────────────────────────────────────────────

export type Action =
  | { type: 'SET_TOOL'; tool: ToolType }
  | { type: 'ADD_ELEMENT'; element: WhiteboardElement }
  | { type: 'UPDATE_ELEMENT'; id: string; updates: Partial<WhiteboardElement> }
  | { type: 'DELETE_ELEMENTS'; ids: string[] }
  | { type: 'SET_ELEMENTS'; elements: WhiteboardElement[] }
  | { type: 'SELECT_ELEMENTS'; ids: string[] }
  | { type: 'ADD_TO_SELECTION'; ids: string[] }
  | { type: 'CLEAR_SELECTION' }
  | { type: 'SELECT_ALL' }
  | { type: 'SET_CAMERA'; camera: Partial<Camera> }
  | { type: 'SET_STYLE'; style: Partial<ElementStyle> }
  | { type: 'UPDATE_SELECTED_STYLE'; style: Partial<ElementStyle> }
  | { type: 'SET_DRAWING'; isDrawing: boolean }
  | { type: 'SET_PANNING'; isPanning: boolean }
  | { type: 'PUSH_HISTORY' }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'COPY' }
  | { type: 'PASTE'; offsetX?: number; offsetY?: number }
  | { type: 'DUPLICATE' }
  | { type: 'GROUP_SELECTED' }
  | { type: 'UNGROUP_SELECTED' }
  | { type: 'LOCK_SELECTED' }
  | { type: 'UNLOCK_SELECTED' }
  | { type: 'BRING_FORWARD'; ids: string[] }
  | { type: 'SEND_BACKWARD'; ids: string[] }
  | { type: 'BRING_TO_FRONT'; ids: string[] }
  | { type: 'SEND_TO_BACK'; ids: string[] }
  | { type: 'IMPORT_STATE'; elements: WhiteboardElement[]; camera?: Camera };

// ─── Initial State ──────────────────────────────────────────────────────────

export const initialState: AppState = {
  elements: [],
  selectedElementIds: new Set(),
  activeTool: 'selection',
  camera: { x: 0, y: 0, zoom: 1 },
  currentStyle: { ...DEFAULT_STYLE },
  isDrawing: false,
  isPanning: false,
  history: [{ elements: [] }],
  historyIndex: 0,
  clipboard: [],
  groupCounter: 0,
};

// ─── Helpers ────────────────────────────────────────────────────────────────

function cloneElements(elements: WhiteboardElement[]): WhiteboardElement[] {
  return elements.map(el => ({
    ...el,
    style: { ...el.style },
    points: el.points ? el.points.map(p => ({ ...p })) : undefined,
  }));
}

function snapshot(elements: WhiteboardElement[]): AppStateSnapshot {
  return { elements: cloneElements(elements) };
}

const MAX_HISTORY = 100;

// ─── Reducer ────────────────────────────────────────────────────────────────

export function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_TOOL':
      return { ...state, activeTool: action.tool, isDrawing: false };

    case 'ADD_ELEMENT':
      return { ...state, elements: [...state.elements, action.element] };

    case 'UPDATE_ELEMENT':
      return {
        ...state,
        elements: state.elements.map(el =>
          el.id === action.id ? { ...el, ...action.updates, style: action.updates.style ? { ...el.style, ...action.updates.style } : el.style } : el,
        ),
      };

    case 'DELETE_ELEMENTS': {
      const idsSet = new Set(action.ids);
      const newSelected = new Set(state.selectedElementIds);
      action.ids.forEach(id => newSelected.delete(id));
      return {
        ...state,
        elements: state.elements.filter(el => !idsSet.has(el.id)),
        selectedElementIds: newSelected,
      };
    }

    case 'SET_ELEMENTS':
      return { ...state, elements: action.elements };

    case 'SELECT_ELEMENTS':
      return { ...state, selectedElementIds: new Set(action.ids) };

    case 'ADD_TO_SELECTION': {
      const newSet = new Set(state.selectedElementIds);
      action.ids.forEach(id => newSet.add(id));
      return { ...state, selectedElementIds: newSet };
    }

    case 'CLEAR_SELECTION':
      return { ...state, selectedElementIds: new Set() };

    case 'SELECT_ALL':
      return {
        ...state,
        selectedElementIds: new Set(state.elements.map(el => el.id)),
      };

    case 'SET_CAMERA':
      return { ...state, camera: { ...state.camera, ...action.camera } };

    case 'SET_STYLE':
      return { ...state, currentStyle: { ...state.currentStyle, ...action.style } };

    case 'UPDATE_SELECTED_STYLE': {
      const selected = state.selectedElementIds;
      return {
        ...state,
        currentStyle: { ...state.currentStyle, ...action.style },
        elements: state.elements.map(el =>
          selected.has(el.id) ? { ...el, style: { ...el.style, ...action.style } } : el,
        ),
      };
    }

    case 'SET_DRAWING':
      return { ...state, isDrawing: action.isDrawing };

    case 'SET_PANNING':
      return { ...state, isPanning: action.isPanning };

    case 'PUSH_HISTORY': {
      const newHistory = state.history.slice(0, state.historyIndex + 1);
      newHistory.push(snapshot(state.elements));
      if (newHistory.length > MAX_HISTORY) newHistory.shift();
      return {
        ...state,
        history: newHistory,
        historyIndex: newHistory.length - 1,
      };
    }

    case 'UNDO': {
      if (state.historyIndex <= 0) return state;
      const newIndex = state.historyIndex - 1;
      return {
        ...state,
        elements: cloneElements(state.history[newIndex].elements),
        historyIndex: newIndex,
        selectedElementIds: new Set(),
      };
    }

    case 'REDO': {
      if (state.historyIndex >= state.history.length - 1) return state;
      const newIndex = state.historyIndex + 1;
      return {
        ...state,
        elements: cloneElements(state.history[newIndex].elements),
        historyIndex: newIndex,
        selectedElementIds: new Set(),
      };
    }

    case 'COPY': {
      const selected = state.elements.filter(el => state.selectedElementIds.has(el.id));
      return { ...state, clipboard: cloneElements(selected) };
    }

    case 'PASTE': {
      if (state.clipboard.length === 0) return state;
      const ox = action.offsetX ?? 20;
      const oy = action.offsetY ?? 20;
      const pasted = state.clipboard.map(el => ({
        ...duplicateElement(el, 0),
        x: el.x + ox,
        y: el.y + oy,
      }));
      return {
        ...state,
        elements: [...state.elements, ...pasted],
        selectedElementIds: new Set(pasted.map(el => el.id)),
      };
    }

    case 'DUPLICATE': {
      const selected = state.elements.filter(el => state.selectedElementIds.has(el.id));
      const duped = selected.map(el => duplicateElement(el, 20));
      return {
        ...state,
        elements: [...state.elements, ...duped],
        selectedElementIds: new Set(duped.map(el => el.id)),
      };
    }

    case 'GROUP_SELECTED': {
      if (state.selectedElementIds.size < 2) return state;
      const groupId = `group-${generateId()}`;
      return {
        ...state,
        elements: state.elements.map(el =>
          state.selectedElementIds.has(el.id) ? { ...el, groupId } : el,
        ),
        groupCounter: state.groupCounter + 1,
      };
    }

    case 'UNGROUP_SELECTED': {
      return {
        ...state,
        elements: state.elements.map(el =>
          state.selectedElementIds.has(el.id) ? { ...el, groupId: null } : el,
        ),
      };
    }

    case 'LOCK_SELECTED':
      return {
        ...state,
        elements: state.elements.map(el =>
          state.selectedElementIds.has(el.id) ? { ...el, isLocked: true } : el,
        ),
      };

    case 'UNLOCK_SELECTED':
      return {
        ...state,
        elements: state.elements.map(el =>
          state.selectedElementIds.has(el.id) ? { ...el, isLocked: false } : el,
        ),
      };

    case 'BRING_FORWARD': {
      const ids = new Set(action.ids);
      const elems = [...state.elements];
      for (let i = elems.length - 2; i >= 0; i--) {
        if (ids.has(elems[i].id) && !ids.has(elems[i + 1].id)) {
          [elems[i], elems[i + 1]] = [elems[i + 1], elems[i]];
        }
      }
      return { ...state, elements: elems };
    }

    case 'SEND_BACKWARD': {
      const ids = new Set(action.ids);
      const elems = [...state.elements];
      for (let i = 1; i < elems.length; i++) {
        if (ids.has(elems[i].id) && !ids.has(elems[i - 1].id)) {
          [elems[i], elems[i - 1]] = [elems[i - 1], elems[i]];
        }
      }
      return { ...state, elements: elems };
    }

    case 'BRING_TO_FRONT': {
      const ids = new Set(action.ids);
      const target = state.elements.filter(el => ids.has(el.id));
      const rest = state.elements.filter(el => !ids.has(el.id));
      return { ...state, elements: [...rest, ...target] };
    }

    case 'SEND_TO_BACK': {
      const ids = new Set(action.ids);
      const target = state.elements.filter(el => ids.has(el.id));
      const rest = state.elements.filter(el => !ids.has(el.id));
      return { ...state, elements: [...target, ...rest] };
    }

    case 'IMPORT_STATE':
      return {
        ...state,
        elements: action.elements,
        camera: action.camera ?? state.camera,
        history: [snapshot(action.elements)],
        historyIndex: 0,
        selectedElementIds: new Set(),
      };

    default:
      return state;
  }
}

// ─── Context ────────────────────────────────────────────────────────────────

export interface AppContextType {
  state: AppState;
  dispatch: React.Dispatch<Action>;
}

export const AppContext = createContext<AppContextType>({
  state: initialState,
  dispatch: () => {},
});

export function useAppState(): AppContextType {
  return useContext(AppContext);
}
