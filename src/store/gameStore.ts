import { create } from 'zustand';
import {
  CustomerMood,
  CustomerOrder,
  EvaluatedRecipeScore,
  GameMode,
  GameScreen,
  GameSettings,
  GuidanceStep,
  HeatLevel,
  HeldItem,
  IngredientItem,
  IngredientState,
  InteractPrompt,
  OffscreenIndicator,
  RushSummary,
  SaveData,
  StationState,
  StorageGroup,
} from '../types/game';
import { getIngredient } from '../data/ingredients';
import { getRecipe, RECIPES } from '../data/recipes';
import {
  createIngredientItem,
  evaluateDish,
  getRequirementForItem,
  HEAT_MULTIPLIER,
} from '../engine/recipeEngine';
import { computeGuidance } from '../engine/guidanceEngine';
import { loadSaveData, persistSaveData, resetSaveData } from '../engine/storage';
import { soundEngine } from '../audio/soundEngine';
import { detectTouchDevice } from '../engine/touchInput';

const CUSTOMER_NAMES = [
  'Maya', 'Arjun', 'Leo', 'Nora', 'Zain', 'Priya', 'Sam', 'Kira', 'Ravi', 'Elena',
  'Dev', 'Sofia', 'Omar', 'Lina', 'Kai', 'Meera',
];

const SKIN_COLORS = ['#f7d0b2', '#e8b38e', '#c9885b', '#a3653e', '#ffdcc4', '#d49a71'];
const SHIRT_COLORS = ['#ff6b6b', '#4ecdc4', '#ffd166', '#6a7fdb', '#9b5de5', '#2ec4b6', '#ff9f1c', '#ef476f'];
const HAIR_COLORS = ['#2c1d18', '#5c3c24', '#c98e3b', '#8c2f24', '#1d1d24', '#402c22'];
const HAT_COLORS = ['#ff595e', '#1982c4', '#8ac926', '#ffca3a', '#6a4c93'];
const ACCESSORIES: CustomerOrder['accessory'][] = ['none', 'cap', 'beanie', 'glasses', 'none', 'chef'];
const SLOT_X = [-2.5, 0, 2.5];

export interface ToastMsg {
  id: number;
  text: string;
  tone: 'info' | 'good' | 'warn' | 'bad';
}

function createInitialStations(): Record<string, StationState> {
  return {
    sink: { id: 'sink', type: 'sink', label: 'Wash Sink', item: null, items: [], actionProgress: 0, isActive: false },
    chop: { id: 'chop', type: 'chopping', label: 'Chopping Board', item: null, items: [], actionProgress: 0, isActive: false },
    pan_1: { id: 'pan_1', type: 'pan', label: 'Frying Pan 1', item: null, items: [], isOn: false, heat: 'medium' },
    pan_2: { id: 'pan_2', type: 'pan', label: 'Frying Pan 2', item: null, items: [], isOn: false, heat: 'medium' },
    pot_1: { id: 'pot_1', type: 'pot', label: 'Boiling Pot 1', item: null, items: [], isOn: false, heat: 'medium' },
    pot_2: { id: 'pot_2', type: 'pot', label: 'Boiling Pot 2', item: null, items: [], isOn: false, heat: 'medium' },
    oven: { id: 'oven', type: 'oven', label: 'Baking Oven', item: null, items: [], isOn: false, heat: 'medium' },
    mixing: { id: 'mixing', type: 'mixing', label: 'Mixing Bowl', item: null, items: [], actionProgress: 0, isActive: false },
    blender: { id: 'blender', type: 'blender', label: 'Blender', item: null, items: [], actionProgress: 0, isActive: false },
    plate_1: { id: 'plate_1', type: 'plate', label: 'Serving Plate 1', item: null, items: [], vessel: 'plate' },
    plate_2: { id: 'plate_2', type: 'plate', label: 'Serving Plate 2', item: null, items: [], vessel: 'plate' },
    serve_bell: { id: 'serve_bell', type: 'serve_bell', label: 'Serve Bell', item: null, items: [] },
    trash: { id: 'trash', type: 'trash', label: 'Trash Bin', item: null, items: [] },
  };
}

function nextHeat(current: HeatLevel): HeatLevel {
  if (current === 'low') return 'medium';
  if (current === 'medium') return 'high';
  return 'low';
}

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickRushRecipeId(score: number, served: number, activeIds: string[]): string {
  // Progressive difficulty WITHOUT locking anything in Free Cooking
  const easyPool = RECIPES.filter((r) => r.difficulty === 'Easy');
  const medPool = RECIPES.filter((r) => r.difficulty === 'Medium');
  const allPool = RECIPES;

  let pool = easyPool;
  if (score >= 700 || served >= 5) pool = allPool;
  else if (score >= 220 || served >= 2) pool = [...easyPool, ...medPool];

  const nonDup = pool.filter((r) => !activeIds.includes(r.id));
  const finalPool = nonDup.length > 0 ? nonDup : pool;
  return randomItem(finalPool).id;
}

const initialSave = loadSaveData();
soundEngine.configure(
  initialSave.settings.masterVolume,
  initialSave.settings.sfxVolume,
  initialSave.settings.muted
);

interface GameStore {
  screen: GameScreen;
  previousScreen: GameScreen;
  mode: GameMode;
  selectedRecipeId: string;
  activeStorage: StorageGroup | null;
  pointerLocked: boolean;
  showRecipeDrawer: boolean;
  prompt: InteractPrompt | null;
  held: HeldItem | null;
  stations: Record<string, StationState>;
  elapsedSeconds: number;
  lastResult: EvaluatedRecipeScore | null;
  lastPlatedItems: IngredientItem[];
  lastPlatedVessel: import('../types/game').VesselType;
  lastRushSummary: RushSummary | null;
  toasts: ToastMsg[];
  save: SaveData;

