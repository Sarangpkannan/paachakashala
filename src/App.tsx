import React from 'react';
import { KitchenScene } from './scene/KitchenScene';
import { useGameStore } from './store/gameStore';
import { MainMenu } from './components/MainMenu';
import { CookbookModal } from './components/CookbookModal';
import { GameplayHUD } from './components/GameplayHUD';
import { StorageModal } from './components/StorageModal';
import {
  HowToPlayOverlay,
  PauseOverlay,
  RecipeResultOverlay,
  RushResultOverlay,
  SettingsOverlay,
} from './components/Overlays';
import { useViewportState } from './engine/fullscreen';

class SceneErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            height: '100%',
            background: '#231914',
            color: '#fff9ef',
            fontFamily: 'Nunito, sans-serif',
            padding: 32,
            textAlign: 'center',
          }}
        >
          <div>
            <h2 style={{ fontFamily: 'Fredoka, sans-serif', marginBottom: 8 }}>
              3D Kitchen failed to initialize
            </h2>
            <p style={{ opacity: 0.8 }}>{this.state.error.message}</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const isPlaying = screen === 'free_cooking' || screen === 'restaurant_rush';
  const viewport = useViewportState();

  return (
    <div
      className={`app-root ${viewport.isFullscreen ? 'is-fullscreen' : ''}`}
      data-device={viewport.deviceClass}
      data-orientation={viewport.orientation}
      data-touch={viewport.isTouch ? 'true' : 'false'}
    >
      <div className="canvas-layer">
        <SceneErrorBoundary>
          <KitchenScene />
        </SceneErrorBoundary>
      </div>

      <div className="ui-layer" style={{ pointerEvents: 'none' }}>
        {screen === 'menu' && <MainMenu />}
        {screen === 'cookbook' && <CookbookModal />}
        {isPlaying && (
          <>
            <GameplayHUD />
            <StorageModal />
          </>
        )}
        {screen === 'pause' && <PauseOverlay />}
        {screen === 'recipe_result' && <RecipeResultOverlay />}
        {screen === 'rush_result' && <RushResultOverlay />}
        {screen === 'settings' && <SettingsOverlay />}
        {screen === 'how_to_play' && <HowToPlayOverlay />}
      </div>
    </div>
  );
};
export default App;
