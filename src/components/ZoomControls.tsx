/**
 * Floating zoom controls – bottom-right corner.
 * Shows current zoom %, zoom in/out, reset zoom, and fit-to-content.
 */
import React from 'react';
import { useAppState } from '../state/store';
import { clamp, getBoundingBox } from '../utils';

const ZoomControls: React.FC = () => {
  const { state, dispatch } = useAppState();
  const zoom = state.camera.zoom;

  const setZoom = (newZoom: number) => {
    const clamped = clamp(newZoom, 0.1, 10);
    // Zoom toward center of viewport
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const factor = clamped / zoom;
    const newX = vw / 2 - (vw / 2 - state.camera.x) * factor;
    const newY = vh / 2 - (vh / 2 - state.camera.y) * factor;
    dispatch({ type: 'SET_CAMERA', camera: { x: newX, y: newY, zoom: clamped } });
  };

  const zoomIn = () => setZoom(zoom * 1.2);
  const zoomOut = () => setZoom(zoom / 1.2);
  const resetZoom = () => {
    dispatch({ type: 'SET_CAMERA', camera: { x: 0, y: 0, zoom: 1 } });
  };

  const fitToContent = () => {
    if (state.elements.length === 0) {
      resetZoom();
      return;
    }
    const bbox = getBoundingBox(state.elements);
    const padding = 60;
    const vw = window.innerWidth;
    const vh = window.innerHeight - 48; // account for top bar
    const scaleX = (vw - padding * 2) / bbox.width;
    const scaleY = (vh - padding * 2) / bbox.height;
    const newZoom = clamp(Math.min(scaleX, scaleY), 0.1, 2);
    const newX = (vw - bbox.width * newZoom) / 2 - bbox.x * newZoom;
    const newY = (vh - bbox.height * newZoom) / 2 - bbox.y * newZoom + 48;
    dispatch({ type: 'SET_CAMERA', camera: { x: newX, y: newY, zoom: newZoom } });
  };

  return (
    <div style={styles.container}>
      <button style={styles.btn} onClick={zoomOut} title="Zoom Out (Ctrl+-)">
        −
      </button>
      <button
        style={{ ...styles.btn, minWidth: 50, fontSize: 12 }}
        onClick={resetZoom}
        title="Reset Zoom (Ctrl+0)"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button style={styles.btn} onClick={zoomIn} title="Zoom In (Ctrl+=)">
        +
      </button>
      <button style={styles.btn} onClick={fitToContent} title="Fit to Content (Ctrl+1)">
        ⊡
      </button>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    background: '#ffffff',
    borderRadius: 8,
    padding: 4,
    boxShadow: '0 2px 12px rgba(0,0,0,0.12)',
    zIndex: 100,
    border: '1px solid #e0e0e0',
  },
  btn: {
    width: 32,
    height: 32,
    border: 'none',
    borderRadius: 6,
    background: 'transparent',
    cursor: 'pointer',
    fontSize: 16,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#333',
  },
};

export default ZoomControls;
