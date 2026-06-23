/**
 * Main App component.
 * Sets up the state provider and lays out all UI components.
 */
import React, { useReducer } from 'react';
import { AppContext, appReducer, initialState } from './state/store';
import Canvas from './components/Canvas';
import Toolbar from './components/Toolbar';
import TopBar from './components/TopBar';
import StylePanel from './components/StylePanel';
import ZoomControls from './components/ZoomControls';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';

/** Inner component that has access to the context */
const AppInner: React.FC = () => {
  useKeyboardShortcuts();

  return (
    <div style={{ width: '100%', height: '100vh', position: 'relative', overflow: 'hidden' }}>
      <TopBar />
      <div style={{ position: 'absolute', top: 48, left: 0, right: 0, bottom: 0 }}>
        <Canvas />
        <Toolbar />
        <StylePanel />
        <ZoomControls />
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [state, dispatch] = useReducer(appReducer, initialState);

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      <AppInner />
    </AppContext.Provider>
  );
};

export default App;
