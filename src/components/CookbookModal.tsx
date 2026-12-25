import React, { useMemo, useState } from 'react';
import { BookOpen, Clock, Play, Search, Star, Trophy, X } from 'lucide-react';
import { RECIPE_CATEGORIES, RECIPES } from '../data/recipes';
import { getIngredient } from '../data/ingredients';
import { RecipeCategory } from '../types/game';
import { useGameStore } from '../store/gameStore';
import { FoodArt } from './FoodArt';
import { formatTime } from '../engine/recipeEngine';

export const CookbookModal: React.FC = () => {
  const selectedRecipeId = useGameStore((s) => s.selectedRecipeId);
  const selectRecipe = useGameStore((s) => s.selectRecipe);
  const startFreeCooking = useGameStore((s) => s.startFreeCooking);
  const returnToMenu = useGameStore((s) => s.returnToMenu);
  const save = useGameStore((s) => s.save);

  const [category, setCategory] = useState<RecipeCategory | 'ALL'>('ALL');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RECIPES.filter((r) => {
      if (category !== 'ALL' && r.category !== category) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.category.toLowerCase().includes(q);
    });
  }, [category, query]);

  const activeRecipe = useMemo(
    () => RECIPES.find((r) => r.id === selectedRecipeId) ?? RECIPES[0],
    [selectedRecipeId]
  );

  const bestScore = save.bestScores[activeRecipe.id] ?? 0;
  const bestStars = save.bestStars[activeRecipe.id] ?? 0;

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <h2>
            <BookOpen size={26} color="#d94326" /> Digital Cookbook — {RECIPES.length} Dishes Unlocked
          </h2>
          <button className="btn btn-cream btn-sm" onClick={returnToMenu}>
            <X size={16} /> Back
          </button>
        </div>

        <div className="modal-body">
          <div className="cookbook-layout">
            <div className="cookbook-left">
              <div className="cookbook-toolbar">
                <div className="search-box">
                  <Search size={16} color="#5c4538" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search burger, dosa, pasta, tea..."
                  />
                </div>
              </div>

              <div className="cat-pills">
                <button
                  className={`cat-pill ${category === 'ALL' ? 'active' : ''}`}
                  onClick={() => setCategory('ALL')}
                >
                  ALL ({RECIPES.length})
                </button>
                {RECIPE_CATEGORIES.map((c) => (
                  <button
                    key={c}
                    className={`cat-pill ${category === c ? 'active' : ''}`}
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <div className="recipe-grid">
                {filtered.map((recipe) => {
                  const isSel = recipe.id === activeRecipe.id;
                  const rBest = save.bestScores[recipe.id] ?? 0;
                  return (
                    <button
                      key={recipe.id}
                      className={`recipe-card ${isSel ? 'selected' : ''}`}
                      onClick={() => selectRecipe(recipe.id)}
                      data-testid={`recipe-card-${recipe.id}`}
                    >
                      <FoodArt recipe={recipe} size={86} />
                      <div className="recipe-card-name">{recipe.name}</div>
                      <div className="recipe-card-meta">
                        <span className={`diff-badge diff-${recipe.difficulty}`}>
                          {recipe.difficulty}
                        </span>
                        <span>~{formatTime(recipe.estimatedTime)}</span>
                      </div>
                      {rBest > 0 && (
                        <div style={{ fontSize: 11, fontWeight: 800, color: '#b45309', display: 'flex', alignItems: 'center', gap: 3 }}>
                          <Trophy size={11} /> Best: {rBest}
                        </div>
                      )}
                    </button>
                  );
                })}
                {filtered.length === 0 && (
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: '#5c4538', fontWeight: 700 }}>
                    No matching dishes found.
                  </div>
                )}
              </div>
            </div>

            <div className="recipe-detail">
              <div className="detail-hero">
                <FoodArt recipe={activeRecipe} size={118} />
                <div style={{ fontFamily: 'Fredoka, sans-serif', fontSize: 22, marginTop: 4 }}>
                  {activeRecipe.name}
                </div>
                <div className="recipe-card-meta" style={{ marginTop: 4 }}>
                  <span className={`diff-badge diff-${activeRecipe.difficulty}`}>
                    {activeRecipe.difficulty}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    <Clock size={12} /> ~{formatTime(activeRecipe.estimatedTime)}
                  </span>
                  <span>${activeRecipe.price}</span>
                </div>
                {bestScore > 0 && (
                  <div style={{ marginTop: 6, fontSize: 12, fontWeight: 800, color: '#b45309', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Trophy size={13} /> Personal Best: {bestScore}/1000
                    <span style={{ display: 'inline-flex', marginLeft: 4 }}>
                      {Array.from({ length: bestStars }).map((_, i) => (
                        <Star key={i} size={12} fill="#f59e0b" color="#f59e0b" />
                      ))}
                    </span>
                  </div>
                )}
              </div>

              <p style={{ fontSize: 12.5, fontWeight: 700, color: '#5c4538', lineHeight: 1.4 }}>
                {activeRecipe.description}
              </p>

              <div className="detail-section-title">Ingredients</div>
              <div className="ing-chips">
                {activeRecipe.ingredients.map((r) => {
                  const def = getIngredient(r.id);
                  const tag = r.cookStation
                    ? ` (${r.cookStation.toUpperCase()})`
                    : r.mustBlend
                      ? ' (Blend)'
                      : r.mustMix
                        ? ' (Mix)'
                        : r.mustChop
                          ? ' (Chop)'
                          : r.mustWash
                            ? ' (Wash)'
                            : '';
                  return (
                    <span key={r.id} className="ing-chip">
                      {def.emoji} {r.label ?? def.name}
                      {tag}
                    </span>
                  );
                })}
              </div>

              <div className="detail-section-title">Cooking Steps</div>
              <ol className="steps-list">
                {activeRecipe.steps.map((s, idx) => (
                  <li key={idx}>
                    <span className="step-num">{idx + 1}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>

              <div style={{ marginTop: 'auto', paddingTop: 10 }}>
                <button
                  className="btn btn-coral"
                  style={{ width: '100%' }}
                  onClick={() => startFreeCooking(activeRecipe.id)}
                  data-testid="btn-start-cooking"
                >
                  <Play size={18} fill="currentColor" /> START COOKING
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
