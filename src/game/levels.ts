import { CHAPTERS } from './catalog';
import { ChapterDef, LevelObject } from './types';

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let nextObjId = 1;
function allocId(): number {
  return nextObjId++;
}

function anchor(x: number, y: number, bobAmp = 0, bobSpeed = 1.4, bobPhase = 0): LevelObject {
  return {
    id: allocId(),
    type: 'ANCHOR',
    x,
    y,
    baseY: y,
    radius: 17,
    bobAmp,
    bobSpeed,
    bobPhase,
    pulse: 0,
  };
}

function ring(x: number, y: number, radius = 38): LevelObject {
  return { id: allocId(), type: 'RING', x, y, radius, collected: false };
}

function shard(x: number, y: number, slot: number): LevelObject {
  return { id: allocId(), type: 'SHARD', x, y, radius: 22, shardSlot: slot, collected: false };
}

function thermal(x: number, y: number, w: number, h: number, strength = 980): LevelObject {
  return { id: allocId(), type: 'THERMAL', x, y, w, h, radius: w / 2, strength };
}

function jetstream(x: number, y: number, w: number, h: number, vx = 520, vy = -80): LevelObject {
  return { id: allocId(), type: 'JETSTREAM', x, y, w, h, radius: h / 2, vx, vy };
}

function storm(x: number, y: number, radius = 44): LevelObject {
  return { id: allocId(), type: 'STORM', x, y, radius, pulse: Math.random() * Math.PI * 2 };
}

function crate(x: number, y: number): LevelObject {
  return { id: allocId(), type: 'CRATE', x, y, w: 46, h: 46, radius: 28, smashed: false };
}

function windmill(x: number, y: number, bladeLength = 108, angularSpeed = 1.05): LevelObject {
  return {
    id: allocId(),
    type: 'WINDMILL',
    x,
    y,
    radius: bladeLength,
    bladeLength,
    bladeCount: 4,
    angle: Math.random() * Math.PI,
    angularSpeed,
  };
}

function lanternBounce(x: number, y: number): LevelObject {
  return { id: allocId(), type: 'LANTERN_BOUNCE', x, y, radius: 28, baseY: y, bobAmp: 12, bobSpeed: 1.8, bobPhase: x * 0.01, cooldown: 0 };
}

function pillar(x: number, y: number, w: number, h: number): LevelObject {
  return { id: allocId(), type: 'PILLAR', x, y, w, h, radius: w / 2 };
}

function beacon(x: number): LevelObject {
  return { id: allocId(), type: 'BEACON', x, y: 340, radius: 80, w: 120, h: 680, triggered: false };
}

