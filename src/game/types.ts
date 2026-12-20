export type GameScreen =
  | 'TITLE'
  | 'CHAPTERS'
  | 'HANGAR'
  | 'RECORDS'
  | 'SETTINGS'
  | 'PLAYING'
  | 'PAUSED'
  | 'SUMMARY';

export type GameMode = 'CHAPTER' | 'ENDLESS';

export type MedalTier = 'NONE' | 'BRONZE' | 'SILVER' | 'GOLD';

export type ControlScheme = 'AUTO' | 'KEYBOARD' | 'TOUCH';

export interface BiomePalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sunColor: string;
  sunGlow: string;
  sunYRatio: number;
  cloudTop: string;
  cloudShadow: string;
  mountainFar: string;
  mountainMid: string;
  mountainNear: string;
  mistBottom: string;
  mistAccent: string;
  accent: string;
  accentSoft: string;
  structureDark: string;
  structureLight: string;
  hasLanterns?: boolean;
  hasEmbers?: boolean;
  hasWaves?: boolean;
  hasStars?: boolean;
  ambientTint: string;
}

export interface ChapterDef {
  id: string;
  index: number;
  title: string;
  region: string;
  length: number;
  windBase: number;
  gravityScale: number;
  goldTime: number;
  silverTime: number;
  bronzeTime: number;
  unlockCost: number;
  palette: BiomePalette;
  image?: string;
  hasCustomBanner?: boolean;
  description: string;
}

export interface KiteStats {
  lift: number;
  swing: number;
  dive: number;
  dash: number;
}

export interface KiteProfile {
  id: string;
  name: string;
  shape: 'SWALLOW' | 'ALBATROSS' | 'DART' | 'LOTUS' | 'SUNBIRD';
  cost: number;
  requiredShards?: number;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  sparColor: string;
  tailColor: string;
  stats: KiteStats;
  // Tuned physics modifiers
  glideFactor: number;
  grapplePull: number;
  diveAccel: number;
  dashPower: number;
  dashMaxCharges: number;
  dashRechargeSec: number;
  magnetRadius: number;
  maxIntegrity: number;
}

export interface TrailStyle {
  id: string;
  name: string;
  cost: number;
  description: string;
  ribbonPrimary: string;
  ribbonSecondary: string;
  sparkColor: string;
  tetherColor: string;
  tetherSurgeColor: string;
}

export type LevelObjectType =
  | 'ANCHOR'
  | 'RING'
  | 'SHARD'
  | 'THERMAL'
  | 'JETSTREAM'
  | 'STORM'
  | 'CRATE'
  | 'WINDMILL'
  | 'LANTERN_BOUNCE'
  | 'PILLAR'
  | 'BEACON';

export interface LevelObject {
  id: number;
  type: LevelObjectType;
  x: number;
  y: number;
  radius: number;
  // Optional geometry & state
  w?: number;
  h?: number;
  angle?: number;
  angularSpeed?: number;
  bladeLength?: number;
  bladeCount?: number;
  vx?: number;
  vy?: number;
  baseY?: number;
  bobAmp?: number;
  bobSpeed?: number;
  bobPhase?: number;
  strength?: number;
  shardSlot?: number; // 0, 1, 2 for chapters
  collected?: boolean;
  smashed?: boolean;
  triggered?: boolean;
  cooldown?: number;
  pulse?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'DOT' | 'SPARK' | 'RING' | 'FEATHER' | 'SPLINTER' | 'LEAF';
  rot: number;
  vrot: number;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface TailNode {
  x: number;
  y: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  visualPitch: number;
  radius: number;
  integrity: number;
  maxIntegrity: number;
  invulnTimer: number;
  dashCharges: number;
  dashMaxCharges: number;
  dashCooldown: number;
  dashTimer: number;
  isDiving: boolean;
  tetherAnchorId: number | null;
  tetherLength: number;
  tetherAnchorX: number;
  tetherAnchorY: number;
  tetherAge: number;
  inSweetSpot: boolean;
  coyoteSurgeTimer: number;
  tailLeft: TailNode[];
  tailRight: TailNode[];
  trailHistory: { x: number; y: number; boost: boolean }[];
  wingPhase: number;
}

export interface Settings {
  sfxVolume: number; // 0..1
  windVolume: number; // 0..1
  muted: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  controlScheme: ControlScheme;
}

export interface ChapterProgress {
  bestTime: number | null;
  bestScore: number;
  medal: MedalTier;
  shards: [boolean, boolean, boolean];
  clears: number;
}

export interface RunHistoryEntry {
  id: string;
  mode: GameMode;
  chapterId: string | null;
  label: string;
  score: number;
  distance: number;
  timeSec: number;
  medal: MedalTier;
  outcome: 'CLEARED' | 'CRASHED' | 'ENDED';
  timestamp: number;
}

export interface SaveData {
  version: number;
  notes: number;
  equippedKiteId: string;
  equippedTrailId: string;
  unlockedKiteIds: string[];
  unlockedTrailIds: string[];
  unlockedChapterIds: string[];
  chapters: Record<string, ChapterProgress>;
  endlessBestDistance: number;
  endlessBestScore: number;
  endlessBestCombo: number;
  totalDistance: number;
  totalRings: number;
  totalSurges: number;
  totalCrates: number;
  totalRuns: number;
  tutorialSeen: boolean;
  history: RunHistoryEntry[];
  settings: Settings;
}

export interface RunSummary {
  mode: GameMode;
  chapterId: string | null;
  chapterTitle: string;
  outcome: 'CLEARED' | 'CRASHED' | 'ENDED';
  score: number;
  distance: number;
  timeSec: number;
  ringsHit: number;
  surges: number;
  cratesSmashed: number;
  maxCombo: number;
  shardsCollected: [boolean, boolean, boolean];
  newShardsCount: number;
  medal: MedalTier;
  bestTimeBefore: number | null;
  isNewBestScore: boolean;
  isNewBestTime: boolean;
  isNewBestDistance: boolean;
  notesEarned: number;
  notesBreakdown: { label: string; value: number }[];
  nextChapterId: string | null;
}

export interface HudSnapshot {
  screen: GameScreen;
  mode: GameMode;
  chapterId: string | null;
  chapterTitle: string;
  chapterIndex: number;
  score: number;
  distance: number;
  targetDistance: number;
  progressRatio: number;
  timeSec: number;
  combo: number;
  maxCombo: number;
  integrity: number;
  maxIntegrity: number;
  dashCharges: number;
  dashMaxCharges: number;
  dashRechargeRatio: number;
  shardsCollected: [boolean, boolean, boolean];
  speedKmh: number;
  inSweetSpot: boolean;
  tethered: boolean;
  notesThisRun: number;
  swingsDone: number;
  biomeName: string;
  muted: boolean;
}
