import React from 'react';
import {
  BookOpen,
  ChefHat,
  Flame,
  HelpCircle,
  Maximize2,
  Minimize2,
  Play,
  Settings,
  UtensilsCrossed,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { RECIPES } from '../data/recipes';
import { toggleImmersiveFullscreen, useViewportState } from '../engine/fullscreen';

export const MainMenu: React.FC = () => {
  const openCookbook = useGameStore((s) => s.openCookbook);
  const startRestaurantRush = useGameStore((s) => s.startRestaurantRush);
  const openSettings = useGameStore((s) => s.openSettings);
  const openHowToPlay = useGameStore((s) => s.openHowToPlay);
  const save = useGameStore((s) => s.save);
  const viewport = useViewportState();

  return (
    <div className="menu-overlay">
      <div className="menu-left">
        <div className="logo-badge">
          <ChefHat size={15} /> ALL {RECIPES.length} RECIPES UNLOCKED
        </div>

        <h1 className="logo-title">
          CHEF&apos;S<br />
          <span>CHAOS</span>
        </h1>

        <p className="logo-tagline">Your kitchen. Your rules. Your masterpiece.</p>

        <div className="menu-actions">
          <button
            className="btn btn-coral btn-lg"
            onClick={() => openCookbook('menu')}
            data-testid="btn-free-cooking"
          >
            <Play size={22} fill="currentColor" /> PLAY FREE COOKING
          </button>

          <button
            className="btn btn-mint btn-lg"
            onClick={startRestaurantRush}
            data-testid="btn-restaurant-rush"
          >
            <Flame size={22} /> PLAY RESTAURANT RUSH
          </button>

          <div className="menu-secondary-row">
            <button
              className="btn btn-amber btn-sm"
              onClick={() => openCookbook('menu')}
              data-testid="btn-food-menu"
            >
              <BookOpen size={16} /> FOOD MENU
            </button>
            <button
              className="btn btn-cream btn-sm"
              onClick={openHowToPlay}
              data-testid="btn-how-to-play"
            >
              <HelpCircle size={16} /> HOW TO PLAY
            </button>
            <button
              className="btn btn-cream btn-sm"
              onClick={openSettings}
              data-testid="btn-settings"
            >
              <Settings size={16} /> SETTINGS
            </button>
            <button
              className={`btn btn-sm ${viewport.isFullscreen ? 'btn-dark' : 'btn-cream'}`}
              onClick={() => void toggleImmersiveFullscreen()}
              data-testid="btn-fullscreen-menu"
            >
              {viewport.isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              {viewport.isFullscreen ? 'EXIT FULL' : 'FULLSCREEN'}
            </button>
          </div>
        </div>
      </div>

      <div className="menu-stats-pill">
        <div className="stat-chip">
          <strong>{save.totalRecipesPrepared}</strong>
          <span><UtensilsCrossed size={11} style={{ display: 'inline' }} /> Dishes</span>
        </div>
        <div className="stat-chip">
          <strong>{save.rushHighScore}</strong>
          <span>Rush Best</span>
        </div>
        <div className="stat-chip">
          <strong>${save.totalMoneyEarned}</strong>
          <span>Earned</span>
        </div>
        <div className="stat-chip">
          <strong>{save.totalCustomersServed}</strong>
          <span>Served</span>
        </div>
      </div>
    </div>
  );
};