export function buildChapterObjects(chapter: ChapterDef): LevelObject[] {
  nextObjId = 1;
  const objs: LevelObject[] = [];
  const L = chapter.length;

  switch (chapter.id) {
    case 'dawn_meadow': {
      // Gentle welcoming opening teaching arc + ring + anchor rhythm
      objs.push(ring(480, 320, 42));
      objs.push(anchor(760, 215));
      objs.push(ring(980, 305, 42));
      objs.push(ring(1190, 250, 40));
      objs.push(thermal(1390, 340, 120, 340, 920));
      objs.push(anchor(1710, 200));
      objs.push(ring(1900, 310, 40));
      objs.push(shard(2030, 165, 0)); // High joyful reward on clean release
      objs.push(ring(2180, 290, 40));
      objs.push(anchor(2460, 230));
      objs.push(jetstream(2660, 250, 380, 110, 560, -40));
      objs.push(ring(2900, 275, 42));
      objs.push(anchor(3240, 205));
      objs.push(crate(3520, 315));
      objs.push(ring(3520, 225, 38));
      objs.push(anchor(3840, 210));
      objs.push(lanternBounce(4040, 430));
      objs.push(shard(4230, 215, 1));
      objs.push(ring(4230, 345, 42));
      objs.push(anchor(4530, 200));
      objs.push(storm(4750, 420, 40));
      objs.push(ring(4780, 240, 40));
      objs.push(thermal(5040, 360, 125, 320, 980));
      objs.push(anchor(5350, 210));
      objs.push(ring(5560, 270, 40));
      objs.push(shard(5760, 170, 2));
      objs.push(ring(5820, 300, 42));
      objs.push(beacon(L));
      break;
    }

    case 'saltcliff_viaduct': {
      // Coastal viaduct arches, fast jetstreams, low skim waves
      objs.push(jetstream(460, 270, 400, 110, 620, -30));
      objs.push(ring(740, 265, 40));
      objs.push(anchor(1040, 215));
      objs.push(pillar(1280, 495, 72, 230));
      objs.push(ring(1315, 345, 40));
      objs.push(anchor(1600, 200));
      objs.push(ring(1820, 290, 40));
      objs.push(jetstream(1980, 420, 430, 105, 650, -90));
      objs.push(shard(2260, 435, 0)); // Low wave-skim shard!
      objs.push(pillar(2540, 455, 80, 270));
      objs.push(anchor(2590, 195));
      objs.push(ring(2860, 245, 38));
      objs.push(storm(3090, 210, 42));
      objs.push(ring(3110, 385, 40));
      objs.push(lanternBounce(3340, 475));
      objs.push(anchor(3580, 205));
      objs.push(crate(3840, 270));
      objs.push(crate(3840, 325));
      objs.push(jetstream(4020, 245, 420, 105, 650, -30));
      objs.push(ring(4320, 235, 38));
      objs.push(pillar(4620, 460, 74, 260));
      objs.push(shard(4655, 370, 1));
      objs.push(anchor(4860, 200));
      objs.push(storm(5130, 360, 44));
      objs.push(ring(5180, 205, 40));
      objs.push(anchor(5520, 225, 28, 1.8));
      objs.push(pillar(5820, 470, 74, 250));
      objs.push(ring(5855, 315, 38));
      objs.push(thermal(6140, 370, 130, 310, 1020));
      objs.push(anchor(6420, 205));
      objs.push(ring(6680, 280, 40));
      objs.push(shard(6920, 165, 2));
      objs.push(jetstream(6940, 285, 380, 105, 620, -40));
      objs.push(ring(7260, 290, 42));
      objs.push(beacon(L));
      break;
    }

    case 'millstone_gorge': {
      // Rotating cedar & brass windmills + sandstone thermals
      objs.push(ring(480, 300, 40));
      objs.push(anchor(790, 200));
      objs.push(windmill(1180, 440, 118, 0.95));
      objs.push(ring(1180, 210, 40));
      objs.push(anchor(1520, 205));
      objs.push(crate(1810, 295));
      objs.push(thermal(1960, 360, 120, 340, 1040));
      objs.push(shard(2020, 155, 0));
      objs.push(windmill(2380, 215, 112, -1.05));
      objs.push(ring(2380, 450, 40));
      objs.push(anchor(2680, 250));
      objs.push(lanternBounce(2920, 455));
      objs.push(ring(3160, 275, 40));
      objs.push(windmill(3560, 415, 122, 1.1));
      objs.push(anchor(3560, 165));
      objs.push(jetstream(3860, 255, 360, 100, 620, -30));
      objs.push(crate(4260, 240));
      objs.push(crate(4260, 296));
      objs.push(shard(4350, 268, 1));
      objs.push(anchor(4640, 205));
      objs.push(storm(4940, 430, 42));
      objs.push(windmill(5240, 240, 114, 1.15));
      objs.push(ring(5240, 455, 38));
      objs.push(anchor(5560, 235));
      objs.push(thermal(5860, 370, 125, 330, 1060));
      objs.push(ring(6060, 220, 40));
      objs.push(windmill(6420, 420, 124, -1.18));
      objs.push(anchor(6420, 165));
      objs.push(ring(6740, 250, 38));
      objs.push(storm(7020, 380, 44));
      objs.push(anchor(7280, 205));
      objs.push(shard(7560, 175, 2));
      objs.push(windmill(7780, 445, 115, 1.0));
      objs.push(ring(7920, 295, 40));
      objs.push(beacon(L));
      break;
    }

    case 'mistwood_lanterns': {
      // Drifting lantern bounce chains & twilight storm squalls
      objs.push(ring(490, 310, 40));
      objs.push(lanternBounce(760, 425));
      objs.push(ring(980, 265, 38));
      objs.push(anchor(1260, 200));
      objs.push(storm(1520, 370, 46));
      objs.push(ring(1540, 195, 38));
      objs.push(lanternBounce(1810, 450));
      objs.push(lanternBounce(2050, 385));
      objs.push(shard(2260, 205, 0));
      objs.push(anchor(2520, 215, 26, 1.7));
      objs.push(storm(2820, 240, 46));
      objs.push(lanternBounce(2860, 465));
      objs.push(ring(3120, 320, 40));
      objs.push(anchor(3420, 195));
      objs.push(pillar(3700, 470, 72, 260));
      objs.push(storm(3736, 165, 42));
      objs.push(ring(3736, 330, 38));
      objs.push(jetstream(3940, 310, 380, 100, 620, -40));
      objs.push(anchor(4440, 205, 32, 1.9, 1.1));
      objs.push(lanternBounce(4720, 445));
      objs.push(shard(4980, 265, 1));
      objs.push(storm(5220, 395, 46));
      objs.push(anchor(5440, 195));
      objs.push(windmill(5820, 400, 112, 1.12));
      objs.push(ring(5820, 185, 38));
      objs.push(lanternBounce(6140, 455));
      objs.push(lanternBounce(6390, 400));
      objs.push(storm(6660, 235, 44));
      objs.push(anchor(6920, 220, 28, 1.8));
      objs.push(thermal(7200, 355, 125, 330, 1040));
      objs.push(ring(7420, 205, 40));
      objs.push(storm(7700, 370, 48));
      objs.push(shard(7980, 185, 2));
      objs.push(anchor(8080, 255));
      objs.push(ring(8380, 290, 40));
      objs.push(beacon(L));
      break;
    }

    case 'cinder_spire': {
      // High-heat thermals, crate walls, volcanic spire pillars
      objs.push(jetstream(460, 300, 380, 110, 660, -50));
      objs.push(crate(900, 260));
      objs.push(crate(900, 316));
      objs.push(anchor(1180, 200));
      objs.push(pillar(1460, 420, 74, 300));
      objs.push(thermal(1580, 350, 120, 340, 1120));
      objs.push(ring(1640, 195, 38));
      objs.push(storm(1920, 355, 48));
      objs.push(anchor(2140, 190, 30, 2.0));
      objs.push(shard(2420, 150, 0));
      objs.push(windmill(2520, 415, 120, 1.25));
      objs.push(anchor(2840, 220));
      objs.push(jetstream(3040, 290, 400, 105, 680, -35));
      objs.push(crate(3520, 235));
      objs.push(crate(3520, 290));
      objs.push(crate(3520, 345));
      objs.push(ring(3720, 290, 38));
      objs.push(pillar(3980, 460, 82, 260));
      objs.push(storm(4020, 180, 44));
      objs.push(anchor(4260, 205));
      objs.push(thermal(4560, 360, 130, 340, 1140));
      objs.push(windmill(4880, 235, 118, -1.2));
      objs.push(shard(4880, 455, 1));
      objs.push(lanternBounce(5180, 480));
      objs.push(anchor(5440, 210, 32, 2.1));
      objs.push(storm(5760, 330, 48));
      objs.push(ring(5800, 175, 38));
      objs.push(jetstream(6020, 300, 420, 105, 690, -40));
      objs.push(windmill(6580, 405, 124, 1.28));
      objs.push(anchor(6580, 155));
      objs.push(crate(6960, 265));
      objs.push(crate(6960, 320));
      objs.push(pillar(7320, 440, 78, 280));
      objs.push(anchor(7560, 200));
      objs.push(storm(7860, 385, 48));
      objs.push(thermal(8080, 360, 125, 340, 1150));
      objs.push(shard(8300, 170, 2));
      objs.push(anchor(8560, 215));
      objs.push(ring(8920, 280, 40));
      objs.push(beacon(L));
      break;
    }

    case 'gale_crown':
    default: {
      // Summit finale combining moving anchors, twin windmills, storms, and jetstreams
      objs.push(jetstream(460, 275, 420, 105, 700, -40));
      objs.push(ring(780, 265, 38));
      objs.push(anchor(1080, 195, 32, 2.0));
      objs.push(windmill(1460, 415, 122, 1.32));
      objs.push(ring(1460, 185, 36));
      objs.push(storm(1820, 330, 48));
      objs.push(anchor(2040, 185, 30, 2.2, 0.8));
      objs.push(crate(2320, 235));
      objs.push(crate(2320, 290));
      objs.push(shard(2450, 155, 0));
      objs.push(pillar(2740, 455, 76, 265));
      objs.push(windmill(2800, 180, 108, -1.28));
      objs.push(lanternBounce(3120, 450));
      objs.push(anchor(3380, 200, 34, 2.1, 1.4));
      objs.push(storm(3680, 210, 48));
      objs.push(jetstream(3760, 405, 440, 105, 720, -60));
      objs.push(windmill(4380, 395, 126, 1.36));
      objs.push(anchor(4380, 150));
      objs.push(ring(4700, 225, 36));
      objs.push(storm(4980, 390, 50));
      objs.push(anchor(5260, 195, 34, 2.0));
      objs.push(crate(5580, 225));
      objs.push(crate(5580, 280));
      objs.push(crate(5580, 335));
      objs.push(shard(5740, 280, 1));
      objs.push(thermal(5980, 355, 125, 340, 1180));
      objs.push(windmill(6360, 210, 114, 1.3));
      objs.push(lanternBounce(6360, 470));
      objs.push(anchor(6720, 200, 30, 2.2));
      objs.push(pillar(7040, 445, 78, 275));
      objs.push(storm(7080, 175, 44));
      objs.push(jetstream(7320, 290, 440, 105, 720, -35));
      objs.push(windmill(7980, 420, 126, -1.35));
      objs.push(anchor(7980, 155));
      objs.push(storm(8360, 355, 48));
      objs.push(ring(8420, 195, 36));
      objs.push(anchor(8780, 205, 34, 2.3));
      objs.push(windmill(9160, 230, 116, 1.38));
      objs.push(lanternBounce(9160, 475));
      objs.push(thermal(9520, 360, 130, 340, 1180));
      objs.push(shard(9760, 155, 2));
      objs.push(anchor(9960, 210));
      objs.push(ring(10300, 280, 40));
      objs.push(beacon(L));
      break;
    }
  }

  return objs;
}

