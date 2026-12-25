import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { IngredientItem, VesselType } from '../types/game';
import { PlatedDishMesh } from '../scene/IngredientMesh';
import { SteamPlume } from '../scene/Effects';

interface ShowcaseProps {
  items: IngredientItem[];
  vessel: VesselType;
  isHot?: boolean;
}

const TurntableDish: React.FC<ShowcaseProps> = ({ items, vessel, isHot = true }) => {
  const groupRef = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += dt * 0.65;
    }
  });
  return (
    <group ref={groupRef} position={[0, -0.05, 0]}>
      <PlatedDishMesh items={items} vessel={vessel} scale={1.38} />
      {isHot && <SteamPlume position={[0, 0.28, 0]} active intensity={0.8} />}
    </group>
  );
};

/**
 * Food-photography style close-up 3D turntable displayed when a dish is completed!
 */
export const DishShowcase3D: React.FC<ShowcaseProps> = ({ items, vessel, isHot = true }) => {
  return (
    <div
      style={{
        width: '100%',
        height: 190,
        borderRadius: 18,
        overflow: 'hidden',
        background: 'radial-gradient(circle at 50% 35%, #fff8eb 0%, #f0cfa0 100%)',
        boxShadow: 'inset 0 2px 14px rgba(120,68,28,0.16)',
        marginBottom: 10,
      }}
    >
      <Canvas
        camera={{ position: [0.65, 0.72, 0.92], fov: 36 }}
        dpr={[1, 2]}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
      >
        <ambientLight intensity={0.65} color="#fff7e8" />
        <directionalLight position={[2.5, 4, 2.5]} intensity={1.5} color="#fff1d6" castShadow />
        <directionalLight position={[-2.5, 2, -2]} intensity={0.55} color="#ffd8a8" />
        <Environment resolution={128} frames={1}>
          <Lightformer form="circle" intensity={2.2} position={[0, 3, 2]} scale={3} color="#fff5e0" />
          <Lightformer form="rect" intensity={1.4} position={[-3, 2, -1]} scale={[4, 2, 1]} color="#ffe2b8" />
        </Environment>
        <TurntableDish items={items} vessel={vessel} isHot={isHot} />
        <ContactShadows position={[0, -0.06, 0]} opacity={0.45} scale={2.4} blur={2.4} far={1.5} />
      </Canvas>
    </div>
  );
};
