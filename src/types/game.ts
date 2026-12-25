export type GameScreen =
  | 'menu'
  | 'cookbook'
  | 'free_cooking'
  | 'restaurant_rush'
  | 'pause'
  | 'recipe_result'
  | 'rush_result'
  | 'settings'
  | 'how_to_play';

export type GameMode = 'free_cooking' | 'restaurant_rush';

export type RecipeCategory =
  | 'FAST FOOD'
  | 'INDIAN FOOD'
  | 'KERALA SPECIALS'
  | 'MAIN COURSES'
  | 'BREAKFAST'
  | 'DESSERTS'
  | 'DRINKS';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type HeatLevel = 'low' | 'medium' | 'high';

export type IngredientState =
  | 'raw'
  | 'washed'
  | 'chopped'
  | 'mixed'
  | 'cooking'
  | 'undercooked'
  | 'cooked'
  | 'burnt';

export type StationType =
  | 'fridge'
  | 'veg_basket'
  | 'pantry'
  | 'sink'
  | 'chopping'
  | 'pan'
  | 'pot'
  | 'oven'
  | 'mixing'
  | 'blender'
  | 'plate'
  | 'bowl'
  | 'serve_bell'
  | 'customer_slot'
  | 'trash';

export type StorageGroup = 'fridge' | 'veg_basket' | 'pantry';

export type IngredientShape =
  | 'bun'
  | 'patty'
  | 'cheese'
  | 'sphere'
  | 'leaf'
  | 'stick'
  | 'wedge'
  | 'egg'
  | 'bottle'
  | 'bag'
  | 'flatbread'
  | 'cube'
  | 'bowl'
  | 'cake'
  | 'scoop'
  | 'cup'
  | 'noodle'
  | 'bread';

export interface IngredientDef {
  id: string;
  name: string;
  emoji: string;
  color: string;
  cookedColor?: string;
  accentColor?: string;
  storage: StorageGroup;
  shape: IngredientShape;
  washable?: boolean;
  choppable?: boolean;
  cookable?: boolean;
  defaultStation?: 'pan' | 'pot' | 'oven' | 'blender' | 'mixing';
  scale?: [number, number, number];
}

export interface IngredientItem {
  uid: string;
  id: string;
  name: string;
  state: IngredientState;
  cookProgress: number; // 0 -> 1.5+ (0.55..1.15 cooked ideal)
  cookTemp?: HeatLevel;
  targetTemp?: HeatLevel;
  cookStation?: 'pan' | 'pot' | 'oven' | 'blender' | 'mixing';
  wasWashed?: boolean;
  wasChopped?: boolean;
  wasMixed?: boolean;
  wasBlended?: boolean;
  heatAccuracy?: number; // 0..100
  quality: number; // 0..100
  contents?: IngredientItem[]; // for plated dish or mixed item
  sourceDishName?: string;
  recipeId?: string;
}

export interface RecipeIngredientReq {
  id: string;
  label?: string;
  qty?: number;
  mustWash?: boolean;
  mustChop?: boolean;
  mustMix?: boolean;
  mustBlend?: boolean;
  cookStation?: 'pan' | 'pot' | 'oven';
  targetTemp?: HeatLevel;
  cookDuration?: number; // seconds at optimal heat
  requiredState: IngredientState;
}

export type VesselType = 'plate' | 'bowl' | 'cup' | 'tall_glass';

export interface RecipeDef {
  id: string;
  name: string;
  category: RecipeCategory;
  difficulty: Difficulty;
  estimatedTime: number; // seconds
  price: number; // Restaurant Rush base price
  baseScore: number; // 1000 default
  vessel: VesselType;
  themeColor: string;
  accentColor: string;
  description: string;
  ingredients: RecipeIngredientReq[];
  equipment: StationType[];
  steps: string[];
  cookingNote: string;
}