/**
 * Generates curated, traversable endless skyway chunks extending past cursorX.
 */
export function appendEndlessChunk(
  objects: LevelObject[],
  startX: number,
  chunkIndex: number
): number {
  const rng = createRng(9137 + chunkIndex * 7919);
  const difficulty = Math.min(1, chunkIndex / 14);
  const pick = Math.floor(rng() * 6);
  let x = startX;

  switch (pick) {
    case 0: {
      // Classic swing rhythm with bonus ring arc
      objects.push(anchor(x + 220, 195 + rng() * 55, difficulty > 0.35 ? 24 : 0, 1.7, rng() * 6));
      objects.push(ring(x + 410, 290 + rng() * 45, 40));
      if (rng() > 0.35) {
        objects.push(storm(x + 580, 420 + rng() * 60, 42 + difficulty * 6));
      }
      objects.push(ring(x + 640, 240 + rng() * 45, 40));
      x += 820;
      break;
    }
    case 1: {
      // Windmill gauntlet + safe anchor overhead
      const wy = rng() > 0.5 ? 425 : 220;
      const safeY = wy > 320 ? 175 : 445;
      objects.push(anchor(x + 190, 210));
      objects.push(windmill(x + 540, wy, 112 + difficulty * 16, (rng() > 0.5 ? 1 : -1) * (0.95 + difficulty * 0.45)));
      objects.push(ring(x + 540, safeY, 40));
      objects.push(anchor(x + 840, 205));
      x += 960;
      break;
    }
    case 2: {
      // Coastal jetstream + smashable crate cluster
      objects.push(jetstream(x + 120, 250 + rng() * 90, 390, 105, 620 + difficulty * 100, -45));
      objects.push(ring(x + 360, 260, 40));
      objects.push(crate(x + 640, 250));
      objects.push(crate(x + 640, 306));
      if (difficulty > 0.4) objects.push(crate(x + 640, 362));
      objects.push(anchor(x + 880, 205));
      x += 1000;
      break;
    }
    case 3: {
      // Lantern bounce valley
      objects.push(anchor(x + 180, 210));
      objects.push(lanternBounce(x + 420, 445));
      objects.push(storm(x + 480, 205, 42));
      objects.push(ring(x + 640, 275, 40));
      objects.push(lanternBounce(x + 840, 415));
      x += 980;
      break;
    }
    case 4: {
      // Thermal spire & stone viaduct pillar
      objects.push(pillar(x + 320, 465, 76, 260));
      objects.push(ring(x + 358, 330, 40));
      objects.push(thermal(x + 540, 355, 125, 340, 1050));
      objects.push(ring(x + 710, 215, 40));
      if (difficulty > 0.25) {
        objects.push(storm(x + 760, 395, 44));
      }
      objects.push(anchor(x + 920, 210));
      x += 1040;
      break;
    }
    default: {
      // Dual bobbing anchors with floating speed rings
      objects.push(anchor(x + 220, 200, 28, 1.8, 0.3));
      objects.push(ring(x + 430, 315, 40));
      objects.push(anchor(x + 640, 215, 30, 2.0, 2.1));
      objects.push(ring(x + 860, 270, 40));
      if (rng() > 0.45) {
        objects.push(storm(x + 460, 455, 42));
      }
      x += 980;
      break;
    }
  }

  return x;
}

export function endlessBiomeForDistance(distanceMeters: number): ChapterDef {
  // Rotate smoothly through all 6 painted biomes every 500m
  const idx = Math.floor(distanceMeters / 500) % CHAPTERS.length;
  return CHAPTERS[idx];
}
