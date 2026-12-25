import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IngredientItem, VesselType } from '../types/game';
import { getIngredient } from '../data/ingredients';
import { getTextureLibrary } from './textures';

interface IngredientMeshProps {
  item: IngredientItem;
  position?: [number, number, number];
  scale?: number;
  animateIn?: boolean;
}

const RAW_TINT = new THREE.Color();
const COOKED_TINT = new THREE.Color();
const BURNT_TINT = new THREE.Color('#241812');

/**
 * Smoothly blends ingredient color as cooking progresses from raw (0) -> cooked (0.85) -> burnt (1.3+).
 */
function getProgressiveColor(item: IngredientItem): string {
  const def = getIngredient(item.id);
  if (item.state === 'burnt') return '#241812';
  const cookedHex = def.cookedColor ?? def.color;
  if (item.cookProgress <= 0.02) {
    return item.state === 'cooked' ? cookedHex : def.color;
  }
  RAW_TINT.set(def.color);
  COOKED_TINT.set(cookedHex);
  if (item.cookProgress <= 0.95) {
    const t = Math.max(0, Math.min(1, item.cookProgress / 0.85));
    return '#' + RAW_TINT.lerp(COOKED_TINT, t).getHexString();
  }
  // Browning toward burnt past 0.95
  const burnT = Math.max(0, Math.min(1, (item.cookProgress - 0.95) / 0.35));
  return '#' + COOKED_TINT.lerp(BURNT_TINT, burnT).getHexString();
}

const SESAME_SEEDS: Array<[number, number, number, number]> = [
  [0.05, 0.142, 0.03, 0.3],
  [-0.06, 0.138, 0.04, -0.5],
  [0.01, 0.149, -0.04, 0.8],
  [0.08, 0.125, -0.05, -0.2],
  [-0.09, 0.122, -0.03, 0.4],
  [0.02, 0.135, 0.08, -0.7],
  [-0.03, 0.132, -0.085, 0.2],
  [0.11, 0.106, 0.02, 0.5],
  [-0.11, 0.108, 0.02, -0.4],
  [0.06, 0.116, 0.09, 0.9],
  [-0.07, 0.116, 0.08, -0.8],
  [0.0, 0.152, 0.015, 0.1],
  [0.045, 0.13, -0.09, 0.6],
  [-0.05, 0.128, -0.08, -0.6],
];

const FRY_STICKS: Array<{ pos: [number, number, number]; rot: [number, number, number]; h: number; shade: string }> = [
  { pos: [-0.075, 0.13, -0.03], rot: [0.16, 0.2, 0.18], h: 0.25, shade: '#ffd952' },
  { pos: [-0.045, 0.15, 0.02], rot: [-0.14, 0.4, 0.08], h: 0.29, shade: '#ffcf38' },
  { pos: [-0.01, 0.16, -0.02], rot: [0.06, -0.1, -0.03], h: 0.31, shade: '#ffe26a' },
  { pos: [0.028, 0.155, 0.025], rot: [-0.1, 0.2, -0.09], h: 0.28, shade: '#f5be2c' },
  { pos: [0.062, 0.14, -0.02], rot: [0.14, -0.3, -0.18], h: 0.26, shade: '#ffd447' },
  { pos: [0.085, 0.125, 0.03], rot: [0.18, 0.1, -0.26], h: 0.22, shade: '#e8aa24' },
  { pos: [-0.09, 0.12, 0.035], rot: [-0.18, -0.2, 0.25], h: 0.22, shade: '#f2b830' },
  { pos: [-0.03, 0.14, -0.05], rot: [-0.22, 0.5, 0.1], h: 0.26, shade: '#f7c83e' },
  { pos: [0.035, 0.14, -0.055], rot: [-0.24, -0.3, -0.12], h: 0.26, shade: '#ffd95a' },
  { pos: [0.0, 0.135, 0.055], rot: [0.24, 0.15, 0.02], h: 0.24, shade: '#ffe066' },
  { pos: [-0.055, 0.135, 0.055], rot: [0.25, -0.25, 0.15], h: 0.23, shade: '#f5bd2e' },
  { pos: [0.05, 0.13, 0.05], rot: [0.22, 0.3, -0.16], h: 0.22, shade: '#e8ab20' },
];

