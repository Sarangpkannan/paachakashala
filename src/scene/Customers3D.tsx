import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { CustomerOrder } from '../types/game';
import { getRecipe } from '../data/recipes';

interface CustomerAvatarProps {
  customer: CustomerOrder;
  onInteract: (slotIndex: number) => void;
}

const CustomerAvatar: React.FC<CustomerAvatarProps> = ({ customer, onInteract }) => {
  const groupRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    let bob = 0;
    if (customer.state === 'entering' || customer.state === 'leaving_happy' || customer.state === 'leaving_angry') {
      bob = Math.abs(Math.sin(t * 9)) * 0.08;
    } else if (customer.mood === 'celebrating') {
      bob = Math.abs(Math.sin(t * 11)) * 0.24;
    } else if (customer.mood === 'impatient') {
      bob = Math.abs(Math.sin(t * 6)) * 0.03;
    } else if (customer.mood === 'angry') {
      bob = Math.sin(t * 22) * 0.02;
    }
    groupRef.current.position.set(customer.posX, bob, customer.posZ);

    // Expressive arm motion
    if (leftArmRef.current && rightArmRef.current) {
      if (customer.mood === 'celebrating') {
        leftArmRef.current.rotation.z = 2.4 + Math.sin(t * 12) * 0.2;
        rightArmRef.current.rotation.z = -2.4 - Math.sin(t * 12) * 0.2;
      } else if (customer.mood === 'angry') {
        leftArmRef.current.rotation.z = 1.1 + Math.sin(t * 14) * 0.25;
        rightArmRef.current.rotation.z = -1.1 - Math.sin(t * 14) * 0.25;
      } else if (customer.mood === 'impatient') {
        leftArmRef.current.rotation.z = 0.25;
        rightArmRef.current.rotation.z = -0.25 - Math.sin(t * 6) * 0.12;
      } else {
        leftArmRef.current.rotation.z = 0.2;
        rightArmRef.current.rotation.z = -0.2;
      }
    }
  });

  const recipe = getRecipe(customer.recipeId);
  const patiencePct = Math.max(0, Math.min(100, (customer.patience / customer.maxPatience) * 100));
  const barColor = patiencePct > 55 ? '#22c55e' : patiencePct > 28 ? '#f59e0b' : '#ef4444';
  const faceTint = customer.mood === 'angry' ? '#ff9d94' : customer.skinColor;
  const mouthRot =
    customer.mood === 'happy' || customer.mood === 'celebrating'
      ? Math.PI
      : customer.mood === 'neutral'
        ? 0
        : 0;
  const showSmile = customer.mood === 'happy' || customer.mood === 'celebrating';
  const showFrown = customer.mood === 'impatient' || customer.mood === 'angry';

  return (
    <group
      ref={groupRef}
      position={[customer.posX, 0, customer.posZ]}
      rotation={[0, Math.PI, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onInteract(customer.slotIndex);
      }}
    >
      {/* Legs */}
      <mesh position={[-0.14, 0.36, 0]} castShadow>
        <capsuleGeometry args={[0.1, 0.38, 6, 10]} />
        <meshStandardMaterial color="#344054" roughness={0.7} />
      </mesh>
      <mesh position={[0.14, 0.36, 0]} castShadow>
        <capsuleGeometry args={[0.1, 0.38, 6, 10]} />
        <meshStandardMaterial color="#344054" roughness={0.7} />
      </mesh>

      {/* Torso */}
      <mesh position={[0, 1.02, 0]} castShadow>
        <capsuleGeometry args={[0.26, 0.44, 8, 12]} />
        <meshStandardMaterial color={customer.shirtColor} roughness={0.62} />
      </mesh>

      {/* Arms */}
      <mesh ref={leftArmRef} position={[-0.36, 1.08, 0]} castShadow>
        <capsuleGeometry args={[0.085, 0.34, 6, 10]} />
        <meshStandardMaterial color={customer.shirtColor} roughness={0.65} />
      </mesh>
      <mesh ref={rightArmRef} position={[0.36, 1.08, 0]} castShadow>
        <capsuleGeometry args={[0.085, 0.34, 6, 10]} />
        <meshStandardMaterial color={customer.shirtColor} roughness={0.65} />
      </mesh>

      {/* Head */}
      <group position={[0, 1.62, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.27, 16, 16]} />
          <meshStandardMaterial color={faceTint} roughness={0.55} />
        </mesh>

        {/* Hair / Hat */}
        {customer.accessory === 'chef' ? (
          <group position={[0, 0.22, 0]}>
            <mesh>
              <cylinderGeometry args={[0.24, 0.22, 0.14, 14]} />
              <meshStandardMaterial color="#ffffff" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.14, 0]}>
              <sphereGeometry args={[0.26, 12, 10]} />
              <meshStandardMaterial color="#ffffff" roughness={0.5} />
            </mesh>
          </group>
        ) : customer.accessory === 'cap' ? (
          <group position={[0, 0.16, 0]}>
            <mesh>
              <sphereGeometry args={[0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color={customer.hatColor ?? '#ff595e'} />
            </mesh>
            <mesh position={[0, 0, 0.24]}>
              <boxGeometry args={[0.34, 0.04, 0.22]} />
              <meshStandardMaterial color={customer.hatColor ?? '#ff595e'} />
            </mesh>
          </group>
        ) : customer.accessory === 'beanie' ? (
          <mesh position={[0, 0.15, 0]}>
            <sphereGeometry args={[0.265, 14, 10, 0, Math.PI * 2, 0, Math.PI / 1.85]} />
            <meshStandardMaterial color={customer.hatColor ?? '#6a4c93'} roughness={0.85} />
          </mesh>
        ) : (
          <mesh position={[0, 0.12, -0.04]}>
            <sphereGeometry args={[0.265, 14, 10, 0, Math.PI * 2, 0, Math.PI / 1.8]} />
            <meshStandardMaterial color={customer.hairColor} roughness={0.75} />
          </mesh>
        )}

        {/* Eyes */}
        <mesh position={[-0.09, 0.03, 0.23]}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshStandardMaterial color="#1f1712" />
        </mesh>
        <mesh position={[0.09, 0.03, 0.23]}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshStandardMaterial color="#1f1712" />
        </mesh>

        {/* Glasses accessory */}
        {customer.accessory === 'glasses' && (
          <group position={[0, 0.03, 0.245]}>
            <mesh position={[-0.09, 0, 0]}>
              <torusGeometry args={[0.055, 0.012, 6, 14]} />
              <meshStandardMaterial color="#2c1e16" />
            </mesh>
            <mesh position={[0.09, 0, 0]}>
              <torusGeometry args={[0.055, 0.012, 6, 14]} />
              <meshStandardMaterial color="#2c1e16" />
            </mesh>
          </group>
        )}

        {/* Expressive eyebrows */}
        {(customer.mood === 'angry' || customer.mood === 'impatient') && (
          <>
            <mesh position={[-0.09, 0.11, 0.24]} rotation={[0, 0, -0.35]}>
              <boxGeometry args={[0.09, 0.022, 0.02]} />
              <meshStandardMaterial color="#2c1e16" />
            </mesh>
            <mesh position={[0.09, 0.11, 0.24]} rotation={[0, 0, 0.35]}>
              <boxGeometry args={[0.09, 0.022, 0.02]} />
              <meshStandardMaterial color="#2c1e16" />
            </mesh>
          </>
        )}

        {/* Mouth */}
        {showSmile && (
          <mesh position={[0, -0.07, 0.235]} rotation={[0, 0, mouthRot]}>
            <torusGeometry args={[0.065, 0.016, 6, 12, Math.PI]} />
            <meshStandardMaterial color="#2c1e16" />
          </mesh>
        )}
        {showFrown && (
          <mesh position={[0, -0.11, 0.235]}>
            <torusGeometry args={[0.06, 0.016, 6, 12, Math.PI]} />
            <meshStandardMaterial color="#2c1e16" />
          </mesh>
        )}
        {!showSmile && !showFrown && (
          <mesh position={[0, -0.09, 0.24]}>
            <boxGeometry args={[0.09, 0.018, 0.02]} />
            <meshStandardMaterial color="#2c1e16" />
          </mesh>
        )}
      </group>

      {/* Floating Order Bubble */}
      <Html position={[0, 2.45, 0]} center distanceFactor={8} style={{ pointerEvents: 'none' }}>
        <div
          style={{
            background: 'rgba(255,250,240,0.96)',
            border: `2.5px solid ${customer.mood === 'angry' ? '#ef4444' : customer.mood === 'celebrating' ? '#22c55e' : '#ff9f1c'}`,
            borderRadius: 14,
            padding: '5px 10px',
            minWidth: 112,
            textAlign: 'center',
            boxShadow: '0 6px 18px rgba(0,0,0,0.22)',
            fontFamily: 'Fredoka, sans-serif',
            color: '#2c1e16',
          }}
        >
          {customer.reactionText ? (
            <div style={{ fontSize: 13, fontWeight: 700, color: customer.mood === 'celebrating' ? '#16a34a' : '#dc2626' }}>
              {customer.reactionText}
            </div>
          ) : (
            <>
              <div style={{ fontSize: 11, opacity: 0.72, fontWeight: 700 }}>{customer.name}</div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{recipe?.name ?? 'Order'}</div>
              <div
                style={{
                  width: '100%',
                  height: 6,
                  borderRadius: 99,
                  background: 'rgba(0,0,0,0.12)',
                  marginTop: 4,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${patiencePct}%`,
                    height: '100%',
                    background: barColor,
                    borderRadius: 99,
                  }}
                />
              </div>
            </>
          )}
        </div>
      </Html>
    </group>
  );
};

interface Customers3DProps {
  customers: CustomerOrder[];
  onInteractCustomer: (slotIndex: number) => void;
}

export const Customers3D: React.FC<Customers3DProps> = ({ customers, onInteractCustomer }) => {
  return (
    <group>
      {customers.map((c) => (
        <CustomerAvatar key={c.id} customer={c} onInteract={onInteractCustomer} />
      ))}
    </group>
  );
};