export interface EvaluatedRecipeScore {
  recipeId: string;
  recipeName: string;
  totalScore: number; // 0..1000
  ingredientAccuracy: number; // 0..200
  preparationAccuracy: number; // 0..200
  cookingQuality: number; // 0..300
  completionScore: number; // 0..200
  timeBonus: number; // 0..100
  ingredientPct: number;
  prepPct: number;
  cookingPct: number;
  completionPct: number;
  elapsedSeconds: number;
  stars: number; // 1..5
  qualityLabel: 'Masterpiece!' | 'Delicious!' | 'Good' | 'Needs Work' | 'Disaster';
  isNewBest: boolean;
  previousBest: number;
  notes: string[];
}

export type CustomerMood = 'happy' | 'neutral' | 'impatient' | 'angry' | 'celebrating';

export type CustomerState = 'entering' | 'waiting' | 'served' | 'leaving_happy' | 'leaving_angry';

export interface CustomerOrder {
  id: string;
  slotIndex: number; // 0, 1, 2
  name: string;
  recipeId: string;
  patience: number; // remaining seconds
  maxPatience: number;
  mood: CustomerMood;
  state: CustomerState;
  arrivalTime: number;
  skinColor: string;
  shirtColor: string;
  hairColor: string;
  hatColor?: string;
  accessory: 'none' | 'cap' | 'chef' | 'beanie' | 'glasses';
  reactionText?: string;
  posZ: number;
  posX: number;
  targetX: number;
  targetZ: number;
}

export interface RushSummary {
  score: number;
  highScore: number;
  isNewHighScore: boolean;
  moneyEarned: number;
  ordersCompleted: number;
  customersServed: number;
  customersLost: number;
  avgSatisfaction: number;
  durationSeconds: number;
  maxCombo: number;
  reason: 'ended' | 'overwhelmed';
}

export interface GameSettings {
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  mouseSensitivity: number; // 0.3..2.0
  moveSensitivity: number; // 0.5..1.8
  graphicsQuality: 'low' | 'medium' | 'high';
  guidanceEnabled: boolean;
  mobileControls: 'auto' | 'on' | 'off';
}

export interface GuidanceStep {
  targetId: string;
  targetPos: [number, number, number];
  targetLabel: string;
  instruction: string;
  shortAction: string;
  stepIndex: number; // 1-based current step
  totalSteps: number; // total steps for recipe
  recipeName: string;
  tone: 'normal' | 'warning' | 'ready' | 'cook';
  stepKey: string; // changes when a step genuinely completes
}

export interface OffscreenIndicator {
  visible: boolean;
  onScreen: boolean;
  x: number; // normalized 0..1 screen X
  y: number; // normalized 0..1 screen Y
  angleDeg: number;
  distance: number;
  label: string;
  tone: GuidanceStep['tone'];
}

export interface SaveData {
  bestScores: Record<string, number>; // recipeId -> 0..1000
  bestStars: Record<string, number>; // recipeId -> 1..5
  totalRecipesPrepared: number;
  totalCookingSessions: number;
  rushHighScore: number;
  totalCustomersServed: number;
  totalMoneyEarned: number;
  settings: GameSettings;
}

export interface StationState {
  id: string;
  type: StationType;
  label: string;
  item: IngredientItem | null;
  items: IngredientItem[]; // used by mixing bowl, blender, plate
  isOn?: boolean;
  heat?: HeatLevel;
  actionProgress?: number; // wash / chop / mix / blend 0..1
  isActive?: boolean;
  vessel?: VesselType;
}

export interface HeldItem {
  kind: 'ingredient' | 'knife' | 'plated_dish';
  item?: IngredientItem;
  items?: IngredientItem[];
  vessel?: VesselType;
  label: string;
  recipeId?: string;
}

export interface InteractPrompt {
  stationId: string;
  title: string;
  action: string;
  secondary?: string;
  detail?: string;
  progress?: number;
  heat?: HeatLevel;
  isOn?: boolean;
  state?: IngredientState;
}
