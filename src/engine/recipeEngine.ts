import {
  EvaluatedRecipeScore,
  HeatLevel,
  IngredientItem,
  RecipeDef,
  RecipeIngredientReq,
} from '../types/game';
import { getIngredient } from '../data/ingredients';

export const HEAT_MULTIPLIER: Record<HeatLevel, number> = {
  low: 0.72,
  medium: 1.0,
  high: 1.48,
};

export const HEAT_LABEL: Record<HeatLevel, string> = {
  low: 'LOW',
  medium: 'MED',
  high: 'HIGH',
};

export const HEAT_COLOR: Record<HeatLevel, string> = {
  low: '#4ea8ff',
  medium: '#ffa933',
  high: '#ff4e33',
};

export function createIngredientItem(id: string): IngredientItem {
  const def = getIngredient(id);
  return {
    uid: `${id}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    id: def.id,
    name: def.name,
    state: 'raw',
    cookProgress: 0,
    quality: 100,
  };
}

/**
 * Computes whether a plated ingredient satisfies a recipe requirement
 * and returns granular accuracy scores.
 */
export function matchIngredientPrep(
  item: IngredientItem,
  req: RecipeIngredientReq
): { prepScore: number; cookScore: number; note?: string } {
  let prepPoints = 0;
  let prepChecks = 0;
  let cookScore = 1;
  const notes: string[] = [];

  if (req.mustWash) {
    prepChecks++;
    if (item.wasWashed) prepPoints++;
    else notes.push(`${item.name} wasn't washed`);
  }
  if (req.mustChop) {
    prepChecks++;
    if (item.wasChopped) prepPoints++;
    else notes.push(`${item.name} wasn't chopped`);
  }
  if (req.mustMix) {
    prepChecks++;
    if (item.wasMixed) prepPoints++;
    else notes.push(`${item.name} wasn't mixed`);
  }
  if (req.mustBlend) {
    prepChecks++;
    if (item.wasBlended) prepPoints++;
    else notes.push(`${item.name} wasn't blended`);
  }

  const prepScore = prepChecks === 0 ? 1 : prepPoints / prepChecks;

  if (req.cookStation) {
    if (item.state === 'burnt') {
      cookScore = 0.2;
      notes.push(`${item.name} was burnt!`);
    } else if (item.state === 'cooked') {
      // Bonus for staying right near the golden sweet spot (0.72..1.02)
      const ideal = Math.abs(item.cookProgress - 0.87);
      const timingFactor = Math.max(0.78, 1 - ideal * 0.45);
      const heatBonus = item.heatAccuracy != null ? item.heatAccuracy / 100 : 0.85;
      cookScore = Math.min(1, timingFactor * 0.7 + heatBonus * 0.3);
    } else if (item.state === 'undercooked' || item.state === 'cooking') {
      cookScore = 0.42;
      notes.push(`${item.name} was undercooked`);
    } else {
      cookScore = 0.1;
      notes.push(`${item.name} wasn't cooked`);
    }

    if (item.cookStation && item.cookStation !== req.cookStation) {
      cookScore *= 0.75;
      notes.push(`${item.name} used wrong station`);
    }
  } else if (item.state === 'burnt') {
    cookScore = 0.15;
    notes.push(`${item.name} got burnt!`);
  }

  return {
    prepScore,
    cookScore,
    note: notes[0],
  };
}

/**
 * Evaluates a plated dish against a RecipeDef.
 * Scoring breakdown (out of 1000):
 * - Ingredient accuracy: 200 (20%)
 * - Preparation accuracy: 200 (20%)
 * - Cooking quality: 300 (30%)
 * - Recipe completion: 200 (20%)
 * - Time bonus: 100 (10%)
 */