const PASTA_PIECES: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = [
  { pos: [-0.07, 0.11, -0.04], rot: [0.8, 0.4, 0.2] },
  { pos: [0.05, 0.115, -0.05], rot: [1.1, -0.6, 0.5] },
  { pos: [-0.01, 0.125, 0.04], rot: [0.6, 1.2, -0.3] },
  { pos: [0.075, 0.105, 0.045], rot: [1.3, 0.3, 0.8] },
  { pos: [-0.09, 0.105, 0.035], rot: [0.9, -1.0, 0.2] },
  { pos: [0.01, 0.13, -0.01], rot: [0.4, 0.7, 1.1] },
  { pos: [-0.035, 0.12, -0.07], rot: [1.2, 0.2, -0.7] },
  { pos: [0.04, 0.12, 0.07], rot: [0.7, -0.8, 0.4] },
];

export const IngredientMesh: React.FC<IngredientMeshProps> = ({
  item,
  position = [0, 0, 0],
  scale = 1,
  animateIn = true,
}) => {
  const tex = useMemo(() => getTextureLibrary(), []);
  const def = getIngredient(item.id);
  const color = getProgressiveColor(item);
  const rootRef = useRef<THREE.Group>(null);
  const popProgress = useRef(animateIn ? 0 : 1);

  useFrame((_, dt) => {
    if (!rootRef.current) return;
    if (popProgress.current < 1) {
      popProgress.current = Math.min(1, popProgress.current + dt * 5.8);
      // Soft spring pop ease-out
      const p = popProgress.current;
      const overshoot = 1 + Math.sin(p * Math.PI) * 0.14 * (1 - p);
      rootRef.current.scale.setScalar(scale * p * overshoot);
    }
  });

  const isChopped = !!item.wasChopped;
  const isWashed = !!item.wasWashed;
  const isCooking = item.cookProgress > 0.02;
  const cookRough = item.state === 'burnt' ? 0.94 : item.state === 'cooked' ? 0.36 : 0.56;
  const roughness = isWashed ? 0.2 : cookRough;

  // === HERO: FRENCH FRIES (individual crispy sticks, gradually yellowing -> golden -> burnt!) ===
  if (item.id === 'potato' && (isChopped || isCooking || item.state === 'cooked' || item.state === 'burnt')) {
    const fryProgress = Math.max(0, Math.min(1.4, item.cookProgress));
    return (
      <group ref={rootRef} position={position} scale={scale}>
        {/* Stylized fry carton sleeve when plated/cooked */}
        {item.state === 'cooked' && (
          <mesh position={[0, 0.065, 0]} castShadow>
            <cylinderGeometry args={[0.125, 0.095, 0.13, 12]} />
            <meshStandardMaterial color="#d63226" roughness={0.55} />
          </mesh>
        )}
        {FRY_STICKS.map((f, i) => {
          const baseCol = fryProgress < 0.05 ? '#f0e0b2' : f.shade;
          const tint = new THREE.Color(baseCol);
          if (item.state === 'burnt') tint.set('#261912');
          else if (fryProgress > 0.98) {
            tint.lerp(BURNT_TINT, Math.min(1, (fryProgress - 0.98) / 0.32));
          } else if (fryProgress > 0.05) {
            tint.lerp(new THREE.Color('#f2b62c'), Math.min(1, fryProgress * 0.8));
          }
          return (
            <mesh key={i} position={f.pos} rotation={f.rot} castShadow>
              <boxGeometry args={[0.026, f.h, 0.026]} />
              <meshStandardMaterial
                color={tint}
                map={item.state === 'burnt' ? undefined : tex.friesMap}
                roughness={item.state === 'burnt' ? 0.92 : 0.38}
              />
            </mesh>
          );
        })}
      </group>
    );
  }

  // === HERO: DOSA / APPAM (thin golden crispy spreadable crepe + masala filling!) ===
  if (item.id === 'dosa_batter' || item.id === 'appam_batter') {
    const spread = isCooking ? Math.min(1.18, 0.55 + item.cookProgress * 0.7) : item.state === 'cooked' ? 1.15 : 0.6;
    const isCooked = item.state === 'cooked' || item.cookProgress >= 0.6;
    return (
      <group ref={rootRef} position={position} scale={scale}>
        {!isCooking && !isCooked ? (
          // Raw batter bowl
          <group>
            <mesh position={[0, 0.06, 0]} castShadow>
              <cylinderGeometry args={[0.145, 0.105, 0.11, 18]} />
              <meshStandardMaterial color="#f8f2e6" roughness={0.28} />
            </mesh>
            <mesh position={[0, 0.115, 0]}>
              <cylinderGeometry args={[0.132, 0.132, 0.018, 18]} />
              <meshStandardMaterial color="#faf5e8" roughness={0.22} />
            </mesh>
          </group>
        ) : (
          <group scale={[spread, 1, spread]}>
            {/* Thin crisp golden crepe disc with irregular textured spots */}
            <mesh position={[0, 0.014, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.22, 0.23, 0.016, 26]} />
              <meshStandardMaterial
                map={tex.dosaMap}
                bumpMap={tex.dosaBump}
                bumpScale={0.012}
                color={item.state === 'burnt' ? '#2c1b12' : item.cookProgress < 0.35 ? '#f5eedc' : '#fff7eb'}
                roughness={item.state === 'burnt' ? 0.95 : 0.42}
              />
            </mesh>
            {/* Rolled crisp edges when cooked */}
            {isCooked && (
              <mesh position={[0, 0.036, 0]} rotation={[0, 0.2, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.045, 0.048, 0.34, 16, 1, false, 0, Math.PI]} />
                <meshStandardMaterial
                  map={tex.dosaMap}
                  color={item.state === 'burnt' ? '#261710' : '#ffecd2'}
                  roughness={0.38}
                />
              </mesh>
            )}
            {/* Subtle glossy ghee sheen spot */}
            <mesh position={[0.05, 0.024, 0.04]}>
              <circleGeometry args={[0.06, 12]} />
              <meshStandardMaterial
                color="#ffe694"
                transparent
                opacity={0.28}
                roughness={0.08}
                metalness={0.1}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        )}
      </group>
    );
  }

  // === HERO: TOMATO (whole glossy tomato vs detailed seeded tomato slices!) ===
  if (item.id === 'tomato') {
    if (isChopped) {
      return (
        <group ref={rootRef} position={position} scale={scale}>
          {[
            [-0.04, 0.018, -0.02, 0.06],
            [0.055, 0.024, 0.03, -0.1],
            [0.0, 0.034, -0.01, 0.14],
          ].map(([x, y, z, rz], idx) => (
            <mesh key={idx} position={[x, y, z]} rotation={[0, idx * 1.1, rz]} castShadow>
              <cylinderGeometry args={[0.125, 0.125, 0.026, 20]} />
              <meshStandardMaterial
                map={tex.tomatoSliceMap}
                roughness={0.18}
                metalness={0.04}
              />
            </mesh>
          ))}
        </group>
      );
    }
    return (
      <group ref={rootRef} position={position} scale={scale}>
        <mesh position={[0, 0.095, 0]} scale={[1.08, 0.88, 1.08]} castShadow>
          <sphereGeometry args={[0.108, 18, 14]} />
          <meshStandardMaterial color={color} roughness={isWashed ? 0.14 : 0.28} />
        </mesh>
        {/* Green stem calyx */}
        <mesh position={[0, 0.185, 0]}>
          <coneGeometry args={[0.035, 0.045, 5]} />
          <meshStandardMaterial color="#3c9638" roughness={0.6} />
        </mesh>
      </group>
    );
  }

  // === HERO: LETTUCE (natural ruffled wavy folds!) ===
  if (item.id === 'lettuce') {
    return (
      <group ref={rootRef} position={position} scale={scale}>
        {[
          [-0.06, 0.028, -0.02, 0.2, 0.4, 0.18, '#55c746'],
          [0.06, 0.032, 0.02, -0.18, -0.6, -0.14, '#6bd956'],
          [0.0, 0.042, 0.06, 0.24, 1.1, 0.1, '#4ab53c'],
          [-0.01, 0.036, -0.06, -0.22, 2.2, 0.12, '#7ce063'],
        ].map(([x, y, z, rx, ry, rz, col], idx) => (
          <mesh
            key={idx}
            position={[x as number, y as number, z as number]}
            rotation={[rx as number, ry as number, rz as number]}
            scale={[1.25, 0.24, 0.92]}
            castShadow
          >
            <sphereGeometry args={[0.105, 12, 8]} />
            <meshStandardMaterial
              color={col as string}
              roughness={isWashed ? 0.24 : 0.48}
            />
          </mesh>
        ))}
      </group>
    );
  }

  // === HERO: CHOPPED PASTA / NOODLES (individual curved tubes in glossy sauce!) ===
  if (item.id === 'pasta' || item.id === 'noodles') {
    return (
      <group ref={rootRef} position={position} scale={scale}>
        {/* Subtle sauce glaze base when cooked */}
        {item.state === 'cooked' && (
          <mesh position={[0, 0.075, 0]}>
            <cylinderGeometry args={[0.15, 0.15, 0.03, 16]} />
            <meshStandardMaterial color="#f5e3be" roughness={0.18} />
          </mesh>
        )}
        {PASTA_PIECES.map((p, i) => (
          <mesh key={i} position={p.pos} rotation={p.rot} castShadow>
            <torusGeometry args={[0.042, 0.017, 8, 12, Math.PI * 1.15]} />
            <meshStandardMaterial
              map={item.state === 'burnt' ? undefined : tex.pastaMap}
              color={color}
              roughness={item.state === 'burnt' ? 0.94 : 0.34}
            />
          </mesh>
        ))}
        {/* Herb flecks */}
        <mesh position={[-0.03, 0.142, 0.02]}>
          <boxGeometry args={[0.024, 0.008, 0.016]} />
          <meshStandardMaterial color="#2f8a36" />
        </mesh>
        <mesh position={[0.04, 0.138, -0.02]}>
          <boxGeometry args={[0.02, 0.008, 0.018]} />
          <meshStandardMaterial color="#3da842" />
        </mesh>
      </group>
    );
  }

  // Generic diced/chopped visual for other choppable vegetables
  if (isChopped && item.state !== 'cooking') {
    return (
      <group ref={rootRef} position={position} scale={scale}>
        {[
          [-0.075, 0.032, -0.045, 0.2, 0.4, 0.1],
          [0.068, 0.034, -0.038, 0.1, -0.3, 0.2],
          [0.0, 0.036, 0.065, -0.1, 0.8, 0],
          [-0.01, 0.072, -0.01, 0.3, 0.5, 0.2],
          [0.045, 0.065, 0.03, -0.2, 0.9, 0.15],
        ].map(([x, y, z, rx, ry, rz], i) => (
          <mesh key={i} position={[x, y, z]} rotation={[rx, ry, rz]} castShadow>
            <boxGeometry args={[0.064, 0.052, 0.068]} />
            <meshStandardMaterial color={color} roughness={roughness} />
          </mesh>
        ))}
      </group>
    );
  }

  return (
    <group ref={rootRef} position={position} scale={scale}>
      {/* HERO: TOASTED BURGER BUN WITH 3D SESAME SEEDS */}
      {def.shape === 'bun' && (
        <group>
          <mesh position={[0, 0.028, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.165, 0.155, 0.055, 22]} />
            <meshStandardMaterial map={tex.bunMap} bumpMap={tex.bunBump} bumpScale={0.01} roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.062, 0]} castShadow>
            <sphereGeometry args={[0.162, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial map={tex.bunMap} bumpMap={tex.bunBump} bumpScale={0.012} roughness={0.62} />
          </mesh>
          {/* Real 3D sesame seeds */}
          {SESAME_SEEDS.map(([x, y, z, rotY], i) => (
            <mesh key={i} position={[x, y, z]} rotation={[0.15, rotY, 0.1]} scale={[1.35, 0.5, 0.7]}>
              <sphereGeometry args={[0.011, 6, 5]} />
              <meshStandardMaterial color="#fff3d1" roughness={0.45} />
            </mesh>
          ))}
        </group>
      )}

      {/* HERO: SEARED GRILL-MARK PATTY / CHICKEN FILLET */}
      {def.shape === 'patty' && (
        <mesh position={[0, 0.038, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.155, 0.152, 0.068, 22]} />
          <meshStandardMaterial
            map={item.id === 'patty' ? tex.pattyMap : undefined}
            bumpMap={tex.pattyBump}
            bumpScale={0.02}
            color={color}
            roughness={item.state === 'burnt' ? 0.94 : item.state === 'cooked' ? 0.34 : 0.62}
          />
        </mesh>
      )}

      {/* HERO: MELTING GLOSSY CHEESE SLICE WITH DROOPING CORNERS */}
      {def.shape === 'cheese' && (
        <group>
          <mesh position={[0, 0.018, 0]} rotation={[0, 0.4, 0]} castShadow>
            <boxGeometry args={[0.255, 0.022, 0.255]} />
            <meshStandardMaterial map={tex.cheeseMap} color={color} roughness={0.26} metalness={0.04} />
          </mesh>
          {/* Drooping melted edge corners */}
          {[
            [0.12, 0.004, 0.06, 0.35],
            [-0.11, 0.004, -0.08, -0.32],
          ].map(([x, y, z, rx], i) => (
            <mesh key={i} position={[x, y, z]} rotation={[rx, 0.4, rx]}>
              <boxGeometry args={[0.075, 0.016, 0.075]} />
              <meshStandardMaterial map={tex.cheeseMap} color={color} roughness={0.24} />
            </mesh>
          ))}
        </group>
      )}

      {def.shape === 'bread' && (
        <mesh position={[0, 0.036, 0]} castShadow>
          <boxGeometry args={[0.24, 0.06, 0.22]} />
          <meshStandardMaterial
            map={tex.bunMap}
            bumpMap={tex.bunBump}
            bumpScale={0.01}
            color={color}
            roughness={0.78}
          />
        </mesh>
      )}

      {def.shape === 'flatbread' && (
        <mesh position={[0, 0.028, 0]} castShadow>
          <cylinderGeometry args={[0.22, 0.225, 0.042, 24]} />
          <meshStandardMaterial
            map={tex.dosaMap}
            bumpMap={tex.dosaBump}
            bumpScale={0.015}
            color={color}
            roughness={0.65}
          />
        </mesh>
      )}

      {def.shape === 'leaf' && (
        <group position={[0, 0.035, 0]}>
          <mesh position={[-0.04, 0, 0]} rotation={[0.2, 0.4, 0.3]} scale={[1.2, 0.35, 0.9]} castShadow>
            <sphereGeometry args={[0.115, 10, 8]} />
            <meshStandardMaterial color={color} roughness={roughness} />
          </mesh>
          <mesh position={[0.05, 0.01, 0.03]} rotation={[-0.2, -0.5, -0.2]} scale={[1.15, 0.32, 0.9]} castShadow>
            <sphereGeometry args={[0.11, 10, 8]} />
            <meshStandardMaterial color={color} roughness={roughness} />
          </mesh>
        </group>
      )}

      {def.shape === 'sphere' && (
        <mesh position={[0, 0.1, 0]} castShadow>
          <sphereGeometry args={[0.105, 16, 14]} />
          <meshStandardMaterial color={color} roughness={roughness} />
        </mesh>
      )}

      {def.shape === 'stick' && (
        <mesh position={[0, 0.072, 0]} rotation={[0.15, 0.4, Math.PI / 2.2]} castShadow>
          <capsuleGeometry args={[0.072, 0.13, 8, 14]} />
          <meshStandardMaterial color={color} roughness={roughness} />
        </mesh>
      )}

      {def.shape === 'wedge' && (
        <mesh position={[0, 0.08, 0]} rotation={[0.2, 0.2, 0.4]} castShadow>
          <sphereGeometry args={[0.095, 14, 12]} />
          <meshStandardMaterial color={color} roughness={roughness} />
        </mesh>
      )}

      {def.shape === 'egg' && (
        <mesh position={[0, 0.082, 0]} scale={[0.88, 1.18, 0.88]} castShadow>
          <sphereGeometry args={[0.078, 16, 14]} />
          <meshStandardMaterial color={color} roughness={0.28} />
        </mesh>
      )}

      {def.shape === 'bottle' && (
        <group>
          <mesh position={[0, 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.068, 0.078, 0.22, 16]} />
            <meshStandardMaterial color={color} roughness={0.2} metalness={0.08} />
          </mesh>
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.032, 0.045, 0.06, 14]} />
            <meshStandardMaterial color={def.accentColor ?? '#ffffff'} roughness={0.3} />
          </mesh>
        </group>
      )}

      {def.shape === 'bag' && (
        <group>
          <mesh position={[0, 0.11, 0]} castShadow>
            <boxGeometry args={[0.17, 0.2, 0.11]} />
            <meshStandardMaterial color={color} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.12, 0.058]}>
            <boxGeometry args={[0.11, 0.09, 0.01]} />
            <meshStandardMaterial color={def.accentColor ?? '#d97706'} />
          </mesh>
        </group>
      )}

      {def.shape === 'cube' && (
        <group>
          <mesh position={[-0.05, 0.05, -0.04]} castShadow>
            <boxGeometry args={[0.088, 0.088, 0.088]} />
            <meshStandardMaterial color={color} roughness={roughness} />
          </mesh>
          <mesh position={[0.055, 0.05, 0.04]} rotation={[0, 0.4, 0]} castShadow>
            <boxGeometry args={[0.085, 0.085, 0.085]} />
            <meshStandardMaterial color={color} roughness={roughness} />
          </mesh>
        </group>
      )}

      {def.shape === 'bowl' && (
        <group>
          <mesh position={[0, 0.06, 0]} castShadow>
            <cylinderGeometry args={[0.145, 0.105, 0.11, 18]} />
            <meshStandardMaterial color="#f8f3ea" roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.115, 0]}>
            <cylinderGeometry args={[0.13, 0.13, 0.02, 18]} />
            <meshStandardMaterial color={color} roughness={0.25} />
          </mesh>
        </group>
      )}

      {def.shape === 'scoop' && (
        <mesh position={[0, 0.1, 0]} castShadow>
          <sphereGeometry args={[0.115, 18, 14]} />
          <meshStandardMaterial color={color} roughness={0.55} />
        </mesh>
      )}

      {(def.shape === 'cake' || def.shape === 'cup') && (
        <mesh position={[0, 0.09, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.12, 0.14, 18]} />
          <meshStandardMaterial map={def.shape === 'cake' ? tex.cakeMap : undefined} color={color} roughness={0.5} />
        </mesh>
      )}
    </group>
  );
};

