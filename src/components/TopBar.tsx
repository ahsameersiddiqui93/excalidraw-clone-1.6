/**
 * Top controls bar – undo/redo, export, import, and element actions.
 */
import React, { useRef } from 'react';
import { useAppState } from '../state/store';
import { canvasToDataURL, elementsToSVG } from '../renderers/canvasRenderer';
import { saveAs } from 'file-saver';
import { WhiteboardElement } from '../types';

const TopBar: React.FC = () => {
  const { state, dispatch } = useAppState();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasSelection = state.selectedElementIds.size > 0;
  const selectedIds = [...state.selectedElementIds];

  // ─── Undo / Redo ──────────────────────────────────────────────
  const undo = () => dispatch({ type: 'UNDO' });
  const redo = () => dispatch({ type: 'REDO' });

  // ─── Export ───────────────────────────────────────────────────
  const exportPNG = () => {
    if (state.elements.length === 0) return;
    const dataURL = canvasToDataURL(state.elements);
    const link = document.createElement('a');
    link.download = 'whiteboard.png';
    link.href = dataURL;
    link.click();
  };

  const exportSVG = () => {
    if (state.elements.length === 0) return;
    const svg = elementsToSVG(state.elements);
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    saveAs(blob, 'whiteboard.svg');
  };

  const exportJSON = () => {
    const data = {
      version: 1,
      elements: state.elements,
      camera: state.camera,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    saveAs(blob, 'whiteboard.json');
  };

  // ─── Import ───────────────────────────────────────────────────
  const importJSON = () => {
    fileInputRef.current?.click();
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target?.result as string);
        if (data.elements && Array.isArray(data.elements)) {
          dispatch({
            type: 'IMPORT_STATE',
            elements: data.elements as WhiteboardElement[],
            camera: data.camera,
          });
        }
      } catch (err) {
        console.error('Failed to import JSON:', err);
      }
    };
    reader.readAsText(file);
    // Reset file input
    e.target.value = '';
  };

  // ─── Element Actions ──────────────────────────────────────────
  const deleteSelected = () => {
    if (hasSelection) {
      dispatch({ type: 'DELETE_ELEMENTS', ids: selectedIds });
      dispatch({ type: 'PUSH_HISTORY' });
    }
  };

  const duplicateSelected = () => {
    dispatch({ type: 'DUPLICATE' });
    dispatch({ type: 'PUSH_HISTORY' });
  };

  return (
    <div style={styles.container}>
      {/* Left: App title */}
      <div style={styles.left}>
        <span style={styles.title}>✏️ Whiteboard</span>
      </div>

      {/* Center: Undo / Redo */}
      <div style={styles.center}>
        <button
          style={styles.btn}
          onClick={undo}
          disabled={state.historyIndex <= 0}
          title="Undo (Ctrl+Z)"
        >
          ↶
        </button>
        <button
          style={styles.btn}
          onClick={redo}
          disabled={state.historyIndex >= state.history.length - 1}
          title="Redo (Ctrl+Shift+Z)"
        >
          ↷
        </button>

        <div style={styles.divider} />

        {/* Element actions */}
        {hasSelection && (
          <>
            <button style={styles.btn} onClick={deleteSelected} title="Delete (Del)">
              🗑
            </button>
            <button style={styles.btn} onClick={duplicateSelected} title="Duplicate (Ctrl+D)">
              ⧉
            </button>
            <button
              style={styles.btn}
              onClick={() => dispatch({ type: 'GROUP_SELECTED' })}
              title="Group (Ctrl+G)"
            >
              ⊞
            </button>
            <button
              style={styles.btn}
              onClick={() => dispatch({ type: 'UNGROUP_SELECTED' })}
              title="Ungroup (Ctrl+Shift+G)"
            >
              ⊟
            </button>
            <button
              style={styles.btn}
              onClick={() => dispatch({ type: 'LOCK_SELECTED' })}
              title="Lock"
            >
              🔒
            </button>
            <button
              style={styles.btn}
              onClick={() => dispatch({ type: 'UNLOCK_SELECTED' })}
              title="Unlock"
            >
              🔓
            </button>
            <div style={styles.divider} />
            <button
              style={styles.btn}
              onClick={() => dispatch({ type: 'BRING_TO_FRONT', ids: selectedIds })}
              title="Bring to Front"
            >
              ⬆
            </button>
            <button
              style={styles.btn}
              onClick={() => dispatch({ type: 'SEND_TO_BACK', ids: selectedIds })}
              title="Send to Back"
            >
              ⬇
            </button>
          </>
        )}
      </div>

      {/* Right: Export / Import */}
      <div style={styles.right}>
        <button style={styles.btn} onClick={exportPNG} title="Export PNG">
          PNG
        </button>
        <button style={styles.btn} onClick={exportSVG} title="Export SVG">
          SVG
        </button>
        <button style={styles.btn} onClick={exportJSON} title="Export JSON">
          💾
        </button>
        <button style={styles.btn} onClick={importJSON} title="Import JSON">
          📂
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          style={{ display: 'none' }}
          onChange={handleFileImport}
        />
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 48,
    background: '#ffffff',
    borderBottom: '1px solid #e0e0e0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 16px',
    zIndex: 100,
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
  },
  left: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: 700,
    color: '#333',
  },
  center: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  right: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  btn: {
    border: 'none',
    background: 'transparent',
    borderRadius: 6,
    padding: '6px 10px',
    cursor: 'pointer',
    fontSize: 14,
    color: '#333',
    transition: 'background 0.15s',
  },
  divider: {
    width: 1,
    height: 24,
    background: '#e0e0e0',
    margin: '0 6px',
  },
};

export default TopBar;
