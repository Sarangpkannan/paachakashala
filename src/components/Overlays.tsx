import React from 'react';
import {
  BookOpen,
  HelpCircle,
  Home,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Settings,
  Star,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { formatTime } from '../engine/recipeEngine';
import { DishShowcase3D } from './DishShowcase3D';
import { toggleImmersiveFullscreen, useViewportState } from '../engine/fullscreen';

export const PauseOverlay: React.FC = () => {
  const mode = useGameStore((s) => s.mode);
  const resumeGame = useGameStore((s) => s.resumeGame);
  const startFreeCooking = useGameStore((s) => s.startFreeCooking);
  const startRestaurantRush = useGameStore((s) => s.startRestaurantRush);
  const openSettings = useGameStore((s) => s.openSettings);
  const returnToMenu = useGameStore((s) => s.returnToMenu);
  const endRushShift = useGameStore((s) => s.endRushShift);
  const viewport = useViewportState();

  return (
    <div className="modal-backdrop">
      <div className="modal-card compact">
        <div className="modal-header">
          <h2>Paused</h2>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="btn btn-coral btn-lg" onClick={resumeGame}>
            <Play size={18} fill="currentColor" /> RESUME
          </button>
          <button
            className="btn btn-mint"
            onClick={() => (mode === 'free_cooking' ? startFreeCooking() : startRestaurantRush())}
          >
            <RotateCcw size={18} /> RESTART
          </button>
          {mode === 'restaurant_rush' && (
            <button className="btn btn-amber" onClick={() => endRushShift('ended')}>
              END SHIFT &amp; VIEW REPORT
            </button>
          )}
          <button
            className="btn btn-cream"
            onClick={() => void toggleImmersiveFullscreen()}
            data-testid="btn-fullscreen-pause"
          >
            {viewport.isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            {viewport.isFullscreen ? 'EXIT FULLSCREEN' : 'ENTER FULLSCREEN'}
          </button>
          <button className="btn btn-cream" onClick={openSettings}>
            <Settings size={18} /> SETTINGS
          </button>
          <button className="btn btn-dark" onClick={returnToMenu}>
            <Home size={18} /> MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
};

export const RecipeResultOverlay: React.FC = () => {
  const res = useGameStore((s) => s.lastResult);
  const lastPlatedItems = useGameStore((s) => s.lastPlatedItems);
  const lastPlatedVessel = useGameStore((s) => s.lastPlatedVessel);
  const startFreeCooking = useGameStore((s) => s.startFreeCooking);
  const openCookbook = useGameStore((s) => s.openCookbook);
  const returnToMenu = useGameStore((s) => s.returnToMenu);

  if (!res) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal-card compact">
        <div className="modal-header">
          <h2>
            <Trophy size={24} color="#d98c00" /> Dish Complete!
          </h2>
        </div>
        <div className="modal-body">
          {lastPlatedItems.length > 0 && (
            <DishShowcase3D
              items={lastPlatedItems}
              vessel={lastPlatedVessel}
              isHot={lastPlatedVessel !== 'tall_glass'}
            />
          )}
          <div className="score-hero">
            <div style={{ fontFamily: 'Fredoka, sans-serif', fontSize: 18, color: '#5c4538' }}>
              {res.recipeName} — {res.qualityLabel}
            </div>
            <div className="score-number">{res.totalScore}</div>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#5c4538' }}>out of 1000</div>
            <div className="stars-row">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  size={30}
                  fill={i < res.stars ? '#f59e0b' : 'none'}
                  color={i < res.stars ? '#d97706' : '#cbd5e1'}
                />
              ))}
            </div>
            {res.isNewBest && (
              <div style={{ color: '#15803d', fontWeight: 800, fontSize: 13 }}>
                ★ NEW PERSONAL BEST!
              </div>
            )}
          </div>

          <div className="breakdown-grid">
            <div className="metric-box">
              <span>Ingredients (20%)</span>
              <strong>{res.ingredientAccuracy}/200</strong>
            </div>
            <div className="metric-box">
              <span>Preparation (20%)</span>
              <strong>{res.preparationAccuracy}/200</strong>
            </div>
            <div className="metric-box">
              <span>Cooking Quality (30%)</span>
              <strong>{res.cookingQuality}/300</strong>
            </div>
            <div className="metric-box">
              <span>Completion (20%)</span>
              <strong>{res.completionScore}/200</strong>
            </div>
            <div className="metric-box">
              <span>Time Bonus (10%)</span>
              <strong>{res.timeBonus}/100</strong>
            </div>
            <div className="metric-box">
              <span>Total Time</span>
              <strong>{formatTime(res.elapsedSeconds)}</strong>
            </div>
          </div>

          <div style={{ background: '#fff', border: '2px solid rgba(44,30,22,0.1)', borderRadius: 14, padding: '10px 14px', marginBottom: 14 }}>
            <div style={{ fontFamily: 'Fredoka, sans-serif', fontSize: 13, marginBottom: 4, color: '#d94326' }}>
              Chef&apos;s Notes
            </div>
            {res.notes.map((n, i) => (
              <div key={i} style={{ fontSize: 12.5, fontWeight: 700, color: '#5c4538' }}>
                • {n}
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="btn btn-coral" onClick={() => startFreeCooking(res.recipeId)}>
              <RotateCcw size={16} /> Replay Dish
            </button>
            <button className="btn btn-amber" onClick={() => openCookbook()}>
              <BookOpen size={16} /> Other Recipe
            </button>
            <button className="btn btn-dark" style={{ gridColumn: '1 / -1' }} onClick={returnToMenu}>
              <Home size={16} /> Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const RushResultOverlay: React.FC = () => {
  const sum = useGameStore((s) => s.lastRushSummary);
  const startRestaurantRush = useGameStore((s) => s.startRestaurantRush);
  const returnToMenu = useGameStore((s) => s.returnToMenu);

  if (!sum) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal-card compact">
        <div className="modal-header">
          <h2>
            <Trophy size={24} color="#20b295" />
            {sum.reason === 'overwhelmed' ? 'Kitchen Overwhelmed!' : 'Shift Complete!'}
          </h2>
        </div>
        <div className="modal-body">
          <div className="score-hero">
            <div style={{ fontFamily: 'Fredoka, sans-serif', fontSize: 17, color: '#5c4538' }}>
              Restaurant Rush Score
            </div>
            <div className="score-number">{sum.score}</div>
            <div style={{ fontSize: 12.5, fontWeight: 800, color: sum.isNewHighScore ? '#15803d' : '#5c4538' }}>
              {sum.isNewHighScore ? '★ NEW HIGH SCORE!' : `High Score: ${sum.highScore}`}
            </div>
          </div>

          <div className="breakdown-grid">
            <div className="metric-box">
              <span>Money Earned</span>
              <strong style={{ color: '#15803d' }}>${sum.moneyEarned}</strong>
            </div>
            <div className="metric-box">
              <span>Customers Served</span>
              <strong>{sum.customersServed}</strong>
            </div>
            <div className="metric-box">
              <span>Customers Lost</span>
              <strong style={{ color: '#dc2626' }}>{sum.customersLost}</strong>
            </div>
            <div className="metric-box">
              <span>Avg Satisfaction</span>
              <strong>{sum.avgSatisfaction}%</strong>
            </div>
            <div className="metric-box">
              <span>Best Combo</span>
              <strong>{sum.maxCombo}x</strong>
            </div>
            <div className="metric-box">
              <span>Shift Duration</span>
              <strong>{formatTime(sum.durationSeconds)}</strong>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="btn btn-mint" onClick={startRestaurantRush}>
              <RotateCcw size={16} /> Play Again
            </button>
            <button className="btn btn-dark" onClick={returnToMenu}>
              <Home size={16} /> Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SettingsOverlay: React.FC = () => {
  const settings = useGameStore((s) => s.save.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const resetAllProgress = useGameStore((s) => s.resetAllProgress);
  const previousScreen = useGameStore((s) => s.previousScreen);
  const setScreen = useGameStore((s) => s.setScreen);
  const viewport = useViewportState();

  const goBack = () => {
    setScreen(previousScreen === 'settings' ? 'menu' : previousScreen);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card compact">
        <div className="modal-header">
          <h2>
            <Settings size={24} color="#d94326" /> Settings
          </h2>
          <button className="btn btn-cream btn-sm" onClick={goBack}>
            <X size={16} /> Back
          </button>
        </div>
        <div className="modal-body">
          <div className="setting-row">
            <span>Fullscreen Mode</span>
            <button
              className={`btn btn-sm ${viewport.isFullscreen ? 'btn-dark' : 'btn-coral'}`}
              onClick={() => void toggleImmersiveFullscreen()}
              data-testid="btn-fullscreen-settings"
            >
              {viewport.isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              {viewport.isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            </button>
          </div>

          <div className="setting-row">
            <span>Sound</span>
            <button
              className={`btn btn-sm ${settings.muted ? 'btn-dark' : 'btn-mint'}`}
              onClick={() => updateSettings({ muted: !settings.muted })}
            >
              {settings.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              {settings.muted ? 'Muted' : 'Enabled'}
            </button>
          </div>

          <div className="setting-row">
            <span>Master Volume ({Math.round(settings.masterVolume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => updateSettings({ masterVolume: parseFloat(e.target.value) })}
            />
          </div>

          <div className="setting-row">
            <span>SFX Volume ({Math.round(settings.sfxVolume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => updateSettings({ sfxVolume: parseFloat(e.target.value) })}
            />
          </div>

          <div className="setting-row">
            <span>Mouse Sensitivity ({settings.mouseSensitivity.toFixed(1)}x)</span>
            <input
              type="range"
              min={0.4}
              max={2}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => updateSettings({ mouseSensitivity: parseFloat(e.target.value) })}
            />
          </div>

          <div className="setting-row">
            <span>Move Speed ({settings.moveSensitivity.toFixed(1)}x)</span>
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.1}
              value={settings.moveSensitivity}
              onChange={(e) => updateSettings({ moveSensitivity: parseFloat(e.target.value) })}
            />
          </div>

          <div className="setting-row">
            <span>Guided Cooking Arrows</span>
            <button
              className={`btn btn-sm ${settings.guidanceEnabled ? 'btn-amber' : 'btn-cream'}`}
              onClick={() => updateSettings({ guidanceEnabled: !settings.guidanceEnabled })}
            >
              {settings.guidanceEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="setting-row">
            <span>Mobile Touch Controls</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['auto', 'on', 'off'] as const).map((m) => (
                <button
                  key={m}
                  className={`cat-pill ${settings.mobileControls === m ? 'active' : ''}`}
                  onClick={() => updateSettings({ mobileControls: m })}
                >
                  {m.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row">
            <span>Graphics Quality</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['low', 'medium', 'high'] as const).map((q) => (
                <button
                  key={q}
                  className={`cat-pill ${settings.graphicsQuality === q ? 'active' : ''}`}
                  onClick={() => updateSettings({ graphicsQuality: q })}
                >
                  {q.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row" style={{ borderBottom: 'none', paddingTop: 18 }}>
            <span style={{ color: '#dc2626' }}>Reset Saved Progress</span>
            <button className="btn btn-coral btn-sm" onClick={resetAllProgress}>
              <Trash2 size={14} /> Reset All Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const HowToPlayOverlay: React.FC = () => {
  const returnToMenu = useGameStore((s) => s.returnToMenu);
  return (
    <div className="modal-backdrop">
      <div className="modal-card medium">
        <div className="modal-header">
          <h2>
            <HelpCircle size={24} color="#20b295" /> How to Play CHEF&apos;S CHAOS
          </h2>
          <button className="btn btn-cream btn-sm" onClick={returnToMenu}>
            <X size={16} /> Back
          </button>
        </div>
        <div className="modal-body" style={{ display: 'grid', gap: 12, fontSize: 14, fontWeight: 700, color: '#5c4538', lineHeight: 1.5 }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 14, border: '2px solid rgba(44,30,22,0.1)' }}>
            <strong style={{ color: '#d94326', fontFamily: 'Fredoka, sans-serif', fontSize: 16 }}>
              Controls
            </strong>
            <div>• <strong>WASD / Arrows</strong>: Walk around the 3D kitchen</div>
            <div>• <strong>Mouse (Click to lock or Drag)</strong>: Look around</div>
            <div>• <strong>E / Left Click</strong>: Pick up, place, wash, chop, mix, blend, serve</div>
            <div>• <strong>Q</strong>: Turn stove burner or oven ON / OFF</div>
            <div>• <strong>F</strong>: Cycle cooking heat (LOW / MED / HIGH)</div>
            <div>• <strong>Tab</strong>: Toggle the recipe checklist</div>
            <div>• <strong>Esc</strong>: Pause / close storage</div>
            <div>• <strong>Mobile / Touch</strong>: Left joystick to move, drag right side to look, big thumb button to interact (with dynamic CHOP/WASH/COOK/SERVE labels!)</div>
          </div>

          <div style={{ background: '#fff', borderRadius: 16, padding: 14, border: '2px solid rgba(44,30,22,0.1)' }}>
            <strong style={{ color: '#15803d', fontFamily: 'Fredoka, sans-serif', fontSize: 16 }}>
              Kitchen Workflow
            </strong>
            <div>1. Grab ingredients from the <strong>Fridge</strong>, <strong>Veggie Basket</strong>, or <strong>Pantry</strong> (left wall).</div>
            <div>2. <strong>Wash</strong> fresh items at the Sink and <strong>Chop</strong> veggies on the Board.</div>
            <div>3. Cook on the <strong>Frying Pans</strong>, <strong>Boiling Pots</strong>, or <strong>Baking Oven</strong>. Watch the bar turn green for <em>COOKED</em> — pull it off before it burns!</div>
            <div>4. Use the <strong>Mixing Bowl</strong> or <strong>Blender</strong> on the right wall when required.</div>
            <div>5. Assemble every ingredient on <strong>Plate 1 / Plate 2</strong> on the Center Island.</div>
            <div>6. In <strong>Free Cooking</strong>, ring the golden <strong>Serve Bell</strong>. In <strong>Restaurant Rush</strong>, pick up the plated dish and deliver it to the waiting customer!</div>
          </div>
        </div>
      </div>
    </div>
  );
};
