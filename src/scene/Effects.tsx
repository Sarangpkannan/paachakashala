import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface SteamProps {
  position: [number, number, number];
  active?: boolean;
  dark?: boolean;
  intensity?: number;
}

export const SteamPlume: React.FC<SteamProps> = ({
  position,
  active = true,
  dark = false,
  intensity = 1,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const puffs = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        phase: i * 0.9,
        xOff: Math.sin(i * 2.4) * 0.08,
        zOff: Math.cos(i * 1.9) * 0.08,
      })),
    []
  );

  useFrame(({ clock }) => {
    if (!groupRef.current || !active) return;
    const t = clock.getElapsedTime();
    groupRef.current.children.forEach((child, i) => {
      const p = puffs[i];
      const life = ((t * (0.68 + intensity * 0.22) + p.phase) % 1.5) / 1.5;
      child.position.set(
        p.xOff + Math.sin(t * 2 + p.phase) * 0.055,
        life * 0.85,
        p.zOff + Math.cos(t * 1.8 + p.phase) * 0.055
      );
      const s = (0.35 + life * 1.1) * (dark ? 1.25 : 0.85);
      child.scale.setScalar(s);
      const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
      mat.opacity = Math.sin(life * Math.PI) * (dark ? 0.58 : 0.3);
    });
  });

  if (!active) return null;

  return (
    <group ref={groupRef} position={position}>
      {puffs.map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.07, 8, 8]} />
          <meshStandardMaterial
            color={dark ? '#28201b' : '#ffffff'}
            transparent
            opacity={0.25}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Tiny jumping golden oil droplets sizzling over an active frying pan.
 */
export const SizzleSparks: React.FC<{ position: [number, number, number]; active: boolean }> = ({
  position,
  active,
}) => {
  const ref = useRef<THREE.Group>(null);
  const sparks = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        angle: (i / 6) * Math.PI * 2,
        r: 0.05 + (i % 3) * 0.055,
        phase: i * 0.43,
      })),
    []
  );

  useFrame(({ clock }) => {
    if (!ref.current || !active) return;
    const t = clock.getElapsedTime();
    ref.current.children.forEach((child, i) => {
      const sp = sparks[i];
      const life = ((t * 3.1 + sp.phase) % 1);
      const hop = Math.sin(life * Math.PI) * 0.14;
      child.position.set(Math.cos(sp.angle + t) * sp.r, hop, Math.sin(sp.angle + t) * sp.r);
      child.scale.setScalar(Math.max(0.01, (1 - life) * 1.1));
    });
  });

  if (!active) return null;
  return (
    <group ref={ref} position={position}>
      {sparks.map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.012, 5, 5]} />
          <meshStandardMaterial color="#ffd56b" emissive="#ffb703" emissiveIntensity={1.6} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Rising bubbling rings inside active boiling pots.
 */
export const BoilingBubbles: React.FC<{ position: [number, number, number]; active: boolean }> = ({
  position,
  active,
}) => {
  const ref = useRef<THREE.Group>(null);
  const bubbles = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => ({
        x: Math.sin(i * 2.1) * 0.14,
        z: Math.cos(i * 1.7) * 0.14,
        phase: i * 0.35,
      })),
    []
  );

  useFrame(({ clock }) => {
    if (!ref.current || !active) return;
    const t = clock.getElapsedTime();
    ref.current.children.forEach((child, i) => {
      const b = bubbles[i];
      const life = (t * 2.2 + b.phase) % 1;
      child.position.set(b.x, life * 0.055, b.z);
      const s = 0.4 + Math.sin(life * Math.PI) * 0.85;
      child.scale.setScalar(s);
    });
  });

  if (!active) return null;
  return (
    <group ref={ref} position={position}>
      {bubbles.map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.022, 8, 8]} />
          <meshStandardMaterial color="#fff9eb" transparent opacity={0.72} roughness={0.1} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Crisp burst of particles triggered on each knife chop.
 */
export const ChopBurst: React.FC<{
  position: [number, number, number];
  tick: number;
  color?: string;
}> = ({ position, tick, color = '#74d65a' }) => {
  const ref = useRef<THREE.Group>(null);
  const lastTick = useRef(0);
  const lifeRef = useRef(0);
  const dirs = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        vx: Math.cos((i / 7) * Math.PI * 2) * (0.28 + (i % 2) * 0.14),
        vz: Math.sin((i / 7) * Math.PI * 2) * (0.28 + (i % 3) * 0.12),
        vy: 0.45 + (i % 2) * 0.25,
      })),
    []
  );

  useFrame((_, dt) => {
    if (!ref.current) return;
    if (tick !== lastTick.current) {
      lastTick.current = tick;
      lifeRef.current = 1;
    }
    if (lifeRef.current <= 0) {
      ref.current.visible = false;
      return;
    }
    ref.current.visible = true;
    lifeRef.current = Math.max(0, lifeRef.current - dt * 2.8);
    const e = 1 - lifeRef.current;
    ref.current.children.forEach((child, i) => {
      const d = dirs[i];
      child.position.set(d.vx * e, d.vy * e - 0.65 * e * e, d.vz * e);
      child.scale.setScalar(lifeRef.current);
      child.rotation.x += dt * 8;
    });
  });

  return (
    <group ref={ref} position={position} visible={false}>
      {dirs.map((_, i) => (
        <mesh key={i}>
          <boxGeometry args={[0.025, 0.025, 0.025]} />
          <meshStandardMaterial color={color} roughness={0.45} />
        </mesh>
      ))}
    </group>
  );
};

export const AmbientParticles: React.FC = () => {
  const ref = useRef<THREE.Group>(null);
  const motes = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        x: Math.sin(i * 12.7) * 4.5,
        y: 1.55 + (i % 5) * 0.5,
        z: Math.cos(i * 9.3) * 3.8,
        speed: 0.4 + (i % 4) * 0.16,
        phase: i * 0.9,
        color: i % 3 === 0 ? '#ffd04d' : i % 3 === 1 ? '#fff4d4' : '#ff9f68',
      })),
    []
  );

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.children.forEach((child, i) => {
      const m = motes[i];
      child.position.y = m.y + Math.sin(t * m.speed + m.phase) * 0.18;
      child.position.x = m.x + Math.cos(t * 0.3 + m.phase) * 0.12;
      child.rotation.y = t * 0.6 + m.phase;
    });
  });

  return (
    <group ref={ref}>
      {motes.map((m, i) => (
        <mesh key={i} position={[m.x, m.y, m.z]}>
          <octahedronGeometry args={[0.028, 0]} />
          <meshStandardMaterial
            color={m.color}
            emissive={m.color}
            emissiveIntensity={0.6}
            transparent
            opacity={0.55}
          />
        </mesh>
      ))}
    </group>
  );
};

export const BurnerFlame: React.FC<{
  position: [number, number, number];
  heat: 'low' | 'medium' | 'high';
  active: boolean;
}> = ({ position, heat, active }) => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current || !active) return;
    const pulse = 0.94 + Math.sin(clock.getElapsedTime() * 18) * 0.08;
    const size = heat === 'low' ? 0.72 : heat === 'medium' ? 0.95 : 1.18;
    ref.current.scale.set(size * pulse, pulse, size * pulse);
  });

  if (!active) return null;
  const color = heat === 'low' ? '#48b0ff' : heat === 'medium' ? '#ff9922' : '#ff4726';
  return (
    <mesh ref={ref} position={position} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.2, 0.028, 8, 22]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.2} />
    </mesh>
  );
};
