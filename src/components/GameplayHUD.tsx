import React, { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  DollarSign,
  Eye,
  EyeOff,
  Flame,
  HelpCircle,
  ListChecks,
  Maximize2,
  Minimize2,
  Pause,
  RotateCw,
  Users,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { getRecipe } from '../data/recipes';
import { getIngredient } from '../data/ingredients';
import { formatTime, getRecipeChecklistStatus, HEAT_COLOR } from '../engine/recipeEngine';
import { enterImmersiveFullscreen, toggleImmersiveFullscreen, useViewportState } from '../engine/fullscreen';
import { MobileControls } from './MobileControls';

export const GameplayHUD: React.FC = () => {
  const mode = useGameStore((s) => s.mode);
  const selectedRecipeId = useGameStore((s) => s.selectedRecipeId);
  const elapsedSeconds = useGameStore((s) => s.elapsedSeconds);
  const pointerLocked = useGameStore((s) => s.pointerLocked);
  const activeStorage = useGameStore((s) => s.activeStorage);
  const prompt = useGameStore((s) => s.prompt);
  const held = useGameStore((s) => s.held);
  const stations = useGameStore((s) => s.stations);
  const showRecipeDrawer = useGameStore((s) => s.showRecipeDrawer);
  const toggleRecipeDrawer = useGameStore((s) => s.toggleRecipeDrawer);
  const togglePause = useGameStore((s) => s.togglePause);
  const serveFreeCookingDish = useGameStore((s) => s.serveFreeCookingDish);
  const endRushShift = useGameStore((s) => s.endRushShift);
  const toasts = useGameStore((s) => s.toasts);

  const guidance = useGameStore((s) => s.guidance);
  const guidanceEnabled = useGameStore((s) => s.save.settings.guidanceEnabled);
  const toggleGuidance = useGameStore((s) => s.toggleGuidance);
  const replayGuidanceHint = useGameStore((s) => s.replayGuidanceHint);
  const offscreen = useGameStore((s) => s.offscreenIndicator);
  const stepSuccessTick = useGameStore((s) => s.stepSuccessTick);
  const mobilePref = useGameStore((s) => s.save.settings.mobileControls);

  const customers = useGameStore((s) => s.customers);
  const rushScore = useGameStore((s) => s.rushScore);
  const rushMoney = useGameStore((s) => s.rushMoney);
  const rushServed = useGameStore((s) => s.rushServed);
  const rushLost = useGameStore((s) => s.rushLost);
  const rushMaxLost = useGameStore((s) => s.rushMaxLost);
  const rushCombo = useGameStore((s) => s.rushCombo);
  const rushTimeSeconds = useGameStore((s) => s.rushTimeSeconds);

  const viewport = useViewportState();
  const [instructionsExpanded, setInstructionsExpanded] = useState(false);
  const [rotateDismissed, setRotateDismissed] = useState(false);

  const touchControlsActive =
    mobilePref === 'on' || (mobilePref === 'auto' && viewport.isTouch);

  const activeRecipe =
    mode === 'free_cooking'
      ? getRecipe(selectedRecipeId)
      : getRecipe(customers.find((c) => c.state === 'waiting' || c.state === 'entering')?.recipeId);

  const stationItems = Object.values(stations)
    .map((st) => st.item)
    .filter((x): x is NonNullable<typeof x> => !!x);
  const platedItems = [...stations.plate_1.items, ...stations.plate_2.items, ...(held?.items ?? [])];
  const checklist = activeRecipe
    ? getRecipeChecklistStatus(activeRecipe, held?.item, stationItems, platedItems)
    : [];
  const platedCount = checklist.filter((c) => c.status === 'plated').length;

  const canServeFree =
    mode === 'free_cooking' &&
    (stations.plate_1.items.length > 0 ||
      stations.plate_2.items.length > 0 ||
      held?.kind === 'plated_dish');

  const activeCustomers = customers.filter(
    (c) => c.state === 'entering' || c.state === 'waiting'
  );

  const indColor =
    offscreen?.tone === 'ready'
      ? '#22c55e'
      : offscreen?.tone === 'warning'
        ? '#ef4444'
        : offscreen?.tone === 'cook'
          ? '#ff7b29'
          : '#ffd04d';

  const showRotateHint =
    viewport.isTouch &&
    viewport.deviceClass === 'mobile' &&
    viewport.orientation === 'portrait' &&
    !rotateDismissed &&
    !activeStorage;

  return (
    <div className="hud-root">
      {/* Center Crosshair */}
      {!activeStorage && <div className={`crosshair ${prompt ? 'active' : ''}`} />}

      {/* First-person Off-Screen Directional Pointer */}
      {guidanceEnabled && offscreen && !offscreen.onScreen && !activeStorage && (
        <div
          className="offscreen-pointer"
          style={{
            left: `${offscreen.x * 100}%`,
            top: `${offscreen.y * 100}%`,
            borderColor: indColor,
          }}
        >
          <span
            className="pointer-arrow"
            style={{
              transform: `rotate(${offscreen.angleDeg}deg)`,
              color: indColor,
            }}
          >
            ➤
          </span>
          <span className="pointer-text">
            {offscreen.label} • {offscreen.distance.toFixed(1)}m
          </span>
        </div>
      )}

      {/* Click-to-lock subtle banner when unlocked on desktop only */}
      {!pointerLocked && !activeStorage && !touchControlsActive && (
        <div className="lock-banner">Click kitchen to aim (or drag to look)</div>
      )}

      {/* Compact Top HUD Bar */}
      <div className="hud-top-bar">
        {mode === 'free_cooking' ? (
          <div className="hud-pill hud-primary-pill interactive">
            <span className="hud-recipe-title">{activeRecipe?.name}</span>
            <span className="hud-timer">
              <Clock size={14} /> <span className="val">{formatTime(elapsedSeconds)}</span>
            </span>
          </div>
        ) : (
          <div className="hud-pill hud-primary-pill interactive">
            <span className="hud-stat">
              <Flame size={14} color="#ff595e" /> <span className="val">{rushScore}</span>
            </span>
            <span className="hud-stat" style={{ color: '#15803d' }}>
              <DollarSign size={14} /> <span className="val">{rushMoney}</span>
            </span>
            <span className="hud-stat">
              <Users size={14} color="#2563eb" /> <span className="val">{rushServed}</span>
            </span>
            <span className="hud-stat" style={{ fontSize: 12, color: rushLost >= 3 ? '#dc2626' : '#5c4538' }}>
              {rushLost}/{rushMaxLost}
            </span>
            <span className="hud-timer">
              <Clock size={13} /> {formatTime(rushTimeSeconds)}
            </span>
            {rushCombo > 1 && <span className="combo-badge">{rushCombo}x</span>}
          </div>
        )}

        <div className="hud-top-right interactive">
          {activeRecipe && (
            <button
              className={`hud-icon-btn ${showRecipeDrawer ? 'is-active' : ''}`}
              onClick={toggleRecipeDrawer}
              title="Toggle Ingredients [Tab]"
              aria-label="Toggle Ingredients"
              data-testid="btn-toggle-ingredients"
            >
              <ListChecks size={16} />
              <span className="hud-btn-label">{platedCount}/{checklist.length}</span>
            </button>
          )}

          <button
            className={`hud-icon-btn ${guidanceEnabled ? 'is-amber' : ''}`}
            onClick={toggleGuidance}
            title="Toggle Guidance"
            aria-label="Toggle Guidance"
            data-testid="btn-toggle-guidance"
          >
            {guidanceEnabled ? <Eye size={16} /> : <EyeOff size={16} />}
            <span className="hide-mobile hud-btn-label">{guidanceEnabled ? 'Guide' : 'Off'}</span>
          </button>

          {guidance && (
            <button
              className={`hud-icon-btn ${instructionsExpanded ? 'is-active' : ''}`}
              onClick={() => {
                setInstructionsExpanded((v) => !v);
                replayGuidanceHint();
              }}
              title="Step Instructions"
              aria-label="Step Instructions"
              data-testid="btn-replay-hint"
            >
              <HelpCircle size={16} />
            </button>
          )}

          {mode === 'free_cooking' && canServeFree && (
            <button
              className="btn btn-mint btn-sm hud-serve-btn"
              onClick={() => serveFreeCookingDish()}
              data-testid="btn-serve-free"
            >
              <Bell size={15} /> <span className="hide-mobile">SERVE</span>
            </button>
          )}
          {mode === 'restaurant_rush' && (
            <button
              className="btn btn-coral btn-sm hud-serve-btn"
              onClick={() => endRushShift('ended')}
              data-testid="btn-end-shift"
            >
              END
            </button>
          )}

          <button
            className={`hud-icon-btn ${viewport.isFullscreen ? 'is-active' : ''}`}
            onClick={() => void toggleImmersiveFullscreen()}
            title={viewport.isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            aria-label={viewport.isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            data-testid="btn-fullscreen-hud"
          >
            {viewport.isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>

          <button
            className="hud-icon-btn is-dark"
            onClick={togglePause}
            title="Pause [Esc]"
            aria-label="Pause"
            data-testid="btn-pause"
          >
            <Pause size={16} />
          </button>
        </div>
      </div>

      {/* Compact Top-Edge Step Instructions (Never covers center kitchen) */}
      {guidanceEnabled && guidance && !activeStorage && (
        <div
          key={`${stepSuccessTick}`}
          className={`guidance-card ${guidance.tone} ${instructionsExpanded ? 'expanded' : 'compact'} interactive`}
          onClick={() => setInstructionsExpanded((v) => !v)}
          data-testid="guidance-card"
        >
          <div className="guidance-row">
            <span className="guidance-step-pill">
              <Compass size={12} /> STEP {guidance.stepIndex}/{guidance.totalSteps}
            </span>
            <span className="guidance-text">{guidance.instruction}</span>
            <span className="guidance-target-tag">
              {guidance.targetLabel}
              {instructionsExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </span>
          </div>
          {instructionsExpanded && activeRecipe && (
            <div className="guidance-extra">
              <div className="guidance-tip">Tip: {activeRecipe.cookingNote}</div>
              <div className="guidance-progress-bar">
                <div
                  className="guidance-progress-fill"
                  style={{ width: `${Math.min(100, (guidance.stepIndex / guidance.totalSteps) * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Non-intrusive Portrait Rotate Suggestion */}
      {showRotateHint && (
        <div className="rotate-banner interactive" data-testid="rotate-banner">
          <RotateCw size={14} />
          <span>Rotate to landscape for best view</span>
          <button
            className="rotate-banner-btn"
            onClick={() => void enterImmersiveFullscreen()}
          >
            Fullscreen
          </button>
          <button
            className="rotate-banner-close"
            onClick={() => setRotateDismissed(true)}
            aria-label="Dismiss"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Collapsible, Scrollable Ingredients Panel */}
      {showRecipeDrawer && activeRecipe && !activeStorage && (
        <div className="hud-checklist interactive" data-testid="ingredients-panel">
          <div className="hud-checklist-header">
            <span>{mode === 'restaurant_rush' ? `Order: ${activeRecipe.name}` : 'Ingredients'}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="hud-checklist-diff">{activeRecipe.difficulty}</span>
              <button
                className="hud-checklist-close"
                onClick={toggleRecipeDrawer}
                aria-label="Close Ingredients"
                data-testid="btn-close-ingredients"
              >
                <X size={14} />
              </button>
            </div>
          </div>
          <div className="hud-checklist-scroll">
            {checklist.map(({ req, status, hint }) => {
              const def = getIngredient(req.id);
              return (
                <div key={req.id} className={`check-row ${status}`}>
                  <span>
                    {def.emoji} {req.label ?? def.name}
                  </span>
                  <span className="check-hint">
                    {status === 'plated' && <CheckCircle2 size={12} />}
                    {hint}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="hud-checklist-tip">Tip: {activeRecipe.cookingNote}</div>
        </div>
      )}

      {/* Right Active Customer Order Tickets (Restaurant Rush) */}
      {mode === 'restaurant_rush' && (
        <div className="rush-tickets">
          {activeCustomers.length === 0 && (
            <div className="ticket-card" style={{ textAlign: 'center', fontWeight: 800, fontSize: 12 }}>
              Next customer arriving...
            </div>
          )}
          {activeCustomers.map((c) => {
            const rec = getRecipe(c.recipeId);
            const pct = Math.max(0, Math.min(100, (c.patience / c.maxPatience) * 100));
            const color = pct > 55 ? '#22c55e' : pct > 28 ? '#f59e0b' : '#ef4444';
            return (
              <div key={c.id} className={`ticket-card ${c.mood}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: 'Fredoka, sans-serif', fontSize: 13 }}>
                    {rec?.name}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#15803d' }}>
                    ${rec?.price}
                  </span>
                </div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#5c4538', marginTop: 1 }}>
                  {c.name} • {Math.ceil(c.patience)}s
                </div>
                <div className="patience-bar">
                  <div className="patience-fill" style={{ width: `${pct}%`, background: color }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Toast Stack */}
      <div className="toast-stack">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            {t.text}
          </div>
        ))}
      </div>

      {/* Contextual Interaction Prompt (Positioned near bottom edge, never blocking center kitchen) */}
      {prompt && !activeStorage && (
        <div className="interact-prompt" data-testid="interact-prompt">
          <div className="title">{prompt.title}</div>
          <div className="action">{prompt.action}</div>
          {prompt.detail && <div className="sub">{prompt.detail}</div>}
          {prompt.secondary && <div className="sub hide-mobile">{prompt.secondary}</div>}
          {prompt.progress !== undefined && (
            <div className="progress-strip">
              <div
                className="progress-fill"
                style={{
                  width: `${Math.min(100, prompt.progress * 100)}%`,
                  background:
                    prompt.state === 'burnt'
                      ? '#ef4444'
                      : prompt.state === 'cooked'
                        ? '#22c55e'
                        : prompt.heat
                          ? HEAT_COLOR[prompt.heat]
                          : '#3fa2f6',
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Desktop Held Item Badge (Mobile uses bottom-center inventory pill in MobileControls) */}
      {held && !touchControlsActive && (
        <div className="held-badge">
          {held.kind === 'ingredient' && held.item
            ? `${getIngredient(held.item.id).emoji} ${held.item.name} (${held.item.state})`
            : `🍽️ ${held.label}`}
        </div>
      )}

      {/* Desktop Control Hints */}
      <div className="hud-hints hide-mobile">
        WASD Move • Click/Drag Look • E Interact • Q Power • F Heat • Tab Steps • Esc Pause
      </div>

      {/* Full Mobile Touch Controls */}
      <MobileControls />
    </div>
  );
};
