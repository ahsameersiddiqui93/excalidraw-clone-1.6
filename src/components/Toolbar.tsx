/**
 * Left-side tool panel.
 * Provides buttons for selecting the active drawing tool.
 */
import React from 'react';
import { useAppState } from '../state/store';
import { ToolType } from '../types';

const tools: { type: ToolType; label: string; icon: string; shortcut: string }[] = [
  { type: 'selection', label: 'Select', icon: '↖', shortcut: 'V' },
  { type: 'rectangle', label: 'Rectangle', icon: '□', shortcut: 'R' },
  { type: 'ellipse', label: 'Ellipse', icon: '○', shortcut: 'O' },
  { type: 'diamond', label: 'Diamond', icon: '◇', shortcut: 'D' },
  { type: 'line', label: 'Line', icon: '╱', shortcut: 'L' },
  { type: 'arrow', label: 'Arrow', icon: '→', shortcut: 'A' },
  { type: 'pencil', label: 'Pencil', icon: '✎', shortcut: 'P' },
  { type: 'text', label: 'Text', icon: 'T', shortcut: 'T' },
];

const Toolbar: React.FC = () => {
  const { state, dispatch } = useAppState();

  return (
    <div style={styles.container}>
      {tools.map(tool => (
        <button
          key={tool.type}
          title={`${tool.label} (${tool.shortcut})`}
          onClick={() => dispatch({ type: 'SET_TOOL', tool: tool.type })}
          style={{
            ...styles.button,
            ...(state.activeTool === tool.type ? styles.active : {}),
          }}
        >
          <span style={styles.icon}>{tool.icon}</span>
        </button>
      ))}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'absolute',
    left: 12,
    top: '50%',
    transform: 'translateY(-50%)',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    background: '#ffffff',
    borderRadius: 8,
    padding: 6,
    boxShadow: '0 2px 12px rgba(0,0,0,0.12)',
    zIndex: 100,
    border: '1px solid #e0e0e0',
  },
  button: {
    width: 36,
    height: 36,
    border: 'none',
    borderRadius: 6,
    background: 'transparent',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background 0.15s',
    fontSize: 16,
  },
  active: {
    background: '#e8f0fe',
    color: '#1a73e8',
  },
  icon: {
    fontSize: 18,
    lineHeight: 1,
  },
};

export default Toolbar;