  // Guided cooking state
  guidance: GuidanceStep | null;
  offscreenIndicator: OffscreenIndicator | null;
  guidancePulseTick: number;
  stepSuccessTick: number;

  // Player animation ticks
  chopAnimTick: number;
  pickupAnimTick: number;
  serveAnimTick: number;
  waterAnimUntil: number;
  mixAnimUntil: number;
  blendAnimUntil: number;

  // Restaurant Rush state
  customers: CustomerOrder[];
  rushScore: number;
  rushMoney: number;
  rushServed: number;
  rushLost: number;
  rushCombo: number;
  rushMaxCombo: number;
  rushSatisfactionSum: number;
  rushNextSpawnIn: number;
  rushTimeSeconds: number;
  rushMaxLost: number;

  // Actions
  setScreen: (screen: GameScreen) => void;
  openCookbook: (returnTo?: GameScreen) => void;
  openSettings: () => void;
  openHowToPlay: () => void;
  selectRecipe: (recipeId: string) => void;
  startFreeCooking: (recipeId?: string) => void;
  startRestaurantRush: () => void;
  togglePause: () => void;
  resumeGame: () => void;
  endRushShift: (reason?: 'ended' | 'overwhelmed') => void;
  returnToMenu: () => void;

  setPointerLocked: (locked: boolean) => void;
  setActiveStorage: (storage: StorageGroup | null) => void;
  toggleRecipeDrawer: () => void;
  toggleGuidance: () => void;
  replayGuidanceHint: () => void;
  setOffscreenIndicator: (ind: OffscreenIndicator | null) => void;
  setPrompt: (prompt: InteractPrompt | null) => void;
  pushToast: (text: string, tone?: ToastMsg['tone']) => void;
  dismissToast: (id: number) => void;

  pickupIngredient: (ingredientId: string) => void;
  clearHeld: () => void;
  interactStation: (stationId: string) => void;
  cycleStationHeat: (stationId: string) => void;
  toggleStationPower: (stationId: string) => void;
  interactCustomer: (slotIndex: number) => void;
  serveFreeCookingDish: (plateStationId?: string) => void;

  tick: (dt: number) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  resetAllProgress: () => void;
}

let toastSeq = 1;
let customerSeq = 1;