export function evaluateDish(
  recipe: RecipeDef,
  platedItems: IngredientItem[],
  elapsedSeconds: number,
  previousBest = 0
): EvaluatedRecipeScore {
  const reqs = recipe.ingredients;
  const usedIndices = new Set<number>();
  const notes: string[] = [];

  let matchedCount = 0;
  let prepTotal = 0;
  let cookTotal = 0;
  let cookReqCount = 0;
  let burntPenalty = 0;

  for (const r of reqs) {
    // Pick best matching unused item
    let bestIdx = -1;
    let bestScore = -1;
    let bestEval: { prepScore: number; cookScore: number; note?: string } | null = null;

    for (let i = 0; i < platedItems.length; i++) {
      if (usedIndices.has(i)) continue;
      if (platedItems[i].id !== r.id) continue;
      const ev = matchIngredientPrep(platedItems[i], r);
      const combined = ev.prepScore + ev.cookScore;
      if (combined > bestScore) {
        bestScore = combined;
        bestIdx = i;
        bestEval = ev;
      }
    }

    if (bestIdx >= 0 && bestEval) {
      usedIndices.add(bestIdx);
      matchedCount++;
      prepTotal += bestEval.prepScore;
      if (r.cookStation) {
        cookTotal += bestEval.cookScore;
        cookReqCount++;
      } else if (platedItems[bestIdx].state === 'burnt') {
        burntPenalty += 40;
      }
      if (bestEval.note) notes.push(bestEval.note);
    } else {
      notes.push(`Missing ${r.label ?? getIngredient(r.id).name}`);
    }
  }

  const extraCount = Math.max(0, platedItems.length - usedIndices.size);
  if (extraCount > 0) {
    notes.push(`${extraCount} extra unwanted item${extraCount > 1 ? 's' : ''}`);
  }

  const ingRatio =
    reqs.length === 0 ? 1 : Math.max(0, matchedCount / reqs.length - extraCount * 0.12);
  const ingredientAccuracy = Math.round(200 * ingRatio);

  const prepRatio = reqs.length === 0 ? 1 : prepTotal / reqs.length;
  const preparationAccuracy = Math.round(200 * prepRatio);

  const cookRatio =
    cookReqCount === 0
      ? Math.max(0, 1 - burntPenalty / 200)
      : Math.max(0, cookTotal / cookReqCount - burntPenalty / 300);
  const cookingQuality = Math.round(300 * cookRatio);

  const completionRatio =
    reqs.length === 0
      ? 1
      : matchedCount === reqs.length && prepRatio >= 0.9 && cookRatio >= 0.65
        ? 1
        : (matchedCount / reqs.length) * 0.6 + Math.min(prepRatio, cookRatio) * 0.4;
  const completionScore = Math.round(200 * completionRatio);

  // Time bonus rewards speed WITHOUT letting rushed bad food score high
  const qualityGate = (ingRatio + prepRatio + cookRatio) / 3;
  const timeFactor =
    elapsedSeconds <= recipe.estimatedTime
      ? 1
      : Math.max(0, 1 - (elapsedSeconds - recipe.estimatedTime) / (recipe.estimatedTime * 1.4));
  const timeBonus = Math.round(100 * timeFactor * Math.max(0.25, qualityGate));

  const totalScore = Math.max(
    0,
    Math.min(1000, ingredientAccuracy + preparationAccuracy + cookingQuality + completionScore + timeBonus)
  );

  let stars = 1;
  if (totalScore >= 910) stars = 5;
  else if (totalScore >= 780) stars = 4;
  else if (totalScore >= 620) stars = 3;
  else if (totalScore >= 420) stars = 2;

  let qualityLabel: EvaluatedRecipeScore['qualityLabel'] = 'Disaster';
  if (totalScore >= 900) qualityLabel = 'Masterpiece!';
  else if (totalScore >= 750) qualityLabel = 'Delicious!';
  else if (totalScore >= 580) qualityLabel = 'Good';
  else if (totalScore >= 380) qualityLabel = 'Needs Work';

  if (notes.length === 0) notes.push('Spotless preparation and perfect cook!');

  return {
    recipeId: recipe.id,
    recipeName: recipe.name,
    totalScore,
    ingredientAccuracy,
    preparationAccuracy,
    cookingQuality,
    completionScore,
    timeBonus,
    ingredientPct: Math.round(ingRatio * 100),
    prepPct: Math.round(prepRatio * 100),
    cookingPct: Math.round(cookRatio * 100),
    completionPct: Math.round(completionRatio * 100),
    elapsedSeconds: Math.round(elapsedSeconds),
    stars,
    qualityLabel,
    isNewBest: totalScore > previousBest,
    previousBest,
    notes: notes.slice(0, 4),
  };
}

export function getRequirementForItem(
  recipe: RecipeDef | null,
  itemId: string
): RecipeIngredientReq | undefined {
  if (!recipe) return undefined;
  return recipe.ingredients.find((r) => r.id === itemId);
}

/**
 * Helper to determine if an ingredient in a recipe still needs a given step.
 */
export function getRecipeChecklistStatus(
  recipe: RecipeDef,
  held: IngredientItem | null | undefined,
  stationItems: IngredientItem[],
  platedItems: IngredientItem[]
): {
  req: RecipeIngredientReq;
  status: 'pending' | 'in_progress' | 'ready' | 'plated' | 'burnt';
  hint: string;
}[] {
  const pool = [...platedItems];
  const activePool = [...(held ? [held] : []), ...stationItems];

  return recipe.ingredients.map((r) => {
    const pIdx = pool.findIndex((x) => x.id === r.id);
    if (pIdx >= 0) {
      const it = pool[pIdx];
      pool.splice(pIdx, 1);
      if (it.state === 'burnt') {
        return { req: r, status: 'burnt', hint: 'Burnt!' };
      }
      return { req: r, status: 'plated', hint: 'Plated ✓' };
    }

    const active = activePool.find((x) => x.id === r.id);
    if (active) {
      if (active.state === 'burnt') {
        return { req: r, status: 'burnt', hint: 'Trash & retry' };
      }
      if (r.mustWash && !active.wasWashed) {
        return { req: r, status: 'in_progress', hint: 'Wash at Sink' };
      }
      if (r.mustChop && !active.wasChopped) {
        return { req: r, status: 'in_progress', hint: 'Chop on Board' };
      }
      if (r.mustMix && !active.wasMixed) {
        return { req: r, status: 'in_progress', hint: 'Mix in Bowl' };
      }
      if (r.mustBlend && !active.wasBlended) {
        return { req: r, status: 'in_progress', hint: 'Blend in Blender' };
      }
      if (r.cookStation && active.state !== 'cooked') {
        const sLabel =
          r.cookStation === 'pan' ? 'Frying Pan' : r.cookStation === 'pot' ? 'Boiling Pot' : 'Oven';
        return {
          req: r,
          status: 'in_progress',
          hint: `${sLabel} (${(r.targetTemp ?? 'medium').toUpperCase()})`,
        };
      }
      return { req: r, status: 'ready', hint: 'Plate it!' };
    }

    const def = getIngredient(r.id);
    const where =
      def.storage === 'fridge' ? 'Fridge' : def.storage === 'veg_basket' ? 'Veg Basket' : 'Pantry';
    return { req: r, status: 'pending', hint: where };
  });
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}
