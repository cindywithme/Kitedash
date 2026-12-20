import { CHAPTERS } from './catalog';
import { ChapterProgress, MedalTier, SaveData, Settings } from './types';

const STORAGE_KEY = 'kiteward_save_v1';
const SAVE_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  sfxVolume: 0.72,
  windVolume: 0.45,
  muted: false,
  reducedMotion:
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? true
      : false,
  highContrast: false,
  controlScheme: 'AUTO',
};

function makeEmptyChapterProgress(): ChapterProgress {
  return {
    bestTime: null,
    bestScore: 0,
    medal: 'NONE',
    shards: [false, false, false],
    clears: 0,
  };
}

export function createDefaultSave(): SaveData {
  const chapters: Record<string, ChapterProgress> = {};
  for (const ch of CHAPTERS) {
    chapters[ch.id] = makeEmptyChapterProgress();
  }
  return {
    version: SAVE_VERSION,
    notes: 80, // Small starter stipend so Hangar feels inviting once players play a run
    equippedKiteId: 'swallow',
    equippedTrailId: 'silk_gold',
    unlockedKiteIds: ['swallow'],
    unlockedTrailIds: ['silk_gold'],
    unlockedChapterIds: ['dawn_meadow', 'saltcliff_viaduct', 'millstone_gorge'],
    chapters,
    endlessBestDistance: 0,
    endlessBestScore: 0,
    endlessBestCombo: 0,
    totalDistance: 0,
    totalRings: 0,
    totalSurges: 0,
    totalCrates: 0,
    totalRuns: 0,
    tutorialSeen: false,
    history: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadSave(): SaveData {
  const fallback = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const chapters: Record<string, ChapterProgress> = {};
    for (const ch of CHAPTERS) {
      const existing = parsed.chapters?.[ch.id];
      chapters[ch.id] = {
        bestTime: typeof existing?.bestTime === 'number' ? existing.bestTime : null,
        bestScore: typeof existing?.bestScore === 'number' ? existing.bestScore : 0,
        medal: isMedal(existing?.medal) ? existing.medal : 'NONE',
        shards: Array.isArray(existing?.shards) && existing.shards.length === 3
          ? [Boolean(existing.shards[0]), Boolean(existing.shards[1]), Boolean(existing.shards[2])]
          : [false, false, false],
        clears: typeof existing?.clears === 'number' ? existing.clears : 0,
      };
    }

    const unlockedChapterIds = new Set<string>(fallback.unlockedChapterIds);
    if (Array.isArray(parsed.unlockedChapterIds)) {
      for (const id of parsed.unlockedChapterIds) {
        if (typeof id === 'string') unlockedChapterIds.add(id);
      }
    }

    const unlockedKiteIds = new Set<string>(['swallow']);
    if (Array.isArray(parsed.unlockedKiteIds)) {
      for (const id of parsed.unlockedKiteIds) {
        if (typeof id === 'string') unlockedKiteIds.add(id);
      }
    }

    const unlockedTrailIds = new Set<string>(['silk_gold']);
    if (Array.isArray(parsed.unlockedTrailIds)) {
      for (const id of parsed.unlockedTrailIds) {
        if (typeof id === 'string') unlockedTrailIds.add(id);
      }
    }

    const settings: Settings = {
      sfxVolume: clampNum(parsed.settings?.sfxVolume, 0, 1, DEFAULT_SETTINGS.sfxVolume),
      windVolume: clampNum(parsed.settings?.windVolume, 0, 1, DEFAULT_SETTINGS.windVolume),
      muted: Boolean(parsed.settings?.muted),
      reducedMotion: typeof parsed.settings?.reducedMotion === 'boolean'
        ? parsed.settings.reducedMotion
        : DEFAULT_SETTINGS.reducedMotion,
      highContrast: Boolean(parsed.settings?.highContrast),
      controlScheme:
        parsed.settings?.controlScheme === 'KEYBOARD' ||
        parsed.settings?.controlScheme === 'TOUCH' ||
        parsed.settings?.controlScheme === 'AUTO'
          ? parsed.settings.controlScheme
          : 'AUTO',
    };

    return {
      version: SAVE_VERSION,
      notes: typeof parsed.notes === 'number' && parsed.notes >= 0 ? Math.floor(parsed.notes) : fallback.notes,
      equippedKiteId: typeof parsed.equippedKiteId === 'string' && unlockedKiteIds.has(parsed.equippedKiteId)
        ? parsed.equippedKiteId
        : 'swallow',
      equippedTrailId: typeof parsed.equippedTrailId === 'string' && unlockedTrailIds.has(parsed.equippedTrailId)
        ? parsed.equippedTrailId
        : 'silk_gold',
      unlockedKiteIds: Array.from(unlockedKiteIds),
      unlockedTrailIds: Array.from(unlockedTrailIds),
      unlockedChapterIds: Array.from(unlockedChapterIds),
      chapters,
      endlessBestDistance: typeof parsed.endlessBestDistance === 'number' ? parsed.endlessBestDistance : 0,
      endlessBestScore: typeof parsed.endlessBestScore === 'number' ? parsed.endlessBestScore : 0,
      endlessBestCombo: typeof parsed.endlessBestCombo === 'number' ? parsed.endlessBestCombo : 0,
      totalDistance: typeof parsed.totalDistance === 'number' ? parsed.totalDistance : 0,
      totalRings: typeof parsed.totalRings === 'number' ? parsed.totalRings : 0,
      totalSurges: typeof parsed.totalSurges === 'number' ? parsed.totalSurges : 0,
      totalCrates: typeof parsed.totalCrates === 'number' ? parsed.totalCrates : 0,
      totalRuns: typeof parsed.totalRuns === 'number' ? parsed.totalRuns : 0,
      tutorialSeen: Boolean(parsed.tutorialSeen),
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 24) : [],
      settings,
    };
  } catch {
    return fallback;
  }
}

export function persistSave(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Storage quota or private mode - degrade cleanly without crashing gameplay
  }
}

export function resetSave(): SaveData {
  const fresh = createDefaultSave();
  fresh.notes = 0;
  persistSave(fresh);
  return fresh;
}

export function countCollectedShards(save: SaveData): number {
  let count = 0;
  for (const ch of CHAPTERS) {
    const p = save.chapters[ch.id];
    if (!p) continue;
    if (p.shards[0]) count++;
    if (p.shards[1]) count++;
    if (p.shards[2]) count++;
  }
  return count;
}

export function countMedals(save: SaveData): { gold: number; silver: number; bronze: number } {
  let gold = 0;
  let silver = 0;
  let bronze = 0;
  for (const ch of CHAPTERS) {
    const m = save.chapters[ch.id]?.medal;
    if (m === 'GOLD') gold++;
    else if (m === 'SILVER') silver++;
    else if (m === 'BRONZE') bronze++;
  }
  return { gold, silver, bronze };
}

export function medalRank(m: MedalTier): number {
  if (m === 'GOLD') return 3;
  if (m === 'SILVER') return 2;
  if (m === 'BRONZE') return 1;
  return 0;
}

function isMedal(v: unknown): v is MedalTier {
  return v === 'NONE' || v === 'BRONZE' || v === 'SILVER' || v === 'GOLD';
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || Number.isNaN(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}