export const useGameStore = create<GameStore>((set, get) => ({
  screen: 'menu',
  previousScreen: 'menu',
  mode: 'free_cooking',
  selectedRecipeId: 'classic_burger',
  activeStorage: null,
  pointerLocked: false,
  showRecipeDrawer: true,
  prompt: null,
  held: null,
  stations: createInitialStations(),
  elapsedSeconds: 0,
  lastResult: null,
  lastPlatedItems: [],
  lastPlatedVessel: 'plate',
  lastRushSummary: null,
  toasts: [],
  save: initialSave,

  guidance: null,
  offscreenIndicator: null,
  guidancePulseTick: 0,
  stepSuccessTick: 0,

  chopAnimTick: 0,
  pickupAnimTick: 0,
  serveAnimTick: 0,
  waterAnimUntil: 0,
  mixAnimUntil: 0,
  blendAnimUntil: 0,

  customers: [],
  rushScore: 0,
  rushMoney: 0,
  rushServed: 0,
  rushLost: 0,
  rushCombo: 0,
  rushMaxCombo: 0,
  rushSatisfactionSum: 0,
  rushNextSpawnIn: 1.5,
  rushTimeSeconds: 0,
  rushMaxLost: 5,

  setScreen: (screen) => {
    soundEngine.click();
    set((s) => ({
      previousScreen: s.screen,
      screen,
      activeStorage: null,
    }));
  },

  openCookbook: () => {
    soundEngine.click();
    set((s) => ({
      previousScreen: s.screen,
      screen: 'cookbook',
      activeStorage: null,
    }));
  },

  openSettings: () => {
    soundEngine.click();
    set((s) => ({
      previousScreen: s.screen,
      screen: 'settings',
      activeStorage: null,
    }));
  },

  openHowToPlay: () => {
    soundEngine.click();
    set((s) => ({
      previousScreen: s.screen,
      screen: 'how_to_play',
      activeStorage: null,
    }));
  },

  selectRecipe: (recipeId) => {
    soundEngine.click();
    set({ selectedRecipeId: recipeId });
  },

  startFreeCooking: (recipeId) => {
    const rid = recipeId ?? get().selectedRecipeId;
    const recipe = getRecipe(rid) ?? RECIPES[0];
    soundEngine.click();
    const stations = createInitialStations();
    stations.plate_1.vessel = recipe.vessel;
    stations.plate_2.vessel = recipe.vessel;

    const updatedSave: SaveData = {
      ...get().save,
      totalCookingSessions: get().save.totalCookingSessions + 1,
    };
    persistSaveData(updatedSave);

    const initialGuidance = computeGuidance({
      recipe,
      mode: 'free_cooking',
      held: null,
      stations,
      customers: [],
    });

    const isTouch = detectTouchDevice();
    set({
      mode: 'free_cooking',
      selectedRecipeId: recipe.id,
      screen: 'free_cooking',
      activeStorage: null,
      showRecipeDrawer: !isTouch,
      held: null,
      stations,
      elapsedSeconds: 0,
      lastResult: null,
      customers: [],
      guidance: initialGuidance,
      offscreenIndicator: null,
      save: updatedSave,
      prompt: null,
    });
    get().pushToast(
      isTouch ? `Cooking: ${recipe.name}!` : `Cooking: ${recipe.name}! Click kitchen to look around.`,
      'info'
    );
  },

  startRestaurantRush: () => {
    soundEngine.click();
    const stations = createInitialStations();
    const updatedSave: SaveData = {
      ...get().save,
      totalCookingSessions: get().save.totalCookingSessions + 1,
    };
    persistSaveData(updatedSave);

    const isTouch = detectTouchDevice();
    set({
      mode: 'restaurant_rush',
      screen: 'restaurant_rush',
      activeStorage: null,
      showRecipeDrawer: !isTouch,
      held: null,
      stations,
      elapsedSeconds: 0,
      lastRushSummary: null,
      customers: [],
      rushScore: 0,
      rushMoney: 0,
      rushServed: 0,
      rushLost: 0,
      rushCombo: 0,
      rushMaxCombo: 0,
      rushSatisfactionSum: 0,
      rushNextSpawnIn: 1.0,
      rushTimeSeconds: 0,
      save: updatedSave,
      prompt: null,
    });
    get().pushToast('Restaurant Rush OPEN! First customer arriving!', 'good');
  },

  togglePause: () => {
    const { screen, activeStorage } = get();
    if (activeStorage) {
      set({ activeStorage: null });
      return;
    }
    if (screen === 'free_cooking' || screen === 'restaurant_rush') {
      soundEngine.click();
      set({ previousScreen: screen, screen: 'pause', pointerLocked: false });
    } else if (screen === 'pause') {
      get().resumeGame();
    }
  },

  resumeGame: () => {
    const { mode } = get();
    soundEngine.click();
    set({
      screen: mode === 'free_cooking' ? 'free_cooking' : 'restaurant_rush',
      activeStorage: null,
    });
  },

  endRushShift: (reason = 'ended') => {
    const s = get();
    const totalDone = s.rushServed + s.rushLost;
    const avgSatisfaction =
      s.rushServed === 0 ? 0 : Math.round(s.rushSatisfactionSum / s.rushServed);
    const isNewHighScore = s.rushScore > s.save.rushHighScore;
    const updatedSave: SaveData = {
      ...s.save,
      rushHighScore: Math.max(s.save.rushHighScore, s.rushScore),
      totalCustomersServed: s.save.totalCustomersServed + s.rushServed,
      totalMoneyEarned: s.save.totalMoneyEarned + s.rushMoney,
      totalRecipesPrepared: s.save.totalRecipesPrepared + s.rushServed,
    };
    persistSaveData(updatedSave);

    const summary: RushSummary = {
      score: s.rushScore,
      highScore: updatedSave.rushHighScore,
      isNewHighScore,
      moneyEarned: s.rushMoney,
      ordersCompleted: totalDone,
      customersServed: s.rushServed,
      customersLost: s.rushLost,
      avgSatisfaction,
      durationSeconds: Math.round(s.rushTimeSeconds),
      maxCombo: s.rushMaxCombo,
      reason,
    };
    if (reason === 'overwhelmed') soundEngine.customerAngry();
    else soundEngine.bellDing();

    set({
      screen: 'rush_result',
      lastRushSummary: summary,
      save: updatedSave,
      pointerLocked: false,
      activeStorage: null,
    });
  },

  returnToMenu: () => {
    soundEngine.click();
    set({
      screen: 'menu',
      activeStorage: null,
      pointerLocked: false,
      held: null,
      prompt: null,
    });
  },

  setPointerLocked: (locked) => set({ pointerLocked: locked }),
  setActiveStorage: (storage) => {
    if (storage) soundEngine.pickup();
    set({ activeStorage: storage });
  },
  toggleRecipeDrawer: () => set((s) => ({ showRecipeDrawer: !s.showRecipeDrawer })),
  toggleGuidance: () => {
    const next = !get().save.settings.guidanceEnabled;
    get().updateSettings({ guidanceEnabled: next });
    get().pushToast(next ? 'Guided Cooking ON — follow the 3D arrow!' : 'Guided Cooking OFF', 'info');
  },
  replayGuidanceHint: () => {
    const g = get().guidance;
    if (!g) return;
    soundEngine.click();
    if (!get().save.settings.guidanceEnabled) {
      get().updateSettings({ guidanceEnabled: true });
    }
    set((s) => ({ guidancePulseTick: s.guidancePulseTick + 1 }));
    get().pushToast(`Step ${g.stepIndex}/${g.totalSteps}: ${g.instruction}`, 'info');
  },
  setOffscreenIndicator: (ind) => set({ offscreenIndicator: ind }),
  setPrompt: (prompt) => set({ prompt }),

  pushToast: (text, tone = 'info') => {
    const id = toastSeq++;
    set((s) => ({
      toasts: [...s.toasts.slice(-3), { id, text, tone }],
    }));
    window.setTimeout(() => {
      get().dismissToast(id);
    }, 3200);
  },

  dismissToast: (id) =>
    set((s) => ({
      toasts: s.toasts.filter((t) => t.id !== id),
    })),

  pickupIngredient: (ingredientId) => {
    const item = createIngredientItem(ingredientId);
    soundEngine.pickup();
    set((s) => ({
      held: {
        kind: 'ingredient',
        item,
        label: item.name,
      },
      activeStorage: null,
      pickupAnimTick: s.pickupAnimTick + 1,
    }));
    get().pushToast(`Picked up ${item.name}`, 'info');
  },

  clearHeld: () => set({ held: null }),

  cycleStationHeat: (stationId) => {
    const st = get().stations[stationId];
    if (!st || (st.type !== 'pan' && st.type !== 'pot' && st.type !== 'oven')) return;
    const heat = nextHeat(st.heat ?? 'medium');
    soundEngine.click();
    set((s) => ({
      stations: {
        ...s.stations,
        [stationId]: {
          ...s.stations[stationId],
          heat,
        },
      },
    }));
    get().pushToast(`${st.label} heat: ${heat.toUpperCase()}`, 'info');
  },

  toggleStationPower: (stationId) => {
    const st = get().stations[stationId];
    if (!st || (st.type !== 'pan' && st.type !== 'pot' && st.type !== 'oven')) return;
    const nextOn = !st.isOn;
    soundEngine.ignite();
    set((s) => ({
      stations: {
        ...s.stations,
        [stationId]: {
          ...s.stations[stationId],
          isOn: nextOn,
        },
      },
    }));
    get().pushToast(`${st.label} ${nextOn ? 'ON' : 'OFF'}`, nextOn ? 'good' : 'info');
  },

  interactStation: (stationId) => {
    const state = get();
    const { stations, held } = state;

    // Storage openers
    if (stationId === 'fridge') {
      set({ activeStorage: 'fridge' });
      soundEngine.pickup();
      return;
    }
    if (stationId === 'veg_basket') {
      set({ activeStorage: 'veg_basket' });
      soundEngine.pickup();
      return;
    }
    if (stationId === 'pantry') {
      set({ activeStorage: 'pantry' });
      soundEngine.pickup();
      return;
    }
    if (stationId === 'serve_bell') {
      if (state.mode === 'free_cooking') {
        state.serveFreeCookingDish();
      } else {
        state.pushToast('Bring a plated dish directly to a waiting Customer!', 'info');
      }
      return;
    }

    const st = stations[stationId];
    if (!st) return;

    // TRASH BIN
    if (st.type === 'trash') {
      if (held) {
        soundEngine.trash();
        set({ held: null });
        state.pushToast(`Discarded ${held.label}`, 'warn');
      } else {
        state.pushToast('Hands are empty', 'info');
      }
      return;
    }

    // SINK (WASH)
    if (st.type === 'sink') {
      if (!st.item && held?.kind === 'ingredient' && held.item) {
        const activeRecipe =
          state.mode === 'free_cooking'
            ? getRecipe(state.selectedRecipeId)
            : getRecipe(state.customers.find((c) => c.state === 'waiting' || c.state === 'entering')?.recipeId);
        const req = getRequirementForItem(activeRecipe, held.item.id);
        if (req && !req.mustWash && !getIngredient(held.item.id).washable) {
          state.pushToast(`${held.item.name} doesn't need washing! Follow the golden arrow.`, 'warn');
        }
        soundEngine.place();
        set((s) => ({
          held: null,
          stations: {
            ...s.stations,
            [stationId]: { ...st, item: held.item!, actionProgress: 0, isActive: false },
          },
        }));
        return;
      }
      if (st.item && !held) {
        if (st.item.wasWashed) {
          soundEngine.pickup();
          set((s) => ({
            held: { kind: 'ingredient', item: st.item!, label: st.item!.name },
            stations: {
              ...s.stations,
              [stationId]: { ...st, item: null, actionProgress: 0, isActive: false },
            },
          }));
          return;
        }
        // Wash step (3 clicks or smooth chunk)
        soundEngine.wash();
        const nextProg = Math.min(1, (st.actionProgress ?? 0) + 0.5);
        const now = performance.now();
        if (nextProg >= 1) {
          const washed: IngredientItem = {
            ...st.item,
            wasWashed: true,
            state: st.item.state === 'raw' ? 'washed' : st.item.state,
          };
          set((s) => ({
            waterAnimUntil: now + 700,
            stations: {
              ...s.stations,
              [stationId]: { ...st, item: washed, actionProgress: 1, isActive: false },
            },
          }));
          state.pushToast(`${washed.name} is clean & washed!`, 'good');
        } else {
          set((s) => ({
            waterAnimUntil: now + 600,
            stations: {
              ...s.stations,
              [stationId]: { ...st, actionProgress: nextProg, isActive: true },
            },
          }));
        }
        return;
      }
      if (st.item && held) {
        state.pushToast('Clear the sink first (press E with empty hands)', 'warn');
      }
      return;
    }

    // CHOPPING BOARD
    if (st.type === 'chopping') {
      if (!st.item && held?.kind === 'ingredient' && held.item) {
        const activeRecipe =
          state.mode === 'free_cooking'
            ? getRecipe(state.selectedRecipeId)
            : getRecipe(state.customers.find((c) => c.state === 'waiting' || c.state === 'entering')?.recipeId);
        const req = getRequirementForItem(activeRecipe, held.item.id);
        if (req?.mustWash && !held.item.wasWashed) {
          state.pushToast(`Tip: Wash ${held.item.name} in the Sink first for top quality!`, 'warn');
        } else if (req && !req.mustChop && !getIngredient(held.item.id).choppable) {
          state.pushToast(`${held.item.name} doesn't need chopping! Check the arrow.`, 'warn');
        }
        soundEngine.place();
        set((s) => ({
          held: null,
          stations: {
            ...s.stations,
            [stationId]: { ...st, item: held.item!, actionProgress: 0 },
          },
        }));
        return;
      }
      if (st.item && !held) {
        if (st.item.wasChopped) {
          soundEngine.pickup();
          set((s) => ({
            held: { kind: 'ingredient', item: st.item!, label: st.item!.name },
            stations: {
              ...s.stations,
              [stationId]: { ...st, item: null, actionProgress: 0 },
            },
            pickupAnimTick: s.pickupAnimTick + 1,
          }));
          return;
        }
        soundEngine.chop();
        const nextProg = Math.min(1, (st.actionProgress ?? 0) + 0.34);
        if (nextProg >= 1) {
          const chopped: IngredientItem = {
            ...st.item,
            wasChopped: true,
            state: st.item.state === 'raw' || st.item.state === 'washed' ? 'chopped' : st.item.state,
          };
          set((s) => ({
            chopAnimTick: s.chopAnimTick + 1,
            stations: {
              ...s.stations,
              [stationId]: { ...st, item: chopped, actionProgress: 1 },
            },
          }));
          state.pushToast(`${chopped.name} chopped! Press E to pick up.`, 'good');
        } else {
          set((s) => ({
            chopAnimTick: s.chopAnimTick + 1,
            stations: {
              ...s.stations,
              [stationId]: { ...st, actionProgress: nextProg },
            },
          }));
        }
        return;
      }
      return;
    }

    // MIXING BOWL
    if (st.type === 'mixing') {
      if (!st.item && held?.kind === 'ingredient' && held.item) {
        soundEngine.place();
        set((s) => ({
          held: null,
          stations: {
            ...s.stations,
            [stationId]: { ...st, item: held.item!, actionProgress: 0 },
          },
        }));
        return;
      }
      if (st.item && !held) {
        if (st.item.wasMixed) {
          soundEngine.pickup();
          set((s) => ({
            held: { kind: 'ingredient', item: st.item!, label: st.item!.name },
            stations: {
              ...s.stations,
              [stationId]: { ...st, item: null, actionProgress: 0 },
            },
          }));
          return;
        }
        soundEngine.mix();
        const nextProg = Math.min(1, (st.actionProgress ?? 0) + 0.5);
        const now = performance.now();
        if (nextProg >= 1) {
          const mixed: IngredientItem = {
            ...st.item,
            wasMixed: true,
            state: st.item.state === 'cooked' ? 'cooked' : 'mixed',
          };
          set((s) => ({
            mixAnimUntil: now + 700,
            stations: {
              ...s.stations,
              [stationId]: { ...st, item: mixed, actionProgress: 1 },
            },
          }));
          state.pushToast(`${mixed.name} mixed smoothly!`, 'good');
        } else {
          set((s) => ({
            mixAnimUntil: now + 600,
            stations: {
              ...s.stations,
              [stationId]: { ...st, actionProgress: nextProg },
            },
          }));
        }
      }
      return;
    }

    // BLENDER
    if (st.type === 'blender') {
      if (!st.item && held?.kind === 'ingredient' && held.item) {
        soundEngine.place();
        set((s) => ({
          held: null,
          stations: {
            ...s.stations,
            [stationId]: { ...st, item: held.item!, actionProgress: 0 },
          },
        }));
        return;
      }
      if (st.item && !held) {
        if (st.item.wasBlended) {
          soundEngine.pickup();
          set((s) => ({
            held: { kind: 'ingredient', item: st.item!, label: st.item!.name },
            stations: {
              ...s.stations,
              [stationId]: { ...st, item: null, actionProgress: 0 },
            },
          }));
          return;
        }
        soundEngine.blend();
        const nextProg = Math.min(1, (st.actionProgress ?? 0) + 0.5);
        const now = performance.now();
        if (nextProg >= 1) {
          const blended: IngredientItem = {
            ...st.item,
            wasBlended: true,
            state: 'mixed',
          };
          set((s) => ({
            blendAnimUntil: now + 800,
            stations: {
              ...s.stations,
              [stationId]: { ...st, item: blended, actionProgress: 1 },
            },
          }));
          state.pushToast(`${blended.name} blended fresh!`, 'good');
        } else {
          set((s) => ({
            blendAnimUntil: now + 700,
            stations: {
              ...s.stations,
              [stationId]: { ...st, actionProgress: nextProg },
            },
          }));
        }
      }
      return;
    }

    // COOKING STATIONS (PAN, POT, OVEN)
    if (st.type === 'pan' || st.type === 'pot' || st.type === 'oven') {
      if (!st.item && held?.kind === 'ingredient' && held.item) {
        const activeRecipe =
          state.mode === 'free_cooking'
            ? getRecipe(state.selectedRecipeId)
            : getRecipe(state.customers.find((c) => c.state === 'waiting' || c.state === 'entering')?.recipeId);
        const req = getRequirementForItem(activeRecipe, held.item.id);
        if (req?.cookStation && req.cookStation !== st.type) {
          state.pushToast(
            `Wrong station! ${held.item.name} belongs in the ${req.cookStation.toUpperCase()}!`,
            'warn'
          );
        } else if (req?.mustChop && !held.item.wasChopped) {
          state.pushToast(`Tip: Chop ${held.item.name} on the Board before cooking!`, 'warn');
        }
        const placedItem: IngredientItem = {
          ...held.item,
          cookStation: st.type,
          targetTemp: req?.targetTemp ?? 'medium',
          cookTemp: st.heat ?? 'medium',
          state: held.item.cookProgress >= 0.55 ? held.item.state : 'cooking',
        };
        soundEngine.ignite();
        set((s) => ({
          held: null,
          stations: {
            ...s.stations,
            [stationId]: {
              ...st,
              item: placedItem,
              isOn: true, // auto-ignite burner smoothly for satisfying feel; player can toggle/adjust heat
            },
          },
        }));
        state.pushToast(`Cooking ${placedItem.name} on ${(st.heat ?? 'medium').toUpperCase()} heat`, 'info');
        return;
      }

      if (st.item && !held) {
        soundEngine.pickup();
        const picked = st.item;
        set((s) => ({
          held: { kind: 'ingredient', item: picked, label: picked.name },
          stations: {
            ...s.stations,
            [stationId]: { ...st, item: null, isOn: false },
          },
          pickupAnimTick: s.pickupAnimTick + 1,
        }));
        return;
      }

      if (!st.item && !held) {
        state.toggleStationPower(stationId);
      }
      return;
    }

    // PLATE / ASSEMBLY STATION
    if (st.type === 'plate') {
      if (held?.kind === 'ingredient' && held.item) {
        soundEngine.plateClink();
        const nextItems = [...st.items, held.item];
        set((s) => ({
          held: null,
          stations: {
            ...s.stations,
            [stationId]: { ...st, items: nextItems },
          },
        }));
        state.pushToast(`Added ${held.item.name} to ${st.label} (${nextItems.length})`, 'good');
        return;
      }

      if (held?.kind === 'plated_dish' && held.items && st.items.length === 0) {
        soundEngine.plateClink();
        set((s) => ({
          held: null,
          stations: {
            ...s.stations,
            [stationId]: { ...st, items: held.items! },
          },
        }));
        return;
      }

      if (!held && st.items.length > 0) {
        soundEngine.pickup();
        const activeRecipe =
          state.mode === 'free_cooking' ? getRecipe(state.selectedRecipeId) : null;
        set((s) => ({
          held: {
            kind: 'plated_dish',
            items: st.items,
            vessel: activeRecipe?.vessel ?? st.vessel ?? 'plate',
            label: activeRecipe ? `${activeRecipe.name} Plate` : `Plated Dish (${st.items.length})`,
            recipeId: activeRecipe?.id,
          },
          stations: {
            ...s.stations,
            [stationId]: { ...st, items: [] },
          },
          pickupAnimTick: s.pickupAnimTick + 1,
        }));
        state.pushToast('Picked up plated dish! Bring to customer or Serve Bell.', 'info');
      }
    }
  },

  serveFreeCookingDish: (plateStationId) => {
    const s = get();
    const recipe = getRecipe(s.selectedRecipeId);
    if (!recipe) return;

    let items: IngredientItem[] = [];
    if (s.held?.kind === 'plated_dish' && s.held.items?.length) {
      items = s.held.items;
    } else if (plateStationId && s.stations[plateStationId]?.items.length) {
      items = s.stations[plateStationId].items;
    } else if (s.stations.plate_1.items.length) {
      items = s.stations.plate_1.items;
    } else if (s.stations.plate_2.items.length) {
      items = s.stations.plate_2.items;
    }

    if (items.length === 0) {
      s.pushToast('Plate your ingredients on the Center Island before serving!', 'warn');
      return;
    }

    const prevBest = s.save.bestScores[recipe.id] ?? 0;
    const evaluation = evaluateDish(recipe, items, s.elapsedSeconds, prevBest);

    const updatedSave: SaveData = {
      ...s.save,
      bestScores: {
        ...s.save.bestScores,
        [recipe.id]: Math.max(prevBest, evaluation.totalScore),
      },
      bestStars: {
        ...s.save.bestStars,
        [recipe.id]: Math.max(s.save.bestStars[recipe.id] ?? 0, evaluation.stars),
      },
      totalRecipesPrepared: s.save.totalRecipesPrepared + 1,
    };
    persistSaveData(updatedSave);

    soundEngine.bellDing();
    if (evaluation.totalScore >= 600) soundEngine.success();
    else soundEngine.customerAngry();

    set({
      lastResult: evaluation,
      lastPlatedItems: items,
      lastPlatedVessel: recipe.vessel,
      screen: 'recipe_result',
      save: updatedSave,
      pointerLocked: false,
      activeStorage: null,
      serveAnimTick: s.serveAnimTick + 1,
    });
  },

  interactCustomer: (slotIndex) => {
    const s = get();
    if (s.mode !== 'restaurant_rush') return;
    const cust = s.customers.find((c) => c.slotIndex === slotIndex && c.state === 'waiting');
    if (!cust) return;

    let dishItems: IngredientItem[] | null = null;
    let fromHeld = false;
    let fromPlateId: string | null = null;

    if (s.held?.kind === 'plated_dish' && s.held.items?.length) {
      dishItems = s.held.items;
      fromHeld = true;
    } else if (s.stations.plate_1.items.length && !s.held) {
      dishItems = s.stations.plate_1.items;
      fromPlateId = 'plate_1';
    } else if (s.stations.plate_2.items.length && !s.held) {
      dishItems = s.stations.plate_2.items;
      fromPlateId = 'plate_2';
    }

    const recipe = getRecipe(cust.recipeId);
    if (!recipe) return;

    if (!dishItems || dishItems.length === 0) {
      s.pushToast(`${cust.name} wants ${recipe.name}! Bring a plated dish.`, 'info');
      return;
    }

    const patienceRatio = cust.maxPatience > 0 ? cust.patience / cust.maxPatience : 0;
    const serviceElapsed = s.rushTimeSeconds - cust.arrivalTime;
    const evalRes = evaluateDish(recipe, dishItems, serviceElapsed, 0);

    // Clear the served dish
    const nextStations = { ...s.stations };
    if (fromPlateId) {
      nextStations[fromPlateId] = { ...nextStations[fromPlateId], items: [] };
    }

    const isAcceptable = evalRes.totalScore >= 380 && evalRes.ingredientPct >= 45;
    if (isAcceptable) {
      const nextCombo = s.rushCombo + 1;
      const comboMult = Math.min(2.2, 1 + (nextCombo - 1) * 0.2);
      const speedBonus = Math.round(patienceRatio * 120);
      const earnedScore = Math.round((evalRes.totalScore * 0.55 + speedBonus) * comboMult);
      const tip = evalRes.totalScore >= 820 ? Math.round(recipe.price * 0.45) : Math.round(patienceRatio * 4);
      const earnedMoney = recipe.price + tip;
      const satisfaction = Math.min(100, Math.round(evalRes.totalScore * 0.065 + patienceRatio * 35));

      soundEngine.bellDing();
      soundEngine.customerHappy();

      const updatedCust: CustomerOrder = {
        ...cust,
        state: 'leaving_happy',
        mood: 'celebrating',
        reactionText: evalRes.totalScore >= 850 ? 'AMAZING!! ★' : 'Yummy, thanks!',
        targetZ: 9.2,
      };

      set({
        held: fromHeld ? null : s.held,
        stations: nextStations,
        customers: s.customers.map((c) => (c.id === cust.id ? updatedCust : c)),
        rushScore: s.rushScore + earnedScore,
        rushMoney: s.rushMoney + earnedMoney,
        rushServed: s.rushServed + 1,
        rushCombo: nextCombo,
        rushMaxCombo: Math.max(s.rushMaxCombo, nextCombo),
        rushSatisfactionSum: s.rushSatisfactionSum + satisfaction,
        serveAnimTick: s.serveAnimTick + 1,
      });
      s.pushToast(
        `${cust.name} loved ${recipe.name}! +$${earnedMoney} (+${earnedScore} pts${nextCombo > 1 ? ` x${comboMult.toFixed(1)}` : ''})`,
        'good'
      );
    } else {
      // Wrong or burnt dish!
      soundEngine.customerAngry();
      const penalty = Math.min(s.rushScore, 60);
      const updatedCust: CustomerOrder = {
        ...cust,
        patience: Math.max(4, cust.patience - 16),
        mood: 'angry',
        reactionText: 'Wrong dish!',
      };
      set({
        held: fromHeld ? null : s.held,
        stations: nextStations,
        customers: s.customers.map((c) => (c.id === cust.id ? updatedCust : c)),
        rushScore: s.rushScore - penalty,
        rushCombo: 0,
      });
      s.pushToast(`${cust.name}: That wasn't a good ${recipe.name}! (-${penalty} pts)`, 'bad');
    }
  },

  tick: (dt) => {
    const s = get();
    if (s.screen !== 'free_cooking' && s.screen !== 'restaurant_rush') return;
    const safeDt = Math.min(0.08, Math.max(0, dt));
    if (safeDt <= 0) return;

    let stationsChanged = false;
    const nextStations: Record<string, StationState> = { ...s.stations };
    let toastToPush: { text: string; tone: ToastMsg['tone'] } | null = null;

    // Advance cooking stations
    for (const key of ['pan_1', 'pan_2', 'pot_1', 'pot_2', 'oven']) {
      const st = nextStations[key];
      if (!st || !st.isOn || !st.item) continue;
      if (st.item.state === 'burnt') continue;

      stationsChanged = true;
      const heat = st.heat ?? 'medium';
      const targetHeat = st.item.targetTemp ?? 'medium';
      const speedMult = HEAT_MULTIPLIER[heat];

      // Determine optimal cook duration from active recipe or default 7s
      const recipe =
        s.mode === 'free_cooking' ? getRecipe(s.selectedRecipeId) : null;
      const req = getRequirementForItem(recipe, st.item.id);
      const baseDur = req?.cookDuration ?? 7;

      const deltaProgress = (safeDt * speedMult) / baseDur;
      const prevProg = st.item.cookProgress;
      const nextProg = prevProg + deltaProgress;

      // Track how close burner heat is to target heat
      const tempMatch =
        heat === targetHeat ? 100 : (heat === 'low' && targetHeat === 'high') || (heat === 'high' && targetHeat === 'low') ? 55 : 80;
      const heatAcc =
        st.item.heatAccuracy == null ? tempMatch : st.item.heatAccuracy * 0.92 + tempMatch * 0.08;

      let nextState: IngredientState = st.item.state;
      if (nextProg >= 1.25) {
        nextState = 'burnt';
        soundEngine.burnt();
        toastToPush = { text: `${st.item.name} BURNT in ${st.label}!`, tone: 'bad' };
      } else if (nextProg >= 0.62) {
        nextState = 'cooked';
        if (prevProg < 0.62) {
          soundEngine.bellDing();
          toastToPush = { text: `${st.item.name} is COOKED! Pick it up now!`, tone: 'good' };
        }
      } else {
        nextState = 'undercooked';
      }

      if (st.type === 'pan') soundEngine.sizzleTick();
      if (st.type === 'pot') soundEngine.bubbleTick();

      nextStations[key] = {
        ...st,
        item: {
          ...st.item,
          cookProgress: nextProg,
          cookTemp: heat,
          heatAccuracy: heatAcc,
          state: nextState,
          quality:
            nextState === 'burnt'
              ? 18
              : nextState === 'cooked'
                ? Math.round(heatAcc)
                : 55,
        },
      };
    }

    if (s.mode === 'free_cooking') {
      const nextSt = stationsChanged ? nextStations : s.stations;
      const activeRec = getRecipe(s.selectedRecipeId);
      const nextGuidance = computeGuidance({
        recipe: activeRec,
        mode: s.mode,
        held: s.held,
        stations: nextSt,
        customers: s.customers,
      });
      const stepAdvanced =
        nextGuidance && s.guidance && nextGuidance.stepIndex > s.guidance.stepIndex;
      if (stepAdvanced) soundEngine.pickup();

      set({
        elapsedSeconds: s.elapsedSeconds + safeDt,
        stations: nextSt,
        guidance: nextGuidance,
        stepSuccessTick: stepAdvanced ? s.stepSuccessTick + 1 : s.stepSuccessTick,
      });
      if (toastToPush) get().pushToast(toastToPush.text, toastToPush.tone);
      return;
    }

    // === RESTAURANT RUSH MODE AI ===
    const rushTime = s.rushTimeSeconds + safeDt;
    let nextCustomers = s.customers.map((c) => ({ ...c }));
    let lostNow = 0;
    let scorePenalty = 0;
    let comboReset = false;

    for (const c of nextCustomers) {
      if (c.state === 'entering') {
        const dx = c.targetX - c.posX;
        const dz = c.targetZ - c.posZ;
        const dist = Math.hypot(dx, dz);
        const speed = 3.2;
        if (dist <= speed * safeDt) {
          c.posX = c.targetX;
          c.posZ = c.targetZ;
          c.state = 'waiting';
          c.arrivalTime = rushTime;
        } else {
          c.posX += (dx / dist) * speed * safeDt;
          c.posZ += (dz / dist) * speed * safeDt;
        }
      } else if (c.state === 'waiting') {
        c.patience = Math.max(0, c.patience - safeDt);
        const ratio = c.patience / c.maxPatience;
        let mood: CustomerMood = 'happy';
        if (ratio <= 0.22) mood = 'angry';
        else if (ratio <= 0.5) mood = 'impatient';
        else if (ratio <= 0.78) mood = 'neutral';
        c.mood = mood;

        if (c.patience <= 0) {
          c.state = 'leaving_angry';
          c.targetZ = 9.5;
          c.reactionText = 'Too slow!!';
          lostNow++;
          scorePenalty += 75;
          comboReset = true;
          soundEngine.customerAngry();
          toastToPush = { text: `${c.name} left angry! (-75 pts)`, tone: 'bad' };
        }
      } else if (c.state === 'leaving_happy' || c.state === 'leaving_angry') {
        const dz = c.targetZ - c.posZ;
        c.posZ += Math.sign(dz) * 3.8 * safeDt;
      }
    }

    // Remove customers that exited far behind the counter
    nextCustomers = nextCustomers.filter((c) => c.posZ < 9.0);

    // Dynamic capacity scaling
    const maxSimultaneous =
      s.rushScore >= 650 || s.rushServed >= 5
        ? 3
        : s.rushScore >= 220 || s.rushServed >= 2
          ? 2
          : 1;

    const activeCount = nextCustomers.filter(
      (c) => c.state === 'entering' || c.state === 'waiting'
    ).length;

    let spawnIn = s.rushNextSpawnIn - safeDt;
    if (activeCount < maxSimultaneous && spawnIn <= 0) {
      const takenSlots = new Set(
        nextCustomers
          .filter((c) => c.state === 'entering' || c.state === 'waiting')
          .map((c) => c.slotIndex)
      );
      const freeSlot = [1, 0, 2].find((idx) => !takenSlots.has(idx));
      if (freeSlot !== undefined) {
        const activeRecipeIds = nextCustomers
          .filter((c) => c.state === 'entering' || c.state === 'waiting')
          .map((c) => c.recipeId);
        const recipeId = pickRushRecipeId(s.rushScore, s.rushServed, activeRecipeIds);
        const recipe = getRecipe(recipeId)!;
        // Scale patience tightly as time and served count grow
        const difficultyFactor = Math.max(0.68, 1 - s.rushServed * 0.025);
        const maxPatience = Math.round((recipe.estimatedTime + 48) * difficultyFactor);
        const newCust: CustomerOrder = {
          id: `cust_${customerSeq++}`,
          slotIndex: freeSlot,
          name: randomItem(CUSTOMER_NAMES),
          recipeId,
          patience: maxPatience,
          maxPatience,
          mood: 'happy',
          state: 'entering',
          arrivalTime: rushTime,
          skinColor: randomItem(SKIN_COLORS),
          shirtColor: randomItem(SHIRT_COLORS),
          hairColor: randomItem(HAIR_COLORS),
          hatColor: randomItem(HAT_COLORS),
          accessory: randomItem(ACCESSORIES),
          posX: SLOT_X[freeSlot],
          posZ: 8.6,
          targetX: SLOT_X[freeSlot],
          targetZ: 5.0,
        };
        nextCustomers.push(newCust);
        soundEngine.newOrder();
        if (!toastToPush) {
          toastToPush = { text: `New order: ${recipe.name} (${newCust.name})`, tone: 'info' };
        }
        const minGap = Math.max(3.5, 9.0 - s.rushServed * 0.45);
        spawnIn = minGap;
      }
    }

    const totalLost = s.rushLost + lostNow;
    const rushSt = stationsChanged ? nextStations : s.stations;
    const focusCustomer =
      nextCustomers.find((c) => c.state === 'waiting') ??
      nextCustomers.find((c) => c.state === 'entering');
    const rushGuidance = computeGuidance({
      recipe: getRecipe(focusCustomer?.recipeId),
      mode: s.mode,
      held: s.held,
      stations: rushSt,
      customers: nextCustomers,
    });
    const rushAdvanced =
      rushGuidance &&
      s.guidance &&
      rushGuidance.recipeName === s.guidance.recipeName &&
      rushGuidance.stepIndex > s.guidance.stepIndex;

    set({
      stations: rushSt,
      customers: nextCustomers,
      rushTimeSeconds: rushTime,
      rushLost: totalLost,
      rushScore: Math.max(0, s.rushScore - scorePenalty),
      rushCombo: comboReset ? 0 : s.rushCombo,
      rushNextSpawnIn: spawnIn,
      guidance: rushGuidance,
      stepSuccessTick: rushAdvanced ? s.stepSuccessTick + 1 : s.stepSuccessTick,
    });

    if (toastToPush) get().pushToast(toastToPush.text, toastToPush.tone);

    if (totalLost >= s.rushMaxLost) {
      get().endRushShift('overwhelmed');
    }
  },

  updateSettings: (partial) => {
    const nextSettings: GameSettings = {
      ...get().save.settings,
      ...partial,
    };
    soundEngine.configure(
      nextSettings.masterVolume,
      nextSettings.sfxVolume,
      nextSettings.muted
    );
    const updatedSave: SaveData = {
      ...get().save,
      settings: nextSettings,
    };
    persistSaveData(updatedSave);
    set({ save: updatedSave });
  },

  resetAllProgress: () => {
    const fresh = resetSaveData();
    soundEngine.configure(
      fresh.settings.masterVolume,
      fresh.settings.sfxVolume,
      fresh.settings.muted
    );
    set({ save: fresh });
    get().pushToast('All saved scores & settings have been reset.', 'warn');
  },
}));

export function getIngredientEmoji(id: string): string {
  return getIngredient(id).emoji;
}
