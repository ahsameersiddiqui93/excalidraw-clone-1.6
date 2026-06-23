/**
 * Style panel – appears at top when elements are selected.
 * Allows editing stroke color, fill, width, opacity, roughness, font, etc.
 */
import React from 'react';
import { useAppState } from '../state/store';
import { FillStyle, StrokeStyle, FontFamily, TextAlign } from '../types';

const COLORS = [
  '#1e1e1e', '#e03131', '#2f9e44', '#1971c2', '#f08c00',
  '#7048e8', '#0c8599', '#e64980', '#868e96', '#ffffff',
];

const StylePanel: React.FC = () => {
  const { state, dispatch } = useAppState();

  if (state.selectedElementIds.size === 0 && state.activeTool === 'selection') {
    return null;
  }

  const style = state.currentStyle;
  const hasSelection = state.selectedElementIds.size > 0;

  const updateStyle = (updates: Record<string, any>) => {
    if (hasSelection) {
      dispatch({ type: 'UPDATE_SELECTED_STYLE', style: updates });
    } else {
      dispatch({ type: 'SET_STYLE', style: updates });
    }
  };

  return (
    <div style={styles.container}>
      {/* Stroke Color */}
      <div style={styles.section}>
        <label style={styles.label}>Stroke</label>
        <div style={styles.colorRow}>
          {COLORS.map(c => (
            <button
              key={`stroke-${c}`}
              onClick={() => updateStyle({ strokeColor: c })}
              style={{
                ...styles.colorBtn,
                background: c,
                border: c === style.strokeColor ? '2px solid #4a90d9' : '1px solid #ddd',
              }}
            />
          ))}
        </div>
      </div>

      {/* Fill Color */}
      <div style={styles.section}>
        <label style={styles.label}>Fill</label>
        <div style={styles.colorRow}>
          <button
            onClick={() => updateStyle({ fillColor: 'transparent' })}
            style={{
              ...styles.colorBtn,
              background: '#fff',
              border: style.fillColor === 'transparent' ? '2px solid #4a90d9' : '1px solid #ddd',
              position: 'relative',
            }}
          >
            <span style={{ position: 'absolute', fontSize: 10, color: '#999' }}>∅</span>
          </button>
          {COLORS.filter(c => c !== '#ffffff').map(c => (
            <button
              key={`fill-${c}`}
              onClick={() => updateStyle({ fillColor: c })}
              style={{
                ...styles.colorBtn,
                background: c,
                border: c === style.fillColor ? '2px solid #4a90d9' : '1px solid #ddd',
              }}
            />
          ))}
        </div>
      </div>

      {/* Stroke Width */}
      <div style={styles.section}>
        <label style={styles.label}>Width</label>
        <div style={styles.row}>
          {[1, 2, 4, 6].map(w => (
            <button
              key={w}
              onClick={() => updateStyle({ strokeWidth: w })}
              style={{
                ...styles.optionBtn,
                background: w === style.strokeWidth ? '#e8f0fe' : 'transparent',
              }}
            >
              <div style={{ width: 20, height: w, background: '#333', borderRadius: 1 }} />
            </button>
          ))}
        </div>
      </div>

      {/* Stroke Style */}
      <div style={styles.section}>
        <label style={styles.label}>Style</label>
        <div style={styles.row}>
          {(['solid', 'dashed', 'dotted'] as StrokeStyle[]).map(s => (
            <button
              key={s}
              onClick={() => updateStyle({ strokeStyle: s })}
              style={{
                ...styles.optionBtn,
                background: s === style.strokeStyle ? '#e8f0fe' : 'transparent',
                fontSize: 11,
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Roughness */}
      <div style={styles.section}>
        <label style={styles.label}>Roughness</label>
        <input
          type="range"
          min="0"
          max="3"
          step="0.5"
          value={style.roughness}
          onChange={e => updateStyle({ roughness: parseFloat(e.target.value) })}
          style={{ width: '100%' }}
        />
      </div>

      {/* Opacity */}
      <div style={styles.section}>
        <label style={styles.label}>Opacity</label>
        <input
          type="range"
          min="0.1"
          max="1"
          step="0.1"
          value={style.opacity}
          onChange={e => updateStyle({ opacity: parseFloat(e.target.value) })}
          style={{ width: '100%' }}
        />
      </div>

      {/* Fill Style */}
      <div style={styles.section}>
        <label style={styles.label}>Fill Style</label>
        <div style={styles.row}>
          {(['none', 'solid', 'hachure', 'cross-hatch'] as FillStyle[]).map(f => (
            <button
              key={f}
              onClick={() => updateStyle({ fillStyle: f })}
              style={{
                ...styles.optionBtn,
                background: f === style.fillStyle ? '#e8f0fe' : 'transparent',
                fontSize: 10,
              }}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Font (only relevant for text) */}
      <div style={styles.section}>
        <label style={styles.label}>Font</label>
        <div style={styles.row}>
          {([
            { key: 'hand' as FontFamily, label: 'Hand' },
            { key: 'normal' as FontFamily, label: 'Normal' },
            { key: 'code' as FontFamily, label: 'Code' },
          ]).map(f => (
            <button
              key={f.key}
              onClick={() => updateStyle({ fontFamily: f.key })}
              style={{
                ...styles.optionBtn,
                background: f.key === style.fontFamily ? '#e8f0fe' : 'transparent',
                fontSize: 11,
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Font Size */}
      <div style={styles.section}>
        <label style={styles.label}>Size</label>
        <div style={styles.row}>
          {[16, 20, 28, 36].map(s => (
            <button
              key={s}
              onClick={() => updateStyle({ fontSize: s })}
              style={{
                ...styles.optionBtn,
                background: s === style.fontSize ? '#e8f0fe' : 'transparent',
                fontSize: 11,
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Text Align */}
      <div style={styles.section}>
        <label style={styles.label}>Align</label>
        <div style={styles.row}>
          {(['left', 'center', 'right'] as TextAlign[]).map(a => (
            <button
              key={a}
              onClick={() => updateStyle({ textAlign: a })}
              style={{
                ...styles.optionBtn,
                background: a === style.textAlign ? '#e8f0fe' : 'transparent',
                fontSize: 11,
              }}
            >
              {a === 'left' ? '⫷' : a === 'center' ? '⫶' : '⫸'}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'absolute',
    top: 56,
    left: 64,
    background: '#ffffff',
    borderRadius: 8,
    padding: 12,
    boxShadow: '0 2px 12px rgba(0,0,0,0.12)',
    zIndex: 100,
    border: '1px solid #e0e0e0',
    width: 220,
    maxHeight: 'calc(100vh - 80px)',
    overflowY: 'auto',
  },
  section: {
    marginBottom: 10,
  },
  label: {
    fontSize: 11,
    color: '#666',
    marginBottom: 4,
    display: 'block',
    fontWeight: 600,
  },
  colorRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 4,
  },
  colorBtn: {
    width: 20,
    height: 20,
    borderRadius: 4,
    cursor: 'pointer',
    padding: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    display: 'flex',
    gap: 4,
    flexWrap: 'wrap',
  },
  optionBtn: {
    border: '1px solid #e0e0e0',
    borderRadius: 4,
    padding: '4px 8px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 32,
  },
};

export default StylePanel;
