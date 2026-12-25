import React from 'react';
import {
  Bell,
  CheckCircle2,
  Clock,
  Compass,
  DollarSign,
  Eye,
  EyeOff,
  Flame,
  HelpCircle,
  Pause,
  Users,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { getRecipe } from '../data/recipes';
import { getIngredient } from '../data/ingredients';
import { formatTime, getRecipeChecklistStatus, HEAT_COLOR } from '../engine/recipeEngine';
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

  const customers = useGameStore((s) => s.customers);
  const rushScore = useGameStore((s) => s.rushScore);
  const rushMoney = useGameStore((s) => s.rushMoney);
  const rushServed = useGameStore((s) => s.rushServed);
  const rushLost = useGameStore((s) => s.rushLost);
  const rushMaxLost = useGameStore((s) => s.rushMaxLost);
  const rushCombo = useGameStore((s) => s.rushCombo);
  const rushTimeSeconds = useGameStore((s) => s.rushTimeSeconds);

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

      {/* Click-to-lock subtle banner when unlocked on desktop */}
      {!pointerLocked && !activeStorage && (
        <div className="lock-banner">Click kitchen to aim (or drag to look)</div>
      )}

      {/* Top HUD Bar */}
      <div className="hud-top-bar">
        {mode === 'free_cooking' ? (
          <div className="hud-pill interactive">
            <span className="hud-recipe-title">{activeRecipe?.name}</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Clock size={15} /> <span className="val">{formatTime(elapsedSeconds)}</span>
            </span>
            <button className="btn btn-cream btn-sm hide-mobile" onClick={toggleRecipeDrawer}>
              {showRecipeDrawer ? 'Hide Steps' : 'Steps'} [Tab]
            </button>
          </div>
        ) : (
          <div className="hud-pill interactive" style={{ flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Flame size={15} color="#ff595e" /> <span className="val">{rushScore}</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: '#15803d' }}>
              <DollarSign size={15} /> <span className="val">{rushMoney}</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Users size={15} color="#2563eb" /> <span className="val">{rushServed}</span>
            </span>
            <span style={{ fontSize: 12, fontWeight: 800, color: rushLost >= 3 ? '#dc2626' : '#5c4538' }}>
              {rushLost}/{rushMaxLost}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 13 }}>
              <Clock size={14} /> {formatTime(rushTimeSeconds)}
            </span>
            {rushCombo > 1 && <span className="combo-badge">{rushCombo}x</span>}
          </div>
        )}

        <div className="hud-top-right interactive">
          <button
            className={`btn btn-sm ${guidanceEnabled ? 'btn-amber' : 'btn-cream'}`}
            onClick={toggleGuidance}
            title="Toggle Guiding Arrows"
            data-testid="btn-toggle-guidance"
          >
            {guidanceEnabled ? <Eye size={15} /> : <EyeOff size={15} />}
            <span className="hide-mobile">{guidanceEnabled ? 'Guide ON' : 'Guide OFF'}</span>
          </button>

          {guidance && (
            <button
              className="btn btn-cream btn-sm"
              onClick={replayGuidanceHint}
              title="Show current step & pulse arrow"
              data-testid="btn-replay-hint"
            >
              <HelpCircle size={15} />
            </button>
          )}

          {mode === 'free_cooking' && canServeFree && (
            <button
              className="btn btn-mint btn-sm"
              onClick={() => serveFreeCookingDish()}
              data-testid="btn-serve-free"
            >
              <Bell size={15} /> <span className="hide-mobile">SERVE</span>
            </button>
          )}
          {mode === 'restaurant_rush' && (
            <button
              className="btn btn-coral btn-sm"
              onClick={() => endRushShift('ended')}
              data-testid="btn-end-shift"
            >
              END
            </button>
          )}
          <button className="btn btn-dark btn-sm" onClick={togglePause} data-testid="btn-pause">
            <Pause size={15} />
          </button>
        </div>
      </div>

      {/* Dynamic Step-by-Step Guidance Card */}
      {guidanceEnabled && guidance && !activeStorage && (
        <div
          key={`${stepSuccessTick}`}
          className={`guidance-card ${guidance.tone} interactive`}
          data-testid="guidance-card"
        >
          <div className="guidance-meta">
            <span className="guidance-step-pill">
              <Compass size={13} /> Step {guidance.stepIndex} of {guidance.totalSteps}
            </span>
            <span className="guidance-target-tag">{guidance.targetLabel}</span>
          </div>
          <div className="guidance-text">{guidance.instruction}</div>
          <div className="guidance-progress-bar">
            <div
              className="guidance-progress-fill"
              style={{ width: `${Math.min(100, (guidance.stepIndex / guidance.totalSteps) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Left Recipe Checklist Drawer */}
      {showRecipeDrawer && activeRecipe && (
        <div className="hud-checklist">
          <h4>
            <span>{mode === 'restaurant_rush' ? `Order: ${activeRecipe.name}` : 'Ingredients'}</span>
            <span style={{ fontSize: 11, color: '#5c4538' }}>{activeRecipe.difficulty}</span>
          </h4>
          {checklist.map(({ req, status, hint }) => {
            const def = getIngredient(req.id);
            return (
              <div key={req.id} className={`check-row ${status}`}>
                <span>
                  {def.emoji} {req.label ?? def.name}
                </span>
                <span style={{ fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  {status === 'plated' && <CheckCircle2 size={12} />}
                  {hint}
                </span>
              </div>
            );
          })}
          <div style={{ fontSize: 11, fontWeight: 700, color: '#5c4538', marginTop: 6, lineHeight: 1.35 }}>
            Tip: {activeRecipe.cookingNote}
          </div>
        </div>
      )}

      {/* Right Active Customer Order Tickets (Restaurant Rush) */}
      {mode === 'restaurant_rush' && (
        <div className="rush-tickets">
          {activeCustomers.length === 0 && (
            <div className="ticket-card" style={{ textAlign: 'center', fontWeight: 800, fontSize: 12.5 }}>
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
                  <span style={{ fontFamily: 'Fredoka, sans-serif', fontSize: 14 }}>
                    {rec?.name}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#15803d' }}>
                    ${rec?.price}
                  </span>
                </div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#5c4538', marginTop: 2 }}>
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

      {/* Interaction Prompt */}
      {prompt && !activeStorage && (
        <div className="interact-prompt">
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

      {/* Currently Held Item */}
      {held && (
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
