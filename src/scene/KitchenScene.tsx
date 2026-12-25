import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, Text } from '@react-three/drei';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';
import { INTERACTABLES, ROOM, resolvePlayerCollisions } from './kitchenLayout';
import { IngredientMesh, PlatedDishMesh } from './IngredientMesh';
import {
  AmbientParticles,
  BoilingBubbles,
  BurnerFlame,
  ChopBurst,
  SizzleSparks,
  SteamPlume,
} from './Effects';
import { Customers3D } from './Customers3D';
import { Guidance3D } from './Guidance3D';
import { getRecipe } from '../data/recipes';
import { getIngredient } from '../data/ingredients';
import { HEAT_COLOR } from '../engine/recipeEngine';
import { mobileInput } from '../engine/touchInput';
import { getTextureLibrary } from './textures';

const KitchenLabel: React.FC<{
  pos: [number, number, number];
  text: string;
  color?: string;
  stationId?: string | string[];
}> = ({ pos, text, color = '#2c1e16', stationId }) => {
  const groupRef = useRef<THREE.Group>(null);
  const textRef = useRef<any>(null);
  const worldPos = useMemo(() => new THREE.Vector3(), []);
  const camDir = useMemo(() => new THREE.Vector3(), []);
  const toLabel = useMemo(() => new THREE.Vector3(), []);

  const matchIds = useMemo(
    () => (Array.isArray(stationId) ? stationId : stationId ? [stationId] : []),
    [stationId]
  );

  useFrame(({ camera }) => {
    const grp = groupRef.current;
    if (!grp) return;

    const st = useGameStore.getState();
    const playing = st.screen === 'free_cooking' || st.screen === 'restaurant_rush';
    if (!playing || st.activeStorage) {
      grp.visible = false;
      return;
    }

    grp.getWorldPosition(worldPos);
    const dist = camera.position.distanceTo(worldPos);
    const isGuided = Boolean(st.guidance && matchIds.includes(st.guidance.targetId));
    const isTargeted = Boolean(st.prompt && matchIds.includes(st.prompt.stationId));
    const isRelevant = isGuided || isTargeted;

    const maxDist = isRelevant ? 8.5 : 4.2;
    const minDist = 0.72;
    if (dist > maxDist || dist < minDist) {
      grp.visible = false;
      return;
    }

    // Hide labels behind or far off-axis from the camera to prevent clutter
    camera.getWorldDirection(camDir);
    toLabel.subVectors(worldPos, camera.position).normalize();
    const dot = camDir.dot(toLabel);
    if (dot < (isRelevant ? 0.25 : 0.52)) {
      grp.visible = false;
      return;
    }

    grp.visible = true;
    grp.quaternion.copy(camera.quaternion);

    const scale = isRelevant ? 1.0 : 0.78;
    grp.scale.setScalar(scale);

    if (textRef.current) {
      textRef.current.color = isTargeted ? '#ffd04d' : isGuided ? '#22c55e' : color;
      textRef.current.fillOpacity = isRelevant ? 0.98 : Math.max(0.28, Math.min(0.75, 1 - (dist - 1.6) / 3.0));
    }
  });

  return (
    <group ref={groupRef} position={pos}>
      <Text
        ref={textRef}
        fontSize={0.115}
        color={color}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.012}
        outlineColor="#fffaf0"
      >
        {text}
      </Text>
    </group>
  );
};

/**
 * Keeps Three.js PerspectiveCamera aspect & FOV cleanly tuned across
 * fullscreen transitions, orientation changes, and portrait/landscape viewports.
 */
const CameraViewportSync: React.FC = () => {
  const { camera, size } = useThree();

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (!cam.isPerspectiveCamera || size.height <= 0) return;
    const aspect = size.width / size.height;
    cam.aspect = aspect;
    cam.fov = aspect < 0.85 ? 72 : aspect > 2.05 ? 58 : 62;
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  return null;
};

/**
 * First-person controller, raycast interaction targeter, simulation ticker,
 * animated chef hands, and menu orbiting camera.
 */
