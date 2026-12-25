import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Flame, Hand, ListChecks, PackageOpen, Power } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { detectTouchDevice, mobileInput } from '../engine/touchInput';
import { INTERACTABLES } from '../scene/kitchenLayout';
import { getIngredient } from '../data/ingredients';

export const MobileControls: React.FC = () => {
  const modePref = useGameStore((s) => s.save.settings.mobileControls);
  const activeStorage = useGameStore((s) => s.activeStorage);
  const prompt = useGameStore((s) => s.prompt);
  const held = useGameStore((s) => s.held);
  const stations = useGameStore((s) => s.stations);
  const showRecipeDrawer = useGameStore((s) => s.showRecipeDrawer);
  const interactStation = useGameStore((s) => s.interactStation);
  const interactCustomer = useGameStore((s) => s.interactCustomer);
  const toggleStationPower = useGameStore((s) => s.toggleStationPower);
  const cycleStationHeat = useGameStore((s) => s.cycleStationHeat);
  const toggleRecipeDrawer = useGameStore((s) => s.toggleRecipeDrawer);

  const [isTouch, setIsTouch] = useState(detectTouchDevice);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const joyTouchIdRef = useRef<number | null>(null);
  const lookTouchRef = useRef<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => {
    const onResize = () => setIsTouch(detectTouchDevice());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const enabled = modePref === 'on' || (modePref === 'auto' && isTouch);

  // Clean up joystick state if hidden
  useEffect(() => {
    if (!enabled || activeStorage) {
      mobileInput.moveX = 0;
      mobileInput.moveZ = 0;
      mobileInput.sprinting = false;
      setKnobPos({ x: 0, y: 0 });
    }
  }, [enabled, activeStorage]);

  if (!enabled || activeStorage) return null;

  const updateJoystick = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobPos({ x: dx, y: dy });
    mobileInput.moveX = dx / maxR;
    mobileInput.moveZ = -dy / maxR;
    mobileInput.sprinting = dist >= maxR * 0.88;
  };

  const onJoyStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    const t = e.changedTouches[0];
    if (!t) return;
    joyTouchIdRef.current = t.identifier;
    updateJoystick(t.clientX, t.clientY);
  };

  const onJoyMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchIdRef.current) {
        updateJoystick(t.clientX, t.clientY);
      }
    }
  };

  const onJoyEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchIdRef.current) {
        joyTouchIdRef.current = null;
        mobileInput.moveX = 0;
        mobileInput.moveZ = 0;
        mobileInput.sprinting = false;
        setKnobPos({ x: 0, y: 0 });
      }
    }
  };

  const onLookStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchRef.current = { id: t.identifier, x: t.clientX, y: t.clientY };
  };

  const onLookMove = (e: React.TouchEvent) => {
    if (!lookTouchRef.current) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchRef.current.id) {
        mobileInput.lookDeltaX += t.clientX - lookTouchRef.current.x;
        mobileInput.lookDeltaY += t.clientY - lookTouchRef.current.y;
        lookTouchRef.current.x = t.clientX;
        lookTouchRef.current.y = t.clientY;
      }
    }
  };

  const onLookEnd = () => {
    lookTouchRef.current = null;
  };

  const handlePrimaryAction = () => {
    const tid = mobileInput.currentTargetId ?? prompt?.stationId;
    if (!tid) return;
    const tObj = INTERACTABLES.find((x) => x.id === tid);
    if (tObj?.kind === 'customer' && tObj.slotIndex !== undefined) {
      interactCustomer(tObj.slotIndex);
    } else {
      interactStation(tid);
    }
  };

  const tid = prompt?.stationId;
  const targetStation = tid ? stations[tid] : undefined;
  const isHeatStation =
    targetStation?.type === 'pan' ||
    targetStation?.type === 'pot' ||
    targetStation?.type === 'oven';

  const actionVerb = prompt
    ? prompt.action.includes('Chop')
      ? 'CHOP'
      : prompt.action.includes('Wash')
        ? 'WASH'
        : prompt.action.includes('Mix')
          ? 'MIX'
          : prompt.action.includes('Blend')
            ? 'BLEND'
            : prompt.action.includes('Serve') || prompt.action.includes('Finish')
              ? 'SERVE'
              : prompt.action.includes('Cook')
                ? 'COOK'
                : prompt.action.includes('Open')
                  ? 'OPEN'
                  : prompt.action.includes('Pick up')
                    ? 'TAKE'
                    : prompt.action.includes('Add')
                      ? 'ADD'
                      : 'USE'
    : 'USE';

  return (
    <div className="mobile-controls-layer">
      {/* Right-side touch-to-look drag pad (simultaneous with left-thumb joystick) */}
      <div
        className="mobile-look-pad"
        onTouchStart={onLookStart}
        onTouchMove={onLookMove}
        onTouchEnd={onLookEnd}
        onTouchCancel={onLookEnd}
        data-testid="mobile-look-pad"
      />

      {/* Bottom-left virtual analog joystick */}
      <div
        ref={joyBaseRef}
        className="mobile-joystick"
        onTouchStart={onJoyStart}
        onTouchMove={onJoyMove}
        onTouchEnd={onJoyEnd}
        onTouchCancel={onJoyEnd}
        data-testid="mobile-joystick"
      >
        <div
          className="mobile-joystick-knob"
          style={{
            transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
          }}
        />
      </div>

      {/* Bottom-center compact inventory & held item access */}
      <div className="mobile-inventory-bar">
        <button
          className={`mobile-inventory-btn ${held ? 'has-item' : ''} ${showRecipeDrawer ? 'drawer-open' : ''}`}
          onClick={toggleRecipeDrawer}
          aria-label="Toggle Ingredients & Inventory"
          data-testid="mobile-inventory-btn"
        >
          {held ? (
            <>
              <span className="inv-emoji">
                {held.kind === 'ingredient' && held.item ? getIngredient(held.item.id).emoji : '🍽️'}
              </span>
              <span className="inv-label">
                {held.kind === 'ingredient' && held.item
                  ? `${held.item.name} (${held.item.state})`
                  : held.label}
              </span>
            </>
          ) : (
            <>
              <PackageOpen size={16} />
              <span className="inv-label">Empty Hands</span>
            </>
          )}
          <span className="inv-drawer-chip">
            <ListChecks size={14} />
          </span>
        </button>
      </div>

      {/* Bottom-right thumb action buttons */}
      <div className="mobile-actions">
        <div className="mobile-mini-row">
          {isHeatStation && tid && (
            <>
              <button
                className={`mobile-mini-btn ${targetStation?.isOn ? 'hot' : ''}`}
                onClick={() => toggleStationPower(tid)}
                aria-label="Power"
                data-testid="mobile-power-btn"
              >
                <Power size={18} />
              </button>
              <button
                className="mobile-mini-btn amber"
                onClick={() => cycleStationHeat(tid)}
                aria-label="Heat"
                data-testid="mobile-heat-btn"
              >
                <Flame size={18} />
              </button>
            </>
          )}
          <button
            className="mobile-mini-btn"
            onTouchStart={(e) => {
              e.stopPropagation();
              mobileInput.jumpRequested = true;
            }}
            onClick={() => {
              mobileInput.jumpRequested = true;
            }}
            aria-label="Jump"
            data-testid="mobile-jump-btn"
          >
            <ArrowUp size={18} />
          </button>
        </div>

        <button
          className={`mobile-interact-btn ${prompt ? 'active' : ''}`}
          onClick={handlePrimaryAction}
          data-testid="mobile-interact-btn"
        >
          <Hand size={22} />
          <span>{actionVerb}</span>
        </button>
      </div>
    </div>
  );
};