interface PlatedDishMeshProps {
  items: IngredientItem[];
  vessel?: VesselType;
  position?: [number, number, number];
  scale?: number;
  recipeId?: string;
}

export const PlatedDishMesh: React.FC<PlatedDishMeshProps> = ({
  items,
  vessel = 'plate',
  position = [0, 0, 0],
  scale = 1,
}) => {
  const isBurgerStack =
    items.some((x) => x.id === 'bun') && items.some((x) => x.id === 'patty' || x.id === 'chicken_fillet');

  return (
    <group position={position} scale={scale}>
      {/* Polished porcelain plate with double rim accent */}
      {vessel === 'plate' && (
        <group>
          <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.31, 0.22, 0.04, 30]} />
            <meshStandardMaterial color="#fffdf8" roughness={0.16} metalness={0.05} />
          </mesh>
          <mesh position={[0, 0.041, 0]}>
            <torusGeometry args={[0.265, 0.009, 8, 30]} />
            <meshStandardMaterial color="#e87a4a" roughness={0.3} />
          </mesh>
        </group>
      )}

      {/* Ceramic bowl */}
      {vessel === 'bowl' && (
        <group>
          <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.255, 0.145, 0.17, 26]} />
            <meshStandardMaterial color="#fffaf2" roughness={0.18} metalness={0.05} />
          </mesh>
          <mesh position={[0, 0.176, 0]}>
            <torusGeometry args={[0.245, 0.012, 8, 28]} />
            <meshStandardMaterial color="#2ec4a6" roughness={0.28} />
          </mesh>
          {/* Rich sauce / broth pool */}
          {items.length > 0 && (
            <mesh position={[0, 0.15, 0]}>
              <cylinderGeometry args={[0.21, 0.21, 0.02, 24]} />
              <meshStandardMaterial
                color={
                  items.some((x) => x.id === 'tomato_sauce' || x.id === 'spices')
                    ? '#d9482e'
                    : items.some((x) => x.id === 'cheese')
                      ? '#f7c548'
                      : '#f2e0be'
                }
                roughness={0.16}
                metalness={0.08}
              />
            </mesh>
          )}
        </group>
      )}

      {/* Porcelain tea/coffee cup with handle & saucer OR transparent drink glass */}
      {(vessel === 'cup' || vessel === 'tall_glass') && (
        <group>
          {/* Saucer for hot drinks */}
          {vessel === 'cup' && (
            <mesh position={[0, 0.018, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.17, 0.13, 0.028, 22]} />
              <meshStandardMaterial color="#fffdf7" roughness={0.18} />
            </mesh>
          )}
          {/* Cup/glass body */}
          <mesh position={[0, vessel === 'cup' ? 0.13 : 0.165, 0]} castShadow>
            <cylinderGeometry
              args={[
                vessel === 'cup' ? 0.112 : 0.098,
                vessel === 'cup' ? 0.088 : 0.075,
                vessel === 'cup' ? 0.2 : 0.3,
                22,
              ]}
            />
            <meshPhysicalMaterial
              color={vessel === 'cup' ? '#fffaf2' : '#e6f7ff'}
              transparent={vessel === 'tall_glass'}
              opacity={vessel === 'tall_glass' ? 0.42 : 1}
              roughness={vessel === 'tall_glass' ? 0.06 : 0.16}
              metalness={0.04}
              reflectivity={0.9}
              clearcoat={1}
              clearcoatRoughness={0.08}
            />
          </mesh>
          {/* Cup handle */}
          {vessel === 'cup' && (
            <mesh position={[0.112, 0.13, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <torusGeometry args={[0.056, 0.016, 8, 16, Math.PI]} />
              <meshStandardMaterial color="#fffaf2" roughness={0.18} />
            </mesh>
          )}
          {/* Realistic glossy liquid surface */}
          {items.length > 0 && (
            <mesh position={[0, vessel === 'cup' ? 0.215 : 0.22, 0]}>
              <cylinderGeometry
                args={[
                  vessel === 'cup' ? 0.098 : 0.084,
                  vessel === 'cup' ? 0.095 : 0.068,
                  vessel === 'cup' ? 0.025 : 0.2,
                  20,
                ]}
              />
              <meshPhysicalMaterial
                color={
                  items.some((x) => x.id === 'coffee_powder')
                    ? '#4d2d1a'
                    : items.some((x) => x.id === 'tea_leaves')
                      ? '#a85f2c'
                      : items.some((x) => x.id === 'strawberry')
                        ? '#f07394'
                        : items.some((x) => x.id === 'chocolate_syrup')
                          ? '#5c3320'
                          : items.some((x) => x.id === 'orange')
                            ? '#ff8c1a'
                            : '#ffe047'
                }
                roughness={0.06}
                clearcoat={1}
                clearcoatRoughness={0.05}
              />
            </mesh>
          )}
          {/* Cute straw for cold drinks */}
          {vessel === 'tall_glass' && items.length > 0 && (
            <mesh position={[0.03, 0.28, 0]} rotation={[0, 0, -0.18]}>
              <cylinderGeometry args={[0.01, 0.01, 0.26, 8]} />
              <meshStandardMaterial color="#ff595e" roughness={0.4} />
            </mesh>
          )}
        </group>
      )}

      {/* Layered Hero Burger presentation when bun + patty are both present */}
      {isBurgerStack ? (
        <group position={[0, 0.045, 0]}>
          {/* Bottom toasted bun */}
          <mesh position={[0, 0.024, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.165, 0.155, 0.048, 22]} />
            <meshStandardMaterial color="#dba04b" roughness={0.68} />
          </mesh>
          {items
            .filter((x) => x.id !== 'bun')
            .map((it, idx) => (
              <IngredientMesh
                key={it.uid}
                item={it}
                position={[0, 0.048 + idx * 0.044, 0]}
                scale={0.95}
              />
            ))}
          {/* Top toasted crown bun with sesame seeds */}
          <IngredientMesh
            item={items.find((x) => x.id === 'bun')!}
            position={[0, 0.048 + items.filter((x) => x.id !== 'bun').length * 0.044, 0]}
            scale={0.96}
          />
        </group>
      ) : (
        vessel !== 'cup' &&
        vessel !== 'tall_glass' &&
        items.map((it, idx) => (
          <IngredientMesh
            key={it.uid}
            item={it}
            position={[
              Math.sin(idx * 2.1) * 0.028,
              (vessel === 'bowl' ? 0.115 : 0.042) + idx * 0.048,
              Math.cos(idx * 2.1) * 0.028,
            ]}
            scale={0.88}
          />
        ))
      )}
    </group>
  );
};
