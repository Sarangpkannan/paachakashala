import {
  CustomerOrder,
  GameMode,
  GuidanceStep,
  HeldItem,
  IngredientItem,
  RecipeDef,
  RecipeIngredientReq,
  StationState,
} from '../types/game';
import { getIngredient } from '../data/ingredients';
import { INTERACTABLES } from '../scene/kitchenLayout';

function getTargetPos(id: string): [number, number, number] {
  const found = INTERACTABLES.find((x) => x.id === id);
  return found ? found.pos : [0, 1.0, 0];
}

function getStorageLabel(storage: 'fridge' | 'veg_basket' | 'pantry'): string {
  if (storage === 'fridge') return 'Fridge';
  if (storage === 'veg_basket') return 'Veg Basket';
  return 'Pantry';
}

function findAvailableCookStation(
  stations: Record<string, StationState>,
  kind: 'pan' | 'pot' | 'oven'
): string {
  if (kind === 'pan') {
    if (!stations.pan_1?.item) return 'pan_1';
    if (!stations.pan_2?.item) return 'pan_2';
    return 'pan_1';
  }
  if (kind === 'pot') {
    if (!stations.pot_1?.item) return 'pot_1';
    if (!stations.pot_2?.item) return 'pot_2';
    return 'pot_1';
  }
  return 'oven';
}

function countTotalRecipeSteps(recipe: RecipeDef): number {
  // For each ingredient: 1 (pick up) + prep actions + cook (+ pick back up) + 1 (plate) + 1 final serve
  let total = 1; // final serve
  for (const r of recipe.ingredients) {
    total += 2; // pickup + plate
    if (r.mustWash) total += 1;
    if (r.mustChop) total += 1;
    if (r.mustMix) total += 1;
    if (r.mustBlend) total += 1;
    if (r.cookStation) total += 2; // place to cook + pick up cooked
  }
  return total;
}

function countCompletedIngredientSteps(
  item: IngredientItem,
  req: RecipeIngredientReq,
  isPlated: boolean,
  isOnCookStation = false
): number {
  let done = 1; // picked up
  if (req.mustWash && item.wasWashed) done += 1;
  if (req.mustChop && item.wasChopped) done += 1;
  if (req.mustMix && item.wasMixed) done += 1;
  if (req.mustBlend && item.wasBlended) done += 1;
  if (req.cookStation) {
    if ((item.state === 'cooked' && !isOnCookStation) || isPlated) done += 2;
    else if (item.cookStation === req.cookStation) done += 1;
  }
  if (isPlated) done += 1;
  return done;
}

function getNextPrepTargetForHeld(
  item: IngredientItem,
  req: RecipeIngredientReq,
  stations: Record<string, StationState>
): { targetId: string; label: string; instruction: string; shortAction: string; tone: GuidanceStep['tone'] } {
  if (req.mustWash && !item.wasWashed) {
    return {
      targetId: 'sink',
      label: 'Wash Sink',
      instruction: `Wash ${item.name} at the Sink!`,
      shortAction: `Wash ${item.name}`,
      tone: 'normal',
    };
  }
  if (req.mustChop && !item.wasChopped) {
    return {
      targetId: 'chop',
      label: 'Chopping Board',
      instruction: `Chop ${item.name} on the Chopping Board!`,
      shortAction: `Chop ${item.name}`,
      tone: 'normal',
    };
  }
  if (req.mustMix && !item.wasMixed) {
    return {
      targetId: 'mixing',
      label: 'Mixing Bowl',
      instruction: `Mix ${item.name} in the Mixing Bowl!`,
      shortAction: `Mix ${item.name}`,
      tone: 'normal',
    };
  }
  if (req.mustBlend && !item.wasBlended) {
    return {
      targetId: 'blender',
      label: 'Blender',
      instruction: `Blend ${item.name} in the Blender!`,
      shortAction: `Blend ${item.name}`,
      tone: 'normal',
    };
  }
  if (req.cookStation && item.state !== 'cooked') {
    const sid = findAvailableCookStation(stations, req.cookStation);
    const sLabel = stations[sid]?.label ?? req.cookStation.toUpperCase();
    const heat = (req.targetTemp ?? 'medium').toUpperCase();
    return {
      targetId: sid,
      label: sLabel,
      instruction: `Cook ${item.name} in ${sLabel} (${heat} heat)!`,
      shortAction: `Cook in ${sLabel}`,
      tone: 'cook',
    };
  }
  return {
    targetId: 'plate_1',
    label: 'Plate 1',
    instruction: `Place ${item.name} on Serving Plate 1!`,
    shortAction: `Plate ${item.name}`,
    tone: 'ready',
  };
}