const PlayerAndSimulationRig: React.FC = () => {
  const { camera, gl } = useThree();
  const keysRef = useRef<Set<string>>(new Set());
  const posRef = useRef({ x: 0, z: 1.9, y: ROOM.eyeHeight, vy: 0 });
  const yawRef = useRef(0); // facing -Z (toward back cook line)
  const pitchRef = useRef(-0.08);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const targetIdRef = useRef<string | null>(null);
  const handGroupRef = useRef<THREE.Group>(null);
  const lastChopRef = useRef(0);
  const chopSwingRef = useRef(0);

  const screen = useGameStore((s) => s.screen);
  const isPlaying = screen === 'free_cooking' || screen === 'restaurant_rush';

  // Reset player position when entering gameplay
  useEffect(() => {
    if (screen === 'free_cooking' || screen === 'restaurant_rush') {
      posRef.current = { x: 0, z: 1.85, y: ROOM.eyeHeight, vy: 0 };
      yawRef.current = 0;
      pitchRef.current = -0.1;
    }
  }, [screen]);

  // Input listeners
  useEffect(() => {
    const dom = gl.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      keysRef.current.add(k);

      const st = useGameStore.getState();
      if (k === 'escape') {
        if (st.activeStorage) {
          st.setActiveStorage(null);
        } else if (st.screen === 'free_cooking' || st.screen === 'restaurant_rush' || st.screen === 'pause') {
          st.togglePause();
        }
        return;
      }

      if (st.screen !== 'free_cooking' && st.screen !== 'restaurant_rush') return;
      if (st.activeStorage) return;

      if (k === 'tab') {
        e.preventDefault();
        st.toggleRecipeDrawer();
        return;
      }
      if (k === 'e') {
        const tid = targetIdRef.current;
        if (tid) {
          const tObj = INTERACTABLES.find((x) => x.id === tid);
          if (tObj?.kind === 'customer' && tObj.slotIndex !== undefined) {
            st.interactCustomer(tObj.slotIndex);
          } else {
            st.interactStation(tid);
          }
        }
      }
      if (k === 'f') {
        const tid = targetIdRef.current;
        if (tid) st.cycleStationHeat(tid);
      }
      if (k === 'q') {
        const tid = targetIdRef.current;
        if (tid) st.toggleStationPower(tid);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === dom;
      useGameStore.getState().setPointerLocked(locked);
    };

    const onMouseMove = (e: MouseEvent) => {
      const st = useGameStore.getState();
      if (st.screen !== 'free_cooking' && st.screen !== 'restaurant_rush') return;
      if (st.activeStorage) return;

      const sens = 0.0022 * st.save.settings.mouseSensitivity;
      if (document.pointerLockElement === dom) {
        yawRef.current -= e.movementX * sens;
        pitchRef.current = Math.max(-1.05, Math.min(0.85, pitchRef.current - e.movementY * sens));
      } else if (dragRef.current.active) {
        const dx = e.clientX - dragRef.current.x;
        const dy = e.clientY - dragRef.current.y;
        dragRef.current.x = e.clientX;
        dragRef.current.y = e.clientY;
        yawRef.current -= dx * sens * 1.4;
        pitchRef.current = Math.max(-1.05, Math.min(0.85, pitchRef.current - dy * sens * 1.4));
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      const st = useGameStore.getState();
      if (st.screen !== 'free_cooking' && st.screen !== 'restaurant_rush') return;
      if (st.activeStorage) return;
      if (e.button !== 0) return;

      if (document.pointerLockElement === dom) {
        const tid = targetIdRef.current;
        if (tid) {
          const tObj = INTERACTABLES.find((x) => x.id === tid);
          if (tObj?.kind === 'customer' && tObj.slotIndex !== undefined) {
            st.interactCustomer(tObj.slotIndex);
          } else {
            st.interactStation(tid);
          }
        }
      } else {
        dragRef.current = { active: true, x: e.clientX, y: e.clientY };
        // Request pointer lock smoothly for true FPS control
        try {
          dom.requestPointerLock?.();
        } catch {
          // fallback drag-to-look stays active
        }
      }
    };

    const onMouseUp = () => {
      dragRef.current.active = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('mousemove', onMouseMove);
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('mousemove', onMouseMove);
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [gl]);

  // Release pointer lock when leaving active gameplay
  useEffect(() => {
    if (!isPlaying && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }, [isPlaying]);

  const forwardVec = useMemo(() => new THREE.Vector3(), []);
  const rightVec = useMemo(() => new THREE.Vector3(), []);
  const lookDir = useMemo(() => new THREE.Vector3(), []);
  const toTarget = useMemo(() => new THREE.Vector3(), []);
  const projVec = useMemo(() => new THREE.Vector3(), []);
  const lastIndUpdateRef = useRef(0);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(0.06, rawDelta);
    const st = useGameStore.getState();

    // Main Menu / Cookbook / Results scenic animated camera orbit
    if (st.screen !== 'free_cooking' && st.screen !== 'restaurant_rush') {
      const t = clock.getElapsedTime();
      const angle = Math.sin(t * 0.14) * 0.65;
      camera.position.set(Math.sin(angle) * 4.4, 2.75 + Math.sin(t * 0.3) * 0.12, 2.6 + Math.cos(angle) * 0.7);
      camera.lookAt(0, 1.05, -2.5);
      return;
    }

    // Advance core game simulation
    st.tick(dt);

    // Movement when storage modal is closed (Keyboard + Mobile Joystick)
    let isMoving = false;
    if (!st.activeStorage) {
      // Apply mobile touch look deltas smoothly
      if (mobileInput.lookDeltaX !== 0 || mobileInput.lookDeltaY !== 0) {
        const sens = 0.0046 * st.save.settings.mouseSensitivity;
        yawRef.current -= mobileInput.lookDeltaX * sens;
        pitchRef.current = Math.max(-1.05, Math.min(0.85, pitchRef.current - mobileInput.lookDeltaY * sens));
        mobileInput.lookDeltaX = 0;
        mobileInput.lookDeltaY = 0;
      }

      const keys = keysRef.current;
      let moveZ = mobileInput.moveZ;
      let moveX = mobileInput.moveX;
      if (keys.has('w') || keys.has('arrowup')) moveZ += 1;
      if (keys.has('s') || keys.has('arrowdown')) moveZ -= 1;
      if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
      if (keys.has('d') || keys.has('arrowright')) moveX += 1;

      const sprinting = keys.has('shift') || mobileInput.sprinting;
      const speedBase = sprinting ? 4.8 : 3.45;
      const speed = speedBase * st.save.settings.moveSensitivity;

      const mag = Math.hypot(moveX, moveZ);
      if (mag > 0.05) {
        isMoving = true;
        const scale = mag > 1 ? 1 / mag : 1;
        moveX *= scale;
        moveZ *= scale;

        forwardVec.set(-Math.sin(yawRef.current), 0, -Math.cos(yawRef.current));
        rightVec.set(Math.cos(yawRef.current), 0, -Math.sin(yawRef.current));

        const nextX = posRef.current.x + (forwardVec.x * moveZ + rightVec.x * moveX) * speed * dt;
        const nextZ = posRef.current.z + (forwardVec.z * moveZ + rightVec.z * moveX) * speed * dt;
        const [rx, rz] = resolvePlayerCollisions(nextX, nextZ);
        posRef.current.x = rx;
        posRef.current.z = rz;
      }

      // Jump with gentle gravity (keyboard Space or mobile jump button)
      if ((keys.has(' ') || mobileInput.jumpRequested) && posRef.current.y <= ROOM.eyeHeight + 0.01) {
        posRef.current.vy = 4.0;
      }
      mobileInput.jumpRequested = false;
      if (posRef.current.y > ROOM.eyeHeight || posRef.current.vy > 0) {
        posRef.current.vy -= 11.5 * dt;
        posRef.current.y += posRef.current.vy * dt;
        if (posRef.current.y <= ROOM.eyeHeight) {
          posRef.current.y = ROOM.eyeHeight;
          posRef.current.vy = 0;
        }
      }
    }

    const bob = isMoving ? Math.sin(clock.getElapsedTime() * 10.5) * 0.032 : 0;
    camera.position.set(posRef.current.x, posRef.current.y + bob, posRef.current.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yawRef.current;
    camera.rotation.x = pitchRef.current;
    camera.rotation.z = 0;

    // Position first-person animated chef hands cleanly in front of camera
    if (handGroupRef.current) {
      if (st.chopAnimTick !== lastChopRef.current) {
        lastChopRef.current = st.chopAnimTick;
        chopSwingRef.current = 1;
      }
      chopSwingRef.current = Math.max(0, chopSwingRef.current - dt * 5);

      handGroupRef.current.position.copy(camera.position);
      handGroupRef.current.quaternion.copy(camera.quaternion);
      handGroupRef.current.translateX(0.32);
      handGroupRef.current.translateY(-0.26 + Math.sin(clock.getElapsedTime() * 8) * (isMoving ? 0.015 : 0.003));
      handGroupRef.current.translateZ(-0.52);
      handGroupRef.current.rotateX(-chopSwingRef.current * 0.45);
    }

    // Ray-cone targeting for ultra-responsive, generous FPS interaction
    camera.getWorldDirection(lookDir);
    let bestId: string | null = null;
    let bestScore = Infinity;

    for (const target of INTERACTABLES) {
      // Skip empty customer slots in free cooking or when no customer waiting
      if (target.kind === 'customer') {
        if (st.mode !== 'restaurant_rush') continue;
        const waiting = st.customers.find(
          (c) => c.slotIndex === target.slotIndex && c.state === 'waiting'
        );
        if (!waiting) continue;
      }

      toTarget.set(
        target.pos[0] - camera.position.x,
        target.pos[1] - camera.position.y,
        target.pos[2] - camera.position.z
      );
      const dist = toTarget.length();
      if (dist > 3.9) continue;

      const dot = toTarget.normalize().dot(lookDir);
      if (dot < 0.58) continue;

      const angularPenalty = (1 - dot) * 4.5;
      const score = dist + angularPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestId = target.id;
      }
    }

    if (bestId !== targetIdRef.current) {
      targetIdRef.current = bestId;
      mobileInput.currentTargetId = bestId;
    }

    // Update off-screen directional guidance indicator at ~15Hz
    const nowMs = performance.now();
    if (nowMs - lastIndUpdateRef.current > 65) {
      lastIndUpdateRef.current = nowMs;
      const g = st.guidance;
      if (st.save.settings.guidanceEnabled && g && !st.activeStorage) {
        const [tx, ty, tz] = g.targetPos;
        const dist = Math.hypot(tx - camera.position.x, tz - camera.position.z);
        projVec.set(tx, ty + 0.9, tz).project(camera);
        const isBehind = projVec.z > 1;
        let sx = (projVec.x + 1) * 0.5;
        let sy = (1 - projVec.y) * 0.5;
        if (isBehind) {
          sx = 1 - sx;
          sy = 1 - sy;
        }
        const onScreen = !isBehind && sx > 0.1 && sx < 0.9 && sy > 0.14 && sy < 0.86;
        const dx = sx - 0.5;
        const dy = sy - 0.5;
        const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
        // Clamp to screen edge cleanly with safe margin for pill width
        const marginX = window.innerWidth < 640 ? 0.17 : 0.1;
        const clampedX = Math.max(marginX, Math.min(1 - marginX, sx));
        const clampedY = Math.max(0.22, Math.min(0.8, sy));
        st.setOffscreenIndicator({
          visible: true,
          onScreen,
          x: clampedX,
          y: clampedY,
          angleDeg,
          distance: dist,
          label: g.targetLabel,
          tone: g.tone,
        });
      } else if (st.offscreenIndicator) {
        st.setOffscreenIndicator(null);
      }
    }

    if (!bestId) {
      if (st.prompt) st.setPrompt(null);
    } else {
      const target = INTERACTABLES.find((x) => x.id === bestId)!;
      const held = st.held;
      let promptObj = {
        stationId: bestId,
        title: target.label,
        action: '[E] Interact',
      } as NonNullable<typeof st.prompt>;

      if (target.kind === 'storage') {
        promptObj.action = '[E] Open & Pick Ingredient';
      } else if (target.kind === 'customer' && target.slotIndex !== undefined) {
        const cust = st.customers.find((c) => c.slotIndex === target.slotIndex && c.state === 'waiting');
        const rec = getRecipe(cust?.recipeId);
        promptObj.title = `${cust?.name ?? 'Customer'} — ${rec?.name ?? ''}`;
        promptObj.action = held?.kind === 'plated_dish' ? '[E] Serve Plated Dish!' : 'Bring plated dish to serve';
      } else if (bestId === 'serve_bell') {
        promptObj.title = st.mode === 'free_cooking' ? 'Serve Dish & Score!' : 'Restaurant Bell';
        promptObj.action = st.mode === 'free_cooking' ? '[E] Finish & Score Recipe' : 'Deliver dish directly to Customer';
      } else {
        const station = st.stations[bestId];
        if (station) {
          promptObj.title = station.label;
          promptObj.heat = station.heat;
          promptObj.isOn = station.isOn;
          promptObj.state = station.item?.state;

          if (station.type === 'trash') {
            promptObj.action = held ? `[E] Discard ${held.label}` : 'Empty hands';
          } else if (station.type === 'sink') {
            if (station.item) {
              promptObj.progress = station.actionProgress ?? 0;
              promptObj.action = station.item.wasWashed
                ? `[E] Pick up clean ${station.item.name}`
                : `[E] Wash ${station.item.name}`;
            } else {
              promptObj.action = held?.kind === 'ingredient' ? `[E] Place ${held.label} in Sink` : 'Bring ingredient to wash';
            }
          } else if (station.type === 'chopping') {
            if (station.item) {
              promptObj.progress = station.actionProgress ?? 0;
              promptObj.action = station.item.wasChopped
                ? `[E] Pick up chopped ${station.item.name}`
                : `[E] Chop ${station.item.name}!`;
            } else {
              promptObj.action = held?.kind === 'ingredient' ? `[E] Place ${held.label} on Board` : 'Bring ingredient to chop';
            }
          } else if (station.type === 'mixing' || station.type === 'blender') {
            const verb = station.type === 'mixing' ? 'Mix' : 'Blend';
            if (station.item) {
              promptObj.progress = station.actionProgress ?? 0;
              const done = station.type === 'mixing' ? station.item.wasMixed : station.item.wasBlended;
              promptObj.action = done ? `[E] Pick up ${station.item.name}` : `[E] ${verb} ${station.item.name}`;
            } else {
              promptObj.action = held?.kind === 'ingredient' ? `[E] Add ${held.label}` : `Add ingredient to ${verb.toLowerCase()}`;
            }
          } else if (station.type === 'pan' || station.type === 'pot' || station.type === 'oven') {
            if (station.item) {
              promptObj.progress = Math.min(1.25, station.item.cookProgress);
              promptObj.action = `[E] Pick up ${station.item.name} (${station.item.state.toUpperCase()})`;
            } else {
              promptObj.action = held?.kind === 'ingredient' ? `[E] Cook ${held.label}` : `[E] Turn ${station.isOn ? 'OFF' : 'ON'}`;
            }
            promptObj.secondary = `[Q] Power ${station.isOn ? 'OFF' : 'ON'}  •  [F] Heat: ${(station.heat ?? 'medium').toUpperCase()}`;
          } else if (station.type === 'plate') {
            promptObj.detail = station.items.length
              ? `On plate: ${station.items.map((x) => x.name).join(', ')}`
              : 'Empty plate';
            if (held?.kind === 'ingredient') promptObj.action = `[E] Add ${held.label} to Plate`;
            else if (station.items.length > 0 && !held) promptObj.action = '[E] Pick up Plated Dish';
            else promptObj.action = 'Bring prepared ingredients here';
          }
        }
      }

      st.setPrompt(promptObj);
    }
  });

  const held = useGameStore((s) => s.held);
  const guidance = useGameStore((s) => s.guidance);
  const guidanceEnabled = useGameStore((s) => s.save.settings.guidanceEnabled);
  const guidancePulseTick = useGameStore((s) => s.guidancePulseTick);

  return (
    <>
      <Guidance3D
        guidance={guidance}
        enabled={isPlaying && guidanceEnabled}
        pulseTick={guidancePulseTick}
        playerPosRef={posRef}
      />
      <group ref={handGroupRef} visible={isPlaying}>
      {/* Stylized chef hand cuff */}
      <mesh position={[0.04, -0.09, 0.14]} rotation={[0.45, -0.25, 0]}>
        <cylinderGeometry args={[0.055, 0.06, 0.18, 12]} />
        <meshStandardMaterial color="#fff9ef" roughness={0.6} />
      </mesh>
      <mesh position={[0.0, -0.03, 0.04]}>
        <sphereGeometry args={[0.056, 12, 12]} />
        <meshStandardMaterial color="#f5cba7" roughness={0.55} />
      </mesh>
      {held?.kind === 'ingredient' && held.item && (
        <IngredientMesh item={held.item} position={[0, 0.03, -0.02]} scale={0.75} />
      )}
      {held?.kind === 'plated_dish' && held.items && (
        <PlatedDishMesh items={held.items} vessel={held.vessel} position={[0, 0.02, -0.05]} scale={0.78} />
      )}
    </group>
    </>
  );
};

const KitchenWorld: React.FC = () => {
  const stations = useGameStore((s) => s.stations);
  const customers = useGameStore((s) => s.customers);
  const mode = useGameStore((s) => s.mode);
  const screen = useGameStore((s) => s.screen);
  const selectedRecipeId = useGameStore((s) => s.selectedRecipeId);
  const waterAnimUntil = useGameStore((s) => s.waterAnimUntil);
  const mixAnimUntil = useGameStore((s) => s.mixAnimUntil);
  const blendAnimUntil = useGameStore((s) => s.blendAnimUntil);
  const chopAnimTick = useGameStore((s) => s.chopAnimTick);
  const interactCustomer = useGameStore((s) => s.interactCustomer);

  const textures = useMemo(() => getTextureLibrary(), []);
  const graphics = useGameStore((s) => s.save.settings.graphicsQuality);

  const knifeRef = useRef<THREE.Group>(null);
  const whiskRef = useRef<THREE.Group>(null);
  const bladeRef = useRef<THREE.Mesh>(null);
  const waterRef = useRef<THREE.Mesh>(null);
  const lastKnifeTick = useRef(0);
  const knifeAnim = useRef(0);

  useFrame(({ clock }, dt) => {
    const now = performance.now();
    if (chopAnimTick !== lastKnifeTick.current) {
      lastKnifeTick.current = chopAnimTick;
      knifeAnim.current = 1;
    }
    if (knifeRef.current) {
      knifeAnim.current = Math.max(0, knifeAnim.current - dt * 5.2);
      knifeRef.current.position.y = 0.08 + Math.sin(knifeAnim.current * Math.PI) * 0.24;
      knifeRef.current.rotation.z = Math.sin(knifeAnim.current * Math.PI) * 0.35;
    }
    if (whiskRef.current) {
      const active = now < mixAnimUntil;
      whiskRef.current.rotation.y += dt * (active ? 14 : 0.4);
    }
    if (bladeRef.current) {
      const active = now < blendAnimUntil;
      bladeRef.current.rotation.y += dt * (active ? 26 : 0);
    }
    if (waterRef.current) {
      waterRef.current.visible = now < waterAnimUntil;
      waterRef.current.scale.x = 0.9 + Math.sin(clock.getElapsedTime() * 28) * 0.12;
    }
  });

  const activeRecipe = mode === 'free_cooking' ? getRecipe(selectedRecipeId) : null;
  const isMenuBg = screen === 'menu' || screen === 'cookbook' || screen === 'settings' || screen === 'how_to_play';

  return (
    <group>
      {/* ======= FLOOR & WALLS ======= */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 16]} />
        <meshStandardMaterial
          map={textures.floorCheckerMap}
          bumpMap={textures.floorCheckerBump}
          bumpScale={0.015}
          roughness={0.44}
        />
      </mesh>
      {/* Dining area warm wood floor beyond counter */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 7.2]} receiveShadow>
        <planeGeometry args={[14, 6.2]} />
        <meshStandardMaterial color="#b57d4d" roughness={0.7} />
      </mesh>

      {/* Ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 4.4, 0]}>
        <planeGeometry args={[14, 16]} />
        <meshStandardMaterial color="#fff8ef" roughness={0.9} />
      </mesh>

      {/* Back Wall — Glossy Cream Subway Tile */}
      <mesh position={[0, 2.2, -5.2]} receiveShadow>
        <boxGeometry args={[13, 4.4, 0.25]} />
        <meshStandardMaterial
          map={textures.subwayTileMap}
          bumpMap={textures.subwayTileBump}
          bumpScale={0.018}
          roughness={0.28}
        />
      </mesh>
      {/* Left Wall */}
      <mesh position={[-6.2, 2.2, 1]} receiveShadow>
        <boxGeometry args={[0.25, 4.4, 13]} />
        <meshStandardMaterial color="#ffe8cb" roughness={0.75} />
      </mesh>
      {/* Right Wall */}
      <mesh position={[6.2, 2.2, 1]} receiveShadow>
        <boxGeometry args={[0.25, 4.4, 13]} />
        <meshStandardMaterial color="#ffe8cb" roughness={0.75} />
      </mesh>
      {/* Outer Dining Back Wall */}
      <mesh position={[0, 2.2, 9.4]}>
        <boxGeometry args={[14, 4.4, 0.3]} />
        <meshStandardMaterial color="#40a89b" roughness={0.78} />
      </mesh>

      {/* Warm Wainscoting Accent Trim */}
      <mesh position={[0, 0.55, -5.06]}>
        <boxGeometry args={[12.5, 1.1, 0.04]} />
        <meshStandardMaterial color="#e07a5f" roughness={0.7} />
      </mesh>

      {/* Sunny Cartoon Window on Back-Left Wall */}
      <group position={[-3.3, 2.55, -5.02]}>
        <mesh>
          <boxGeometry args={[2.1, 1.35, 0.08]} />
          <meshStandardMaterial color="#7fc8f8" emissive="#8ed0ff" emissiveIntensity={0.45} />
        </mesh>
        <mesh position={[0.45, 0.25, 0.04]}>
          <sphereGeometry args={[0.24, 10, 10]} />
          <meshStandardMaterial color="#fff6c7" emissive="#ffe066" emissiveIntensity={0.9} />
        </mesh>
        {/* Window Frame */}
        <mesh position={[0, 0, 0.05]}>
          <boxGeometry args={[0.08, 1.35, 0.08]} />
          <meshStandardMaterial color="#8d5c3c" />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <boxGeometry args={[2.1, 0.08, 0.08]} />
          <meshStandardMaterial color="#8d5c3c" />
        </mesh>
      </group>

      {/* Chalkboard Specials Sign */}
      <group position={[1.4, 2.65, -5.03]}>
        <mesh>
          <boxGeometry args={[2.9, 1.15, 0.08]} />
          <meshStandardMaterial color="#6e472d" />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <boxGeometry args={[2.68, 0.96, 0.02]} />
          <meshStandardMaterial map={textures.chalkboardMap} roughness={0.92} />
        </mesh>
        <Text position={[0, 0.2, 0.07]} fontSize={0.22} color="#ffd04d" anchorX="center">
          CHEF&apos;S CHAOS
        </Text>
        <Text position={[0, -0.14, 0.07]} fontSize={0.14} color="#fff9ef" anchorX="center">
          {mode === 'restaurant_rush'
            ? 'RESTAURANT RUSH OPEN!'
            : activeRecipe
              ? `Cooking: ${activeRecipe.name}`
              : 'All Recipes Unlocked!'}
        </Text>
      </group>

      {/* Hanging Pendant Lamps */}
      {[-2.4, 0, 2.4].map((x, idx) => (
        <group key={idx} position={[x, 3.65, idx === 1 ? -0.35 : -3.5]}>
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.9, 6]} />
            <meshStandardMaterial color="#3c2f2f" />
          </mesh>
          <mesh>
            <coneGeometry args={[0.38, 0.26, 16]} />
            <meshStandardMaterial color={idx === 1 ? '#ff6b4a' : '#ffb72b'} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.11, 0]}>
            <sphereGeometry args={[0.09, 10, 10]} />
            <meshStandardMaterial color="#fff8d6" emissive="#ffe599" emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}

      {/* ======= LEFT WALL: FRIDGE, VEG BASKET, PANTRY ======= */}
      {/* Retro Mint Refrigerator */}
      <group position={[-5.45, 1.2, -2.5]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.92, 2.4, 1.38]} />
          <meshStandardMaterial color="#58c9b9" roughness={0.32} />
        </mesh>
        <mesh position={[0.48, 0.55, 0]}>
          <boxGeometry args={[0.05, 0.04, 1.28]} />
          <meshStandardMaterial color="#e8f7f5" />
        </mesh>
        <mesh position={[0.5, 1.0, 0.48]} castShadow>
          <boxGeometry args={[0.07, 0.36, 0.06]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.7} roughness={0.25} />
        </mesh>
        <mesh position={[0.5, -0.15, 0.48]} castShadow>
          <boxGeometry args={[0.07, 0.48, 0.06]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.7} roughness={0.25} />
        </mesh>
        <KitchenLabel pos={[0.55, 1.48, 0]} text="FRIDGE" color="#1d7a6e" stationId="fridge" />
      </group>

      {/* Vegetable Basket Station */}
      <group position={[-5.45, 0.46, 0.2]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.95, 0.92, 1.6]} />
          <meshStandardMaterial color="#d49e6a" roughness={0.75} />
        </mesh>
        {/* Colorful produce crates */}
        <mesh position={[0.05, 0.56, -0.42]} castShadow>
          <boxGeometry args={[0.68, 0.22, 0.52]} />
          <meshStandardMaterial color="#a66c3c" />
        </mesh>
        <mesh position={[0.05, 0.72, -0.42]}>
          <sphereGeometry args={[0.13, 10, 10]} />
          <meshStandardMaterial color="#e63c2e" />
        </mesh>
        <mesh position={[0.12, 0.72, -0.25]}>
          <sphereGeometry args={[0.12, 10, 10]} />
          <meshStandardMaterial color="#5ec74c" />
        </mesh>
        <mesh position={[0.05, 0.56, 0.35]} castShadow>
          <boxGeometry args={[0.68, 0.22, 0.52]} />
          <meshStandardMaterial color="#a66c3c" />
        </mesh>
        <mesh position={[0.05, 0.72, 0.35]}>
          <sphereGeometry args={[0.12, 10, 10]} />
          <meshStandardMaterial color="#ffe135" />
        </mesh>
        <KitchenLabel pos={[0.55, 1.05, 0]} text="VEGGIES" color="#2d7a2d" stationId="veg_basket" />
      </group>

      {/* Dry Pantry Shelves */}
      <group position={[-5.45, 0.95, 2.55]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.88, 1.9, 1.85]} />
          <meshStandardMaterial color="#b57c4c" roughness={0.8} />
        </mesh>
        {[0.3, -0.25, -0.75].map((y, idx) => (
          <mesh key={idx} position={[0.1, y, 0]}>
            <boxGeometry args={[0.75, 0.08, 1.72]} />
            <meshStandardMaterial color="#e3b682" />
          </mesh>
        ))}
        {/* Cute jars/bags */}
        <mesh position={[0.15, 0.5, -0.5]} castShadow>
          <boxGeometry args={[0.22, 0.32, 0.24]} />
          <meshStandardMaterial color="#f5efe1" />
        </mesh>
        <mesh position={[0.15, 0.5, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.12, 0.32, 12]} />
          <meshStandardMaterial color="#d42f26" />
        </mesh>
        <mesh position={[0.15, 0.5, 0.5]} castShadow>
          <boxGeometry args={[0.24, 0.28, 0.24]} />
          <meshStandardMaterial color="#f0c954" />
        </mesh>
        <KitchenLabel pos={[0.55, 1.25, 0]} text="PANTRY" color="#8d4e1f" stationId="pantry" />
      </group>

      {/* ======= BACK WALL COUNTER LINE (Veined Marble Countertop) ======= */}
      <mesh position={[0, 0.45, -4.45]} castShadow receiveShadow>
        <boxGeometry args={[12.2, 0.9, 1.15]} />
        <meshStandardMaterial color="#eedbc0" roughness={0.52} />
      </mesh>
      <mesh position={[0, 0.92, -4.45]} receiveShadow>
        <boxGeometry args={[12.3, 0.065, 1.24]} />
        <meshStandardMaterial
          map={textures.counterMarbleMap}
          roughness={0.22}
          metalness={0.05}
        />
      </mesh>

      {/* --- SINK (Brushed Stainless Steel) --- */}
      <group position={[-3.4, 0.955, -4.38]}>
        <mesh position={[0, -0.008, 0]}>
          <boxGeometry args={[1.28, 0.055, 0.8]} />
          <meshStandardMaterial
            map={textures.steelMap}
            bumpMap={textures.steelBump}
            bumpScale={0.008}
            metalness={0.78}
            roughness={0.22}
          />
        </mesh>
        {/* Faucet */}
        <mesh position={[0, 0.22, -0.32]}>
          <cylinderGeometry args={[0.035, 0.04, 0.42, 10]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.4, -0.18]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.3, 10]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh ref={waterRef} position={[0, 0.2, -0.04]} visible={false}>
          <cylinderGeometry args={[0.028, 0.055, 0.38, 8]} />
          <meshStandardMaterial color="#70d6ff" transparent opacity={0.75} />
        </mesh>
        {stations.sink.item && <IngredientMesh item={stations.sink.item} position={[0, 0.03, 0.05]} />}
        <KitchenLabel pos={[0, 0.62, -0.2]} text="SINK" color="#2563eb" stationId="sink" />
      </group>

      {/* --- CHOPPING BOARD (Honey-Oak Butcher Block + Chop Burst Particles) --- */}
      <group position={[-1.3, 0.955, -4.38]}>
        <mesh position={[0, 0.028, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.02, 0.055, 0.72]} />
          <meshStandardMaterial
            map={textures.woodButcherMap}
            bumpMap={textures.woodButcherBump}
            bumpScale={0.014}
            roughness={0.58}
          />
        </mesh>
        {/* Animated Chef's Knife */}
        <group ref={knifeRef} position={[0.25, 0.08, 0.02]}>
          <mesh position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.025, 0.18, 8]} />
            <meshStandardMaterial color="#2c1e16" />
          </mesh>
          <mesh position={[0, 0.01, -0.09]} castShadow>
            <boxGeometry args={[0.012, 0.068, 0.3]} />
            <meshStandardMaterial color="#e8eef4" metalness={0.9} roughness={0.14} />
          </mesh>
        </group>
        {stations.chop.item && <IngredientMesh item={stations.chop.item} position={[-0.08, 0.058, 0]} />}
        <ChopBurst
          position={[-0.08, 0.12, 0]}
          tick={chopAnimTick}
          color={stations.chop.item ? getIngredient(stations.chop.item.id).color : '#68c754'}
        />
        <KitchenLabel pos={[0, 0.56, -0.2]} text="CHOP" color="#92400e" stationId="chop" />
      </group>

      {/* --- GAS STOVE TOP (Brushed Stainless Range + Warm Under-Hood Light) --- */}
      <group position={[1.9, 0.955, -4.38]}>
        <mesh position={[0, 0.02, 0]}>
          <boxGeometry args={[3.6, 0.055, 0.9]} />
          <meshStandardMaterial
            map={textures.steelMap}
            bumpMap={textures.steelBump}
            bumpScale={0.008}
            color="#4a5568"
            metalness={0.68}
            roughness={0.32}
          />
        </mesh>
      </group>
      {/* Brushed Steel Range Hood */}
      <group position={[1.9, 3.35, -4.42]}>
        <mesh castShadow>
          <boxGeometry args={[3.4, 0.24, 0.95]} />
          <meshStandardMaterial
            map={textures.steelMap}
            metalness={0.82}
            roughness={0.22}
          />
        </mesh>
        <mesh position={[0, 0.55, -0.15]}>
          <boxGeometry args={[0.95, 0.95, 0.55]} />
          <meshStandardMaterial
            map={textures.steelMap}
            metalness={0.82}
            roughness={0.24}
          />
        </mesh>
        {/* Warm under-hood glowing light bar */}
        <mesh position={[0, -0.125, 0.05]}>
          <boxGeometry args={[2.6, 0.02, 0.18]} />
          <meshStandardMaterial color="#fff3cf" emissive="#ffd98a" emissiveIntensity={1.6} />
        </mesh>
      </group>

      {/* Pan 1 & Pan 2 */}
      {(['pan_1', 'pan_2'] as const).map((pid, idx) => {
        const px = idx === 0 ? 0.5 : 1.45;
        const st = stations[pid];
        return (
          <group key={pid} position={[px, 1.0, -4.38]}>
            <BurnerFlame position={[0, -0.01, 0]} heat={st.heat ?? 'medium'} active={!!st.isOn} />
            <mesh position={[0, 0.05, 0]} castShadow>
              <cylinderGeometry args={[0.31, 0.27, 0.07, 20]} />
              <meshStandardMaterial color="#3b3b42" metalness={0.55} roughness={0.38} />
            </mesh>
            {/* Handle */}
            <mesh position={[0, 0.06, 0.42]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.028, 0.032, 0.34, 8]} />
              <meshStandardMaterial color="#e04f36" roughness={0.45} />
            </mesh>
            {st.item && <IngredientMesh item={st.item} position={[0, 0.065, 0]} />}
            <SteamPlume
              position={[0, 0.14, 0]}
              active={isMenuBg ? idx === 0 : !!(st.isOn && st.item)}
              dark={st.item?.state === 'burnt'}
              intensity={st.heat === 'high' ? 1.5 : st.heat === 'low' ? 0.7 : 1}
            />
            <SizzleSparks position={[0, 0.09, 0]} active={!!(st.isOn && st.item && st.item.state !== 'burnt')} />
            {/* Heat indicator LED */}
            <mesh position={[0, 0.01, 0.45]}>
              <sphereGeometry args={[0.035, 8, 8]} />
              <meshStandardMaterial
                color={st.isOn ? HEAT_COLOR[st.heat ?? 'medium'] : '#555'}
                emissive={st.isOn ? HEAT_COLOR[st.heat ?? 'medium'] : '#000'}
                emissiveIntensity={st.isOn ? 1.4 : 0}
              />
            </mesh>
          </group>
        );
      })}

      {/* Pot 1 & Pot 2 */}
      {(['pot_1', 'pot_2'] as const).map((pid, idx) => {
        const px = idx === 0 ? 2.4 : 3.3;
        const st = stations[pid];
        return (
          <group key={pid} position={[px, 1.0, -4.38]}>
            <BurnerFlame position={[0, -0.01, 0]} heat={st.heat ?? 'medium'} active={!!st.isOn} />
            <mesh position={[0, 0.17, 0]} castShadow>
              <cylinderGeometry args={[0.27, 0.25, 0.32, 20]} />
              <meshStandardMaterial color={idx === 0 ? '#d96b43' : '#4a9ec7'} metalness={0.35} roughness={0.38} />
            </mesh>
            {/* Broth surface */}
            <mesh position={[0, 0.29, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.02, 18]} />
              <meshStandardMaterial color={st.item?.state === 'burnt' ? '#241b16' : '#ffe399'} roughness={0.22} />
            </mesh>
            {st.item && <IngredientMesh item={st.item} position={[0, 0.27, 0]} scale={0.82} />}
            <SteamPlume
              position={[0, 0.36, 0]}
              active={isMenuBg ? idx === 1 : !!(st.isOn && st.item)}
              dark={st.item?.state === 'burnt'}
              intensity={st.heat === 'high' ? 1.6 : 1.0}
            />
            <BoilingBubbles position={[0, 0.295, 0]} active={isMenuBg ? idx === 1 : !!(st.isOn && st.item && st.item.state !== 'burnt')} />
            <mesh position={[0, 0.01, 0.45]}>
              <sphereGeometry args={[0.035, 8, 8]} />
              <meshStandardMaterial
                color={st.isOn ? HEAT_COLOR[st.heat ?? 'medium'] : '#555'}
                emissive={st.isOn ? HEAT_COLOR[st.heat ?? 'medium'] : '#000'}
                emissiveIntensity={st.isOn ? 1.4 : 0}
              />
            </mesh>
          </group>
        );
      })}
      <KitchenLabel
        pos={[1.9, 1.68, -4.55]}
        text="STOVE"
        color="#c2410c"
        stationId={['pan_1', 'pan_2', 'pot_1', 'pot_2']}
      />

      {/* --- BAKING OVEN --- */}
      <group position={[4.38, 0.55, -4.32]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.05, 1.1, 0.98]} />
          <meshStandardMaterial color="#ff6b4a" roughness={0.38} />
        </mesh>
        {/* Oven glass door */}
        <mesh position={[0, 0.02, 0.5]}>
          <boxGeometry args={[0.78, 0.62, 0.04]} />
          <meshStandardMaterial
            color={stations.oven.isOn ? '#ffbd59' : '#2d3748'}
            emissive={stations.oven.isOn ? '#ff8811' : '#000000'}
            emissiveIntensity={stations.oven.isOn ? 1.15 : 0}
            roughness={0.2}
          />
        </mesh>
        {stations.oven.item && (
          <IngredientMesh item={stations.oven.item} position={[0, 0.58, 0]} scale={0.9} />
        )}
        <SteamPlume
          position={[0, 0.72, 0]}
          active={!!(stations.oven.isOn && stations.oven.item)}
          dark={stations.oven.item?.state === 'burnt'}
        />
        <KitchenLabel pos={[0, 1.12, -0.25]} text="OVEN" color="#b91c1c" stationId="oven" />
      </group>

      {/* ======= RIGHT WALL: MIXING, BLENDER, TRASH ======= */}
      <mesh position={[5.45, 0.45, -0.4]} castShadow receiveShadow>
        <boxGeometry args={[1.05, 0.9, 4.8]} />
        <meshStandardMaterial color="#eedbc0" roughness={0.52} />
      </mesh>
      <mesh position={[5.45, 0.92, -0.4]}>
        <boxGeometry args={[1.1, 0.065, 4.86]} />
        <meshStandardMaterial map={textures.counterMarbleMap} roughness={0.22} metalness={0.05} />
      </mesh>

      {/* Mixing Bowl Station */}
      <group position={[5.28, 0.95, -1.6]}>
        <mesh position={[0, 0.14, 0]} castShadow>
          <cylinderGeometry args={[0.28, 0.18, 0.28, 18]} />
          <meshStandardMaterial color="#e0e7ff" roughness={0.28} />
        </mesh>
        <group ref={whiskRef} position={[0, 0.25, 0]}>
          <mesh position={[0.06, 0.12, 0]} rotation={[0, 0, -0.25]}>
            <cylinderGeometry args={[0.018, 0.022, 0.34, 8]} />
            <meshStandardMaterial color="#9c6644" />
          </mesh>
        </group>
        {stations.mixing.item && <IngredientMesh item={stations.mixing.item} position={[0, 0.18, 0]} scale={0.78} />}
        <KitchenLabel pos={[-0.2, 0.68, 0]} text="MIX" color="#4338ca" stationId="mixing" />
      </group>

      {/* Drink Blender Station */}
      <group position={[5.28, 0.95, 0.7]}>
        <mesh position={[0, 0.11, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.2, 0.22, 16]} />
          <meshStandardMaterial color="#ff595e" roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.36, 0]}>
          <cylinderGeometry args={[0.15, 0.13, 0.34, 16]} />
          <meshStandardMaterial color="#e0f4ff" transparent opacity={0.62} roughness={0.12} />
        </mesh>
        <mesh ref={bladeRef} position={[0, 0.24, 0]}>
          <boxGeometry args={[0.18, 0.02, 0.04]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
        </mesh>
        {stations.blender.item && <IngredientMesh item={stations.blender.item} position={[0, 0.26, 0]} scale={0.68} />}
        <KitchenLabel pos={[-0.2, 0.76, 0]} text="BLENDER" color="#be123c" stationId="blender" />
      </group>

      {/* Trash Bin */}
      <group position={[5.32, 0.38, 2.7]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.28, 0.23, 0.74, 16]} />
          <meshStandardMaterial color="#475569" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.39, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 0.05, 16]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <KitchenLabel pos={[-0.1, 0.68, 0]} text="TRASH" color="#334155" stationId="trash" />
      </group>

      {/* ======= CENTER PLATING & ASSEMBLY ISLAND (Butcher Block Oak) ======= */}
      <group position={[0, 0, -0.35]}>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.2, 0.9, 1.08]} />
          <meshStandardMaterial color="#349489" roughness={0.44} />
        </mesh>
        <mesh position={[0, 0.92, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.34, 0.075, 1.22]} />
          <meshStandardMaterial
            map={textures.woodButcherMap}
            bumpMap={textures.woodButcherBump}
            bumpScale={0.014}
            roughness={0.48}
          />
        </mesh>
        {graphics === 'high' && (
          <ContactShadows position={[0, 0.96, 0]} opacity={0.35} scale={3.4} blur={1.8} far={0.8} />
        )}

        {/* Plate 1 */}
        <group position={[-0.85, 0.955, 0]}>
          <PlatedDishMesh
            items={stations.plate_1.items}
            vessel={activeRecipe?.vessel ?? stations.plate_1.vessel ?? 'plate'}
          />
          <KitchenLabel pos={[0, 0.34, 0]} text="PLATE 1" color="#0f766e" stationId="plate_1" />
        </group>

        {/* Plate 2 */}
        <group position={[0.35, 0.955, 0]}>
          <PlatedDishMesh
            items={stations.plate_2.items}
            vessel={activeRecipe?.vessel ?? stations.plate_2.vessel ?? 'plate'}
          />
          <KitchenLabel pos={[0, 0.34, 0]} text="PLATE 2" color="#0f766e" stationId="plate_2" />
        </group>

        {/* Serve Bell */}
        <group position={[1.22, 0.955, 0]}>
          <mesh position={[0, 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.14, 0.04, 16]} />
            <meshStandardMaterial color="#2c1e16" />
          </mesh>
          <mesh position={[0, 0.08, 0]} castShadow>
            <sphereGeometry args={[0.12, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#ffd04d" metalness={0.85} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.21, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.04, 10]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <KitchenLabel pos={[0, 0.34, 0]} text="SERVE" color="#b45309" stationId="serve_bell" />
        </group>
      </group>

      {/* ======= FRONT SERVING COUNTER & CUSTOMER PASS ======= */}
      <group position={[0, 0, 3.85]}>
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[9.4, 0.96, 0.85]} />
          <meshStandardMaterial color="#ff9f68" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.98, 0]} castShadow receiveShadow>
          <boxGeometry args={[9.55, 0.07, 0.98]} />
          <meshStandardMaterial map={textures.counterMarbleMap} roughness={0.22} metalness={0.05} />
        </mesh>
        {/* Overhead Pass Banner */}
        <mesh position={[0, 3.1, 0]}>
          <boxGeometry args={[5.4, 0.56, 0.14]} />
          <meshStandardMaterial color="#2c1e16" />
        </mesh>
        <Text position={[0, 3.1, -0.09]} rotation={[0, Math.PI, 0]} fontSize={0.24} color="#ffd04d" anchorX="center">
          {mode === 'restaurant_rush' ? 'SERVING COUNTER — ORDER UP!' : 'RESTAURANT PASS'}
        </Text>
      </group>

      {/* Stylized Restaurant Rush Customers */}
      {mode === 'restaurant_rush' && (
        <Customers3D customers={customers} onInteractCustomer={interactCustomer} />
      )}

      {/* Glowing golden highlight ring on currently targeted station */}
      <TargetHighlightRing />

      {/* Hanging Copper Pans rack above stove */}
      <group position={[1.9, 3.05, -4.35]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.025, 0.025, 2.8, 8]} />
          <meshStandardMaterial color="#3c2f2f" metalness={0.7} roughness={0.3} />
        </mesh>
        {[-1.0, -0.35, 0.35, 1.0].map((x, i) => (
          <group key={i} position={[x, -0.22, 0]}>
            <mesh position={[0, 0.14, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.24, 6]} />
              <meshStandardMaterial color="#2c1e16" />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.16 + (i % 2) * 0.03, 0.14 + (i % 2) * 0.03, 0.04, 16]} />
              <meshStandardMaterial color="#c9723c" metalness={0.75} roughness={0.28} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Cute Potted Herbs on back counter corner */}
      <group position={[-4.55, 0.95, -4.45]}>
        <mesh position={[0, 0.11, 0]} castShadow>
          <cylinderGeometry args={[0.13, 0.1, 0.22, 12]} />
          <meshStandardMaterial color="#d46a43" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.29, 0]} castShadow>
          <sphereGeometry args={[0.16, 10, 10]} />
          <meshStandardMaterial color="#4da843" roughness={0.7} />
        </mesh>
        <mesh position={[0.09, 0.36, 0.04]} castShadow>
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshStandardMaterial color="#68c754" roughness={0.7} />
        </mesh>
      </group>

      {/* Ambient Floating Particles */}
      <AmbientParticles />

      {/* Warm friendly decorative food prop on menu camera */}
      {isMenuBg && (
        <Html position={[0, 1.85, -0.35]} center style={{ pointerEvents: 'none' }}>
          <div style={{ display: 'none' }} />
        </Html>
      )}
    </group>
  );
};

