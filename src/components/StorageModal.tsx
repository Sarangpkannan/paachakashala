import React, { useMemo } from 'react';
import { X } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { getIngredientsByStorage } from '../data/ingredients';
import { getRecipe } from '../data/recipes';

export const StorageModal: React.FC = () => {
  const activeStorage = useGameStore((s) => s.activeStorage);
  const setActiveStorage = useGameStore((s) => s.setActiveStorage);
  const pickupIngredient = useGameStore((s) => s.pickupIngredient);
  const mode = useGameStore((s) => s.mode);
  const selectedRecipeId = useGameStore((s) => s.selectedRecipeId);
  const customers = useGameStore((s) => s.customers);

  const items = useMemo(
    () => (activeStorage ? getIngredientsByStorage(activeStorage) : []),
    [activeStorage]
  );

  const neededIds = useMemo(() => {
    const set = new Set<string>();
    if (mode === 'free_cooking') {
      getRecipe(selectedRecipeId)?.ingredients.forEach((r) => set.add(r.id));
    } else {
      customers
        .filter((c) => c.state === 'waiting' || c.state === 'entering')
        .forEach((c) => getRecipe(c.recipeId)?.ingredients.forEach((r) => set.add(r.id)));
    }
    return set;
  }, [mode, selectedRecipeId, customers]);

  if (!activeStorage) return null;

  const title =
    activeStorage === 'fridge'
      ? 'Refrigerator — Cold Ingredients'
      : activeStorage === 'veg_basket'
        ? 'Vegetable Basket — Fresh Produce'
        : 'Dry Pantry — Grains, Spices & Drinks';

  return (
    <div className="modal-backdrop" onClick={() => setActiveStorage(null)}>
      <div className="modal-card medium" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="btn btn-cream btn-sm" onClick={() => setActiveStorage(null)}>
            <X size={16} /> Close
          </button>
        </div>
        <div className="modal-body">
          <div style={{ fontSize: 12.5, fontWeight: 700, color: '#5c4538', marginBottom: 12 }}>
            Green highlighted items are needed for your current dish / active orders!
          </div>
          <div className="storage-grid">
            {items.map((ing) => {
              const isNeeded = neededIds.has(ing.id);
              return (
                <button
                  key={ing.id}
                  className={`storage-item ${isNeeded ? 'needed' : ''}`}
                  onClick={() => pickupIngredient(ing.id)}
                  data-testid={`pick-${ing.id}`}
                >
                  <span className="storage-emoji">{ing.emoji}</span>
                  <span>{ing.name}</span>
                  {isNeeded && (
                    <span style={{ fontSize: 10, color: '#15803d', fontWeight: 800 }}>NEEDED</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