/**
 * Reusable dynamic guidance engine derived straight from any RecipeDef + live kitchen state.
 * Zero per-recipe hardcoding — supports all 40 recipes across both Free Cooking and Restaurant Rush.
 */
export function computeGuidance(params: {
  recipe: RecipeDef | null;
  mode: GameMode;
  held: HeldItem | null;
  stations: Record<string, StationState>;
  customers: CustomerOrder[];
}): GuidanceStep | null {
  const { recipe, mode, held, stations, customers } = params;
  if (!recipe) return null;

  const waitingCustomer =
    mode === 'restaurant_rush'
      ? customers.find((c) => c.recipeId === recipe.id && (c.state === 'waiting' || c.state === 'entering'))
      : undefined;

  const totalSteps = countTotalRecipeSteps(recipe);
  const plate1 = stations.plate_1?.items ?? [];
  const plate2 = stations.plate_2?.items ?? [];
  const platedAll = [...plate1, ...plate2, ...(held?.kind === 'plated_dish' ? held.items ?? [] : [])];

  // Track matched items for step count accurately
  const usedPlated = new Set<number>();
  const remainingReqs: RecipeIngredientReq[] = [];
  let completedSteps = 0;

  for (const r of recipe.ingredients) {
    const pIdx = platedAll.findIndex((it, i) => !usedPlated.has(i) && it.id === r.id && it.state !== 'burnt');
    if (pIdx >= 0) {
      usedPlated.add(pIdx);
      completedSteps += countCompletedIngredientSteps(platedAll[pIdx], r, true);
    } else {
      remainingReqs.push(r);
      // Add partial progress if item is held or currently on a station
      const activeSt = Object.values(stations).find((s) => s.item?.id === r.id && s.item.state !== 'burnt');
      const isHeld = held?.kind === 'ingredient' && held.item?.id === r.id && held.item.state !== 'burnt';
      const activeItem = isHeld ? held.item : activeSt?.item;
      if (activeItem) {
        const onCook = !isHeld && !!activeSt && (activeSt.type === 'pan' || activeSt.type === 'pot' || activeSt.type === 'oven');
        completedSteps += countCompletedIngredientSteps(activeItem, r, false, onCook);
      }
    }
  }

  const stepIndex = Math.min(totalSteps, Math.max(1, completedSteps + 1));

  const mkStep = (
    targetId: string,
    targetLabel: string,
    instruction: string,
    shortAction: string,
    tone: GuidanceStep['tone'],
    stepKey: string
  ): GuidanceStep => ({
    targetId,
    targetPos: getTargetPos(targetId),
    targetLabel,
    instruction,
    shortAction,
    stepIndex,
    totalSteps,
    recipeName: recipe.name,
    tone,
    stepKey,
  });

  // 1. Holding a burnt item → trash it
  if (held?.kind === 'ingredient' && held.item?.state === 'burnt') {
    return mkStep(
      'trash',
      'Trash Bin',
      `${held.item.name} burnt! Toss it in the Trash Bin.`,
      'Discard burnt item',
      'warning',
      `trash_held_${held.item.uid}`
    );
  }

  // 2. Holding a plated dish → deliver to bell or customer!
  if (held?.kind === 'plated_dish') {
    if (mode === 'free_cooking') {
      return mkStep(
        'serve_bell',
        'Serve Bell',
        `Ring the golden Serve Bell to finish ${recipe.name}!`,
        'Ring Serve Bell!',
        'ready',
        `serve_bell_${recipe.id}`
      );
    }
    if (waitingCustomer) {
      return mkStep(
        `cust_${waitingCustomer.slotIndex}`,
        waitingCustomer.name,
        `Serve ${recipe.name} to ${waitingCustomer.name}!`,
        `Serve ${waitingCustomer.name}!`,
        'ready',
        `serve_cust_${waitingCustomer.id}`
      );
    }
  }

  // 3. Holding an ingredient
  if (held?.kind === 'ingredient' && held.item) {
    const req = remainingReqs.find((r) => r.id === held.item!.id);
    if (!req) {
      const neededName = remainingReqs[0]
        ? remainingReqs[0].label ?? getIngredient(remainingReqs[0].id).name
        : 'Serve Bell';
      return mkStep(
        'trash',
        'Trash Bin',
        `${held.item.name} isn't needed for ${recipe.name}! Toss it & grab ${neededName}.`,
        'Wrong ingredient!',
        'warning',
        `wrong_${held.item.id}`
      );
    }
    const next = getNextPrepTargetForHeld(held.item, req, stations);
    return mkStep(
      next.targetId,
      next.label,
      next.instruction,
      next.shortAction,
      next.tone,
      `held_${held.item.id}_${next.targetId}_${held.item.state}`
    );
  }

  // 4. Empty hands — first rescue any burnt item on a station
  for (const st of Object.values(stations)) {
    if (st.item?.state === 'burnt') {
      return mkStep(
        st.id,
        st.label,
        `${st.item.name} burnt in ${st.label}! Pick it up & toss it.`,
        `Remove burnt ${st.item.name}`,
        'warning',
        `burnt_st_${st.id}_${st.item.uid}`
      );
    }
  }

  // 5. Empty hands — grab any COOKED or READY item waiting on a prep/cook station
  for (const st of Object.values(stations)) {
    if (!st.item) continue;
    const req = remainingReqs.find((r) => r.id === st.item!.id);
    if (!req) continue;

    if (st.type === 'pan' || st.type === 'pot' || st.type === 'oven') {
      if (st.item.state === 'cooked') {
        return mkStep(
          st.id,
          st.label,
          `${st.item.name} is COOKED! Pick it up before it burns!`,
          `Grab cooked ${st.item.name}!`,
          'ready',
          `grab_cooked_${st.id}_${st.item.id}`
        );
      }
      const heat = (req.targetTemp ?? 'medium').toUpperCase();
      return mkStep(
        st.id,
        st.label,
        `Cooking ${st.item.name} in ${st.label} (aim for ${heat} heat)!`,
        `Watch ${st.item.name}`,
        'cook',
        `wait_cook_${st.id}_${st.item.id}`
      );
    }

    if (st.type === 'sink') {
      const done = !!st.item.wasWashed;
      return mkStep(
        'sink',
        'Wash Sink',
        done ? `Pick up clean ${st.item.name}!` : `Keep washing ${st.item.name} (press E)!`,
        done ? `Grab ${st.item.name}` : 'Wash!',
        done ? 'ready' : 'normal',
        `sink_${st.item.id}_${done}`
      );
    }
    if (st.type === 'chopping') {
      const done = !!st.item.wasChopped;
      return mkStep(
        'chop',
        'Chopping Board',
        done ? `Pick up chopped ${st.item.name}!` : `Chop ${st.item.name} (press E)!`,
        done ? `Grab ${st.item.name}` : 'Chop!',
        done ? 'ready' : 'normal',
        `chop_${st.item.id}_${done}`
      );
    }
    if (st.type === 'mixing') {
      const done = !!st.item.wasMixed;
      return mkStep(
        'mixing',
        'Mixing Bowl',
        done ? `Pick up mixed ${st.item.name}!` : `Mix ${st.item.name} (press E)!`,
        done ? `Grab ${st.item.name}` : 'Mix!',
        done ? 'ready' : 'normal',
        `mix_${st.item.id}_${done}`
      );
    }
    if (st.type === 'blender') {
      const done = !!st.item.wasBlended;
      return mkStep(
        'blender',
        'Blender',
        done ? `Pick up blended ${st.item.name}!` : `Blend ${st.item.name} (press E)!`,
        done ? `Grab ${st.item.name}` : 'Blend!',
        done ? 'ready' : 'normal',
        `blend_${st.item.id}_${done}`
      );
    }
  }

  // 6. All required ingredients plated → serve!
  if (remainingReqs.length === 0) {
    if (mode === 'free_cooking') {
      return mkStep(
        'serve_bell',
        'Serve Bell',
        `${recipe.name} is ready! Ring the Serve Bell to score!`,
        'Ring Serve Bell!',
        'ready',
        `done_free_${recipe.id}`
      );
    }
    const pId = plate1.length > 0 ? 'plate_1' : 'plate_2';
    return mkStep(
      pId,
      pId === 'plate_1' ? 'Plate 1' : 'Plate 2',
      `Pick up your plated ${recipe.name} to serve ${waitingCustomer?.name ?? 'the customer'}!`,
      'Pick up dish!',
      'ready',
      `pickup_done_${pId}_${recipe.id}`
    );
  }

  // 7. Collect the next needed ingredient from its storage unit
  const nextReq = remainingReqs[0];
  const def = getIngredient(nextReq.id);
  const storageLabel = getStorageLabel(def.storage);
  return mkStep(
    def.storage,
    storageLabel,
    `Get ${nextReq.label ?? def.name} from the ${storageLabel}!`,
    `Get ${nextReq.label ?? def.name}`,
    'normal',
    `get_${def.id}_${def.storage}`
  );
}
