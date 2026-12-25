export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface InteractableTarget {
  id: string;
  label: string;
  pos: [number, number, number];
  radius: number;
  kind: 'storage' | 'station' | 'customer';
  slotIndex?: number;
}

export const ROOM = {
  minX: -6.0,
  maxX: 6.0,
  minZ: -5.0,
  maxZ: 4.5,
  playerRadius: 0.38,
  eyeHeight: 1.62,
};

// Solid collision obstacles matching rendered counters & appliances
export const COLLIDERS: AABB[] = [
  // Back wall counter line (sink, chop, stove, oven)
  { minX: -6.2, maxX: 6.2, minZ: -5.2, maxZ: -3.85 },
  // Left wall (fridge, veg basket, pantry)
  { minX: -6.2, maxX: -4.85, minZ: -5.2, maxZ: 4.8 },
  // Right wall (mixing, blender, trash)
  { minX: 4.85, maxX: 6.2, minZ: -5.2, maxZ: 4.8 },
  // Center plating island
  { minX: -1.65, maxX: 1.65, minZ: -0.95, maxZ: 0.25 },
  // Front restaurant serving pass counter
  { minX: -4.9, maxX: 4.9, minZ: 3.35, maxZ: 4.45 },
];

export const INTERACTABLES: InteractableTarget[] = [
  // Left storage
  { id: 'fridge', label: 'Refrigerator (Meats, Dairy, Eggs)', pos: [-5.35, 1.3, -2.5], radius: 1.15, kind: 'storage' },
  { id: 'veg_basket', label: 'Vegetable Basket', pos: [-5.35, 1.0, 0.2], radius: 1.0, kind: 'storage' },
  { id: 'pantry', label: 'Dry Pantry Shelves', pos: [-5.35, 1.2, 2.55], radius: 1.15, kind: 'storage' },

  // Back wall prep & cook line
  { id: 'sink', label: 'Wash Sink', pos: [-3.4, 0.95, -4.35], radius: 0.95, kind: 'station' },
  { id: 'chop', label: 'Chopping Board', pos: [-1.3, 0.95, -4.35], radius: 0.9, kind: 'station' },
  { id: 'pan_1', label: 'Frying Pan 1', pos: [0.5, 1.05, -4.35], radius: 0.62, kind: 'station' },
  { id: 'pan_2', label: 'Frying Pan 2', pos: [1.45, 1.05, -4.35], radius: 0.62, kind: 'station' },
  { id: 'pot_1', label: 'Boiling Pot 1', pos: [2.4, 1.08, -4.35], radius: 0.62, kind: 'station' },
  { id: 'pot_2', label: 'Boiling Pot 2', pos: [3.3, 1.08, -4.35], radius: 0.62, kind: 'station' },
  { id: 'oven', label: 'Baking Oven', pos: [4.35, 0.85, -4.25], radius: 0.92, kind: 'station' },

  // Right wall mix, blend, trash
  { id: 'mixing', label: 'Mixing Bowl', pos: [5.28, 1.02, -1.6], radius: 0.85, kind: 'station' },
  { id: 'blender', label: 'Drink Blender', pos: [5.28, 1.12, 0.7], radius: 0.85, kind: 'station' },
  { id: 'trash', label: 'Trash Bin', pos: [5.32, 0.65, 2.7], radius: 0.85, kind: 'station' },

  // Center plating island
  { id: 'plate_1', label: 'Serving Plate 1', pos: [-0.85, 1.02, -0.35], radius: 0.72, kind: 'station' },
  { id: 'plate_2', label: 'Serving Plate 2', pos: [0.35, 1.02, -0.35], radius: 0.72, kind: 'station' },
  { id: 'serve_bell', label: 'Serve Bell', pos: [1.22, 1.02, -0.35], radius: 0.55, kind: 'station' },

  // Front restaurant pass customer slots
  { id: 'cust_0', label: 'Customer Counter Left', pos: [-2.5, 1.35, 4.4], radius: 1.15, kind: 'customer', slotIndex: 0 },
  { id: 'cust_1', label: 'Customer Counter Center', pos: [0, 1.35, 4.4], radius: 1.15, kind: 'customer', slotIndex: 1 },
  { id: 'cust_2', label: 'Customer Counter Right', pos: [2.5, 1.35, 4.4], radius: 1.15, kind: 'customer', slotIndex: 2 },
];

export function resolvePlayerCollisions(x: number, z: number): [number, number] {
  let nx = Math.max(ROOM.minX + ROOM.playerRadius, Math.min(ROOM.maxX - ROOM.playerRadius, x));
  let nz = Math.max(ROOM.minZ + ROOM.playerRadius, Math.min(ROOM.maxZ - ROOM.playerRadius, z));
  const r = ROOM.playerRadius;

  for (const box of COLLIDERS) {
    const closestX = Math.max(box.minX, Math.min(nx, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(nz, box.maxZ));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < r * r) {
      if (distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = r - dist;
        nx += (dx / dist) * push;
        nz += (dz / dist) * push;
      } else {
        // Inside box fallback: push out along smallest overlap
        const penLeft = Math.abs(nx - box.minX);
        const penRight = Math.abs(box.maxX - nx);
        const penTop = Math.abs(nz - box.minZ);
        const penBot = Math.abs(box.maxZ - nz);
        const m = Math.min(penLeft, penRight, penTop, penBot);
        if (m === penLeft) nx = box.minX - r;
        else if (m === penRight) nx = box.maxX + r;
        else if (m === penTop) nz = box.minZ - r;
        else nz = box.maxZ + r;
      }
    }
  }
  return [nx, nz];
}
