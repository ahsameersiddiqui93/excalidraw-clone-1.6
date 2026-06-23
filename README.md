# ✏️ Whiteboard

A production-quality infinite canvas whiteboard application built with React, TypeScript, and HTML5 Canvas. Features sketch-style rendering via [roughjs](https://roughjs.com/) and smooth freehand drawing via [perfect-freehand](https://github.com/steveruizok/perfect-freehand).

![Whiteboard](https://img.shields.io/badge/status-production--ready-green)

---

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

The app will open at **http://localhost:3000**.

---

## 🏗️ Architecture

### System Overview

```
┌──────────────────────────────────────────────────────┐
│                     App (Provider)                    │
│  ┌──────────┐ ┌──────────┐ ┌────────┐ ┌──────────┐  │
│  │  TopBar   │ │ Toolbar  │ │ Canvas │ │  Style   │  │
│  │(actions)  │ │ (tools)  │ │(render)│ │  Panel   │  │
│  └────┬─────┘ └────┬─────┘ └───┬────┘ └────┬─────┘  │
│       │             │           │            │        │
│  ┌────┴─────────────┴───────────┴────────────┴────┐  │
│  │           State (useReducer + Context)          │  │
│  │   elements | camera | selection | history       │  │
│  └────────────────────┬───────────────────────────┘  │
│                       │                               │
│  ┌────────────────────┴───────────────────────────┐  │
│  │            Canvas Renderer (roughjs)            │  │
│  │   element drawing | grid | selection UI         │  │
│  └────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────┘
```

### Folder Structure

```
src/
├── main.tsx                 # Entry point
├── App.tsx                  # Root component with state provider
├── types/
│   └── index.ts             # All TypeScript types & interfaces
├── state/
│   └── store.ts             # Reducer, actions, context, initial state
├── utils/
│   └── index.ts             # Geometry, hit-testing, element creation
├── renderers/
│   └── canvasRenderer.ts    # Canvas rendering engine (roughjs)
├── components/
│   ├── Canvas.tsx           # Main canvas with pointer interactions
│   ├── Toolbar.tsx          # Left-side tool selector
│   ├── TopBar.tsx           # Top bar (undo/redo, export, actions)
│   ├── StylePanel.tsx       # Element styling controls
│   └── ZoomControls.tsx     # Bottom-right zoom controls
└── hooks/
    └── useKeyboardShortcuts.ts  # Global keyboard shortcuts
```

### Data Model

Every element on the canvas is a `WhiteboardElement`:

```typescript
interface WhiteboardElement {
  id: string;
  type: 'rectangle' | 'ellipse' | 'diamond' | 'line' | 'arrow' | 'pencil' | 'text';
  x: number; y: number;
  width: number; height: number;
  angle: number;
  style: ElementStyle;
  isLocked: boolean;
  groupId: string | null;
  points?: Point[];
  text?: string;
  seed: number;
}
```

### Rendering Strategy

- **HTML5 Canvas** for all drawing (no SVG DOM overhead)
- **roughjs** for sketch/hand-drawn appearance with configurable roughness
- **perfect-freehand** for natural freehand pencil strokes
- **requestAnimationFrame** for smooth render loop
- **Camera transform** applied via canvas matrix for infinite pan/zoom
- **Device pixel ratio** handling for crisp rendering on high-DPI displays

### State Management

- **React Context + useReducer** – single source of truth
- **Immutable state updates** – all reducer cases return new state
- **History stack** with max 100 snapshots for undo/redo
- **Deep cloning** of elements for history snapshots

---

## ✨ Features

### Drawing Tools
| Tool | Shortcut | Description |
|------|----------|-------------|
| Select | `V` / `S` | Select, move, resize, rotate elements |
| Rectangle | `R` | Draw rectangles |
| Ellipse | `O` | Draw ellipses/circles |
| Diamond | `D` | Draw diamond shapes |
| Line | `L` | Draw straight lines |
| Arrow | `A` | Draw arrows with arrowheads |
| Pencil | `P` | Freehand drawing |
| Text | `T` | Add text elements |

### Element Operations
- **Create** – Click and drag to create shapes
- **Move** – Click and drag selected elements
- **Resize** – Drag corner handles
- **Rotate** – Drag rotation handle above element
- **Multi-select** – Shift+click or rubber-band selection
- **Group/Ungroup** – `Ctrl+G` / `Ctrl+Shift+G`
- **Copy/Paste** – `Ctrl+C` / `Ctrl+V`
- **Cut** – `Ctrl+X`
- **Duplicate** – `Ctrl+D`
- **Delete** – `Delete` / `Backspace`
- **Lock/Unlock** – Via top bar buttons
- **Layer ordering** – Bring forward/backward, front/back

### Styling
- Stroke color (10 preset colors)
- Fill color with transparent option
- Stroke width (1, 2, 4, 6)
- Stroke style (solid, dashed, dotted)
- Fill style (none, solid, hachure, cross-hatch)
- Roughness slider (smooth to very sketchy)
- Opacity slider
- Font family (Hand, Normal, Code)
- Font size (16, 20, 28, 36)
- Text alignment (left, center, right)

### Canvas
- **Infinite canvas** – Pan and zoom without bounds
- **Smooth panning** – Scroll wheel, trackpad, middle-click, or Space+drag
- **Smooth zooming** – Ctrl+scroll, pinch, or Ctrl+/Ctrl-
- **Grid dots** – Subtle alignment grid
- **High-DPI** – Crisp rendering on retina displays

### History
- **Undo** – `Ctrl+Z` (up to 100 steps)
- **Redo** – `Ctrl+Shift+Z` or `Ctrl+Y`

### Import/Export
- **PNG** – Rasterized export at 2x resolution
- **SVG** – Vector export
- **JSON** – Full scene serialization (elements + camera)
- **JSON Import** – Restore saved scenes

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `V` / `S` | Selection tool |
| `R` | Rectangle tool |
| `O` | Ellipse tool |
| `D` | Diamond tool |
| `L` | Line tool |
| `A` | Arrow tool |
| `P` | Pencil tool |
| `T` | Text tool |
| `Space` (hold) | Pan mode |
| `Ctrl+Z` | Undo |
| `Ctrl+Shift+Z` | Redo |
| `Ctrl+C` | Copy |
| `Ctrl+V` | Paste |
| `Ctrl+X` | Cut |
| `Ctrl+D` | Duplicate |
| `Ctrl+A` | Select all |
| `Ctrl+G` | Group |
| `Ctrl+Shift+G` | Ungroup |
| `Delete` / `Backspace` | Delete selected |
| `Escape` | Deselect / reset tool |
| `Ctrl+=` | Zoom in |
| `Ctrl+-` | Zoom out |
| `Ctrl+0` | Reset zoom |
| `Ctrl+]` | Bring forward |
| `Ctrl+[` | Send backward |

---

## 🔧 Technical Stack

| Technology | Purpose |
|-----------|---------|
| React 19 | UI framework |
| TypeScript | Type safety |
| Vite | Build tool & dev server |
| roughjs | Sketch-style rendering |
| perfect-freehand | Freehand stroke generation |
| file-saver | File download handling |
| HTML5 Canvas | Rendering engine |

---

## 📋 Feature Parity Checklist

- [x] Infinite canvas with pan & zoom
- [x] Rectangle tool
- [x] Ellipse tool
- [x] Diamond tool
- [x] Line tool
- [x] Arrow tool
- [x] Pencil/freehand tool
- [x] Text tool
- [x] Selection & multi-selection
- [x] Move elements
- [x] Resize elements
- [x] Rotate elements
- [x] Group/ungroup
- [x] Copy/paste/cut
- [x] Duplicate
- [x] Delete
- [x] Lock/unlock
- [x] Layer ordering
- [x] Stroke color
- [x] Fill color
- [x] Stroke width
- [x] Stroke style
- [x] Fill style
- [x] Roughness/sketch appearance
- [x] Opacity
- [x] Font family
- [x] Font size
- [x] Text alignment
- [x] Undo/redo (100 steps)
- [x] PNG export
- [x] SVG export
- [x] JSON export
- [x] JSON import
- [x] Keyboard shortcuts
- [x] Grid dots
- [x] High-DPI support
- [x] Minimalist UI layout

---

## ⚠️ Known Limitations

1. **No real-time collaboration** – Single-user only (no WebSocket/CRDT)
2. **No image embedding** – Cannot insert images onto canvas
3. **Text editing** is basic – No rich text formatting
4. **No connectors** – Arrows don't snap to elements
5. **No library/shapes panel** – Custom shape libraries not supported
6. **SVG export** uses basic shapes – No roughjs sketch style in SVG output
7. **No dark mode** – Light theme only
8. **No touch gesture support** for multi-touch pinch zoom
9. **No local storage persistence** – Must export/import to save
10. **Rotation** doesn't preserve proportions during resize

---

## 🧪 Testing Strategy

### Unit Testing (recommended additions)
- **Utils** – Test geometry functions, hit-testing, element creation
- **Reducer** – Test all action types produce correct state transitions
- **Rendering** – Snapshot tests for canvas output

### Integration Testing
- **Tool interactions** – Verify each tool creates correct elements
- **Selection** – Test single/multi/rubber-band selection
- **History** – Verify undo/redo state transitions
- **Import/Export** – Round-trip JSON serialization

### Manual Testing
- Draw with each tool and verify visual output
- Test pan/zoom with mouse wheel, trackpad, and keyboard
- Verify all keyboard shortcuts
- Test export formats (PNG, SVG, JSON)
- Import previously exported JSON files

---

## 📄 License

MIT
