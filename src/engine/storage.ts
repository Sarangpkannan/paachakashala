import { GameSettings, SaveData } from '../types/game';

const STORAGE_KEY = 'chefs_chaos_save_v2';

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.75,
  sfxVolume: 0.85,
  muted: false,
  mouseSensitivity: 1.0,
  moveSensitivity: 1.0,
  graphicsQuality: 'high',
  guidanceEnabled: true,
  mobileControls: 'auto',
};

export const DEFAULT_SAVE: SaveData = {
  bestScores: {},
  bestStars: {},
  totalRecipesPrepared: 0,
  totalCookingSessions: 0,
  rushHighScore: 0,
  totalCustomersServed: 0,
  totalMoneyEarned: 0,
  settings: { ...DEFAULT_SETTINGS },
};

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, settings: { ...DEFAULT_SETTINGS } };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      bestScores: parsed.bestScores ?? {},
      bestStars: parsed.bestStars ?? {},
      totalRecipesPrepared: parsed.totalRecipesPrepared ?? 0,
      totalCookingSessions: parsed.totalCookingSessions ?? 0,
      rushHighScore: parsed.rushHighScore ?? 0,
      totalCustomersServed: parsed.totalCustomersServed ?? 0,
      totalMoneyEarned: parsed.totalMoneyEarned ?? 0,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return { ...DEFAULT_SAVE, settings: { ...DEFAULT_SETTINGS } };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function resetSaveData(): SaveData {
  const fresh: SaveData = { ...DEFAULT_SAVE, settings: { ...DEFAULT_SETTINGS } };
  persistSaveData(fresh);
  return fresh;
}