const TargetHighlightRing: React.FC = () => {
  const prompt = useGameStore((s) => s.prompt);
  const screen = useGameStore((s) => s.screen);
  const ref = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const s = 1 + Math.sin(clock.getElapsedTime() * 8) * 0.08;
    ref.current.scale.set(s, s, 1);
  });

  if (screen !== 'free_cooking' && screen !== 'restaurant_rush') return null;
  if (!prompt) return null;
  const target = INTERACTABLES.find((x) => x.id === prompt.stationId);
  if (!target) return null;

  return (
    <mesh
      ref={ref}
      position={[target.pos[0], Math.max(0.05, target.pos[1] - 0.02), target.pos[2]]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <ringGeometry args={[0.32, 0.41, 24]} />
      <meshStandardMaterial
        color="#ffd04d"
        emissive="#ffb703"
        emissiveIntensity={1.6}
        transparent
        opacity={0.85}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
};

export const KitchenScene: React.FC = () => {
  const graphics = useGameStore((s) => s.save.settings.graphicsQuality);
  const dpr: [number, number] = graphics === 'high' ? [1, 2] : graphics === 'medium' ? [1, 1.5] : [0.85, 1];
  const shadows = graphics !== 'low';

  return (
    <Canvas
      shadows={shadows}
      dpr={dpr}
      camera={{ fov: 62, near: 0.1, far: 60, position: [0, 2.5, 2.8] }}
      gl={{
        antialias: graphics !== 'low',
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.06,
      }}
    >
      <color attach="background" args={['#b8e4f9']} />
      <fog attach="fog" args={['#fff4e0', 15, 36]} />

      {/* Studio-style softbox IBL for metallic steel, glass, glossy sauce & oil sheen */}
      {graphics !== 'low' && (
        <Environment resolution={graphics === 'high' ? 256 : 128} frames={1}>
          <Lightformer form="rect" intensity={1.8} position={[0, 6, -1]} rotation={[Math.PI / 2, 0, 0]} scale={[12, 8, 1]} color="#fff7e8" />
          <Lightformer form="circle" intensity={2.2} position={[4, 4, 3]} scale={4} color="#ffe8be" />
          <Lightformer form="circle" intensity={1.3} position={[-5, 3, -2]} scale={4} color="#c8ebff" />
        </Environment>
      )}

      {/* Bright, appetizing warm lighting rig */}
      <hemisphereLight args={['#fffcf4', '#cf9c72', 0.88]} />
      <directionalLight
        position={[5, 9, 6]}
        intensity={1.38}
        color="#fff2d6"
        castShadow={shadows}
        shadow-mapSize={[graphics === 'high' ? 2048 : 1024, graphics === 'high' ? 2048 : 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />
      <pointLight position={[-2.5, 3.2, -3.5]} intensity={0.75} color="#ffe3b3" distance={10} />
      <pointLight position={[1.9, 2.9, -4.1]} intensity={1.1} color="#ffda9e" distance={8} />
      <pointLight position={[0, 3.1, -0.35]} intensity={0.85} color="#fff6df" distance={9} />

      <KitchenWorld />
      <PlayerAndSimulationRig />
      <CameraViewportSync />
    </Canvas>
  );
};
