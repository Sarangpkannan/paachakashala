import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GuidanceStep } from '../types/game';

interface Guidance3DProps {
  guidance: GuidanceStep | null;
  enabled: boolean;
  pulseTick: number;
  playerPosRef: React.MutableRefObject<{ x: number; z: number; y: number }>;
}

const TONE_COLOR: Record<GuidanceStep['tone'], string> = {
  normal: '#ffd04d',
  cook: '#ff7b29',
  ready: '#22c55e',
  warning: '#ef4444',
};

/**
 * 3D floating rotating arrow, pulsing beacon pillar, glowing floor ring,
 * and animated floor path dots guiding the player to the exact next cooking object.
 */
export const Guidance3D: React.FC<Guidance3DProps> = ({
  guidance,
  enabled,
  pulseTick,
  playerPosRef,
}) => {
  const arrowRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const dotsRef = useRef<THREE.Group>(null);
  const lastPulseRef = useRef(0);
  const boostRef = useRef(0);

  const dots = useMemo(() => Array.from({ length: 7 }, (_, i) => i), []);

  useFrame(({ clock }, dt) => {
    if (!enabled || !guidance) return;
    const t = clock.getElapsedTime();

    if (pulseTick !== lastPulseRef.current) {
      lastPulseRef.current = pulseTick;
      boostRef.current = 1;
    }
    boostRef.current = Math.max(0, boostRef.current - dt * 1.8);

    const [tx, ty, tz] = guidance.targetPos;
    const boostScale = 1 + boostRef.current * 0.35;

    // Floating rotating bouncing arrow above target
    if (arrowRef.current) {
      const bob = Math.sin(t * 4.5) * 0.14;
      arrowRef.current.position.set(tx, Math.max(1.75, ty + 0.92) + bob, tz);
      arrowRef.current.rotation.y = t * 2.1;
      arrowRef.current.scale.setScalar(boostScale);
    }

    // Pulsing floor / station ring highlight
    if (ringRef.current) {
      const s = (1 + Math.sin(t * 6) * 0.12) * boostScale;
      ringRef.current.position.set(tx, Math.max(0.06, ty - 0.04), tz);
      ringRef.current.scale.set(s, s, 1);
    }

    // Animated breadcrumb dots along floor from player -> target
    if (dotsRef.current) {
      const px = playerPosRef.current.x;
      const pz = playerPosRef.current.z;
      const dx = tx - px;
      const dz = tz - pz;
      const dist = Math.hypot(dx, dz);
      const showDots = dist > 1.8;

      dotsRef.current.visible = showDots;
      if (showDots) {
        dotsRef.current.children.forEach((child, idx) => {
          const frac = ((idx / dots.length) + t * 0.45) % 1;
          // Keep dots cleanly between feet and counter front edge
          const clamped = 0.16 + frac * 0.68;
          child.position.set(px + dx * clamped, 0.08 + Math.sin(t * 5 + idx) * 0.03, pz + dz * clamped);
          const s = Math.sin(frac * Math.PI) * 1.15;
          child.scale.setScalar(Math.max(0.01, s));
        });
      }
    }
  });

  if (!enabled || !guidance) return null;
  const color = TONE_COLOR[guidance.tone];

  return (
    <group>
      {/* Floating downward 3D arrow */}
      <group ref={arrowRef} position={[guidance.targetPos[0], 2.2, guidance.targetPos[2]]}>
        {/* Arrow shaft */}
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.075, 0.075, 0.34, 10]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.5} />
        </mesh>
        {/* Arrow head cone */}
        <mesh position={[0, 0, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.21, 0.34, 12]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.7} />
        </mesh>
      </group>

      {/* Glowing pulsing halo ring around target */}
      <mesh
        ref={ringRef}
        position={[guidance.targetPos[0], Math.max(0.06, guidance.targetPos[1] - 0.04), guidance.targetPos[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.42, 0.56, 28]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.6}
          transparent
          opacity={0.78}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Subtle translucent guide beacon beam */}
      <mesh position={[guidance.targetPos[0], 1.1, guidance.targetPos[2]]}>
        <cylinderGeometry args={[0.14, 0.34, 1.85, 14, 1, true]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.8}
          transparent
          opacity={0.13}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Animated floor path dots */}
      <group ref={dotsRef}>
        {dots.map((i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.065, 8, 8]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.3} transparent opacity={0.85} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
