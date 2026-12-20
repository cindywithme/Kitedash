import { CLOUD_FLOOR_Y, WORLD_HEIGHT } from './physics';
import {
  BiomePalette,
  FloatingCallout,
  KiteProfile,
  LevelObject,
  Particle,
  PlayerState,
  TrailStyle,
} from './types';

export interface RenderContextState {
  time: number;
  cameraX: number;
  cameraY: number;
  viewW: number;
  viewH: number;
  scale: number;
  shakeX: number;
  shakeY: number;
  palette: BiomePalette;
  player: PlayerState;
  kite: KiteProfile;
  trail: TrailStyle;
  objects: LevelObject[];
  particles: Particle[];
  callouts: FloatingCallout[];
  bestAnchorId: number | null;
  highContrast: boolean;
  flashAlpha: number;
}

/**
 * Deterministic pseudo-random ridge generator for painterly parallax mountains.
 */
function mountainY(x: number, seed: number, base: number, amp: number): number {
  return (
    base -
    Math.abs(Math.sin(x * 0.0011 + seed)) * amp * 0.65 -
    Math.sin(x * 0.0029 + seed * 1.7) * amp * 0.25 -
    Math.sin(x * 0.0067 + seed * 3.1) * amp * 0.1
  );
}

export function renderWorld(ctx: CanvasRenderingContext2D, s: RenderContextState): void {
  const { viewW, viewH, palette, time, cameraX, cameraY, scale } = s;

  ctx.save();

  // 1. Sky gradient backdrop (fills full viewport seamlessly)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
  skyGrad.addColorStop(0, palette.skyTop);
  skyGrad.addColorStop(0.56, palette.skyMid);
  skyGrad.addColorStop(1, palette.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // Subtle stars for twilight & summit zenith
  if (palette.hasStars) {
    drawStars(ctx, viewW, viewH, time, cameraX);
  }

  // 2. Glowing sun / moon disc
  const sunX = viewW * 0.72 - ((cameraX * 0.006) % (viewW * 0.4));
  const sunY = viewH * palette.sunYRatio;
  const sunR = Math.min(viewW, viewH) * 0.085;
  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 4.2);
  halo.addColorStop(0, palette.sunGlow);
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 4.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle woodblock concentric halo ring
  ctx.strokeStyle = palette.sunGlow;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 1.45, 0, Math.PI * 2);
  ctx.stroke();

  // 3. Distant parallax cloud banks (behind mountains)
  drawClouds(ctx, viewW, viewH, cameraX * 0.08 + time * 8, palette, 0.72, viewH * 0.28, 3);

  // 4. Three layered mountain ridge silhouettes
  drawMountainLayer(ctx, viewW, viewH, cameraX * 0.07, 1.2, viewH * 0.74, viewH * 0.22, palette.mountainFar);
  drawMountainLayer(ctx, viewW, viewH, cameraX * 0.14, 3.8, viewH * 0.80, viewH * 0.18, palette.mountainMid);
  drawClouds(ctx, viewW, viewH, cameraX * 0.18 + time * 14, palette, 0.86, viewH * 0.62, 4);
  drawMountainLayer(ctx, viewW, viewH, cameraX * 0.24, 6.4, viewH * 0.86, viewH * 0.13, palette.mountainNear);

  // Ambient floating distant lanterns or volcanic embers
  if (palette.hasLanterns) {
    drawAmbientLanterns(ctx, viewW, viewH, time, cameraX);
  }
  if (palette.hasEmbers) {
    drawAmbientEmbers(ctx, viewW, viewH, time, cameraX);
  }

  // Enter world-space camera transform
  ctx.save();
  ctx.translate(s.shakeX, s.shakeY);
  ctx.scale(scale, scale);
  ctx.translate(-cameraX, -cameraY);

  const leftWorld = cameraX - 240;
  const rightWorld = cameraX + viewW / scale + 280;

  // 5. Subtle background wind lines for motion feel
  drawWindStreaks(ctx, leftWorld, rightWorld, time, s.player.vx);

  // 6. Background environmental objects (thermals, jetstreams, viaduct pillars, windmills, beacon arch back)
  for (let i = 0; i < s.objects.length; i++) {
    const obj = s.objects[i];
    if (obj.x + (obj.w ?? obj.radius) + 180 < leftWorld) continue;
    if (obj.x - (obj.w ?? obj.radius) - 180 > rightWorld) continue;

    switch (obj.type) {
      case 'THERMAL':
        drawThermal(ctx, obj, time, palette);
        break;
      case 'JETSTREAM':
        drawJetstream(ctx, obj, time, palette);
        break;
      case 'PILLAR':
        drawPillar(ctx, obj, palette, s.highContrast);
        break;
      case 'BEACON':
        drawBeacon(ctx, obj, time, palette);
        break;
      default:
        break;
    }
  }

  // 7. Foreground interactive world objects
  for (let i = 0; i < s.objects.length; i++) {
    const obj = s.objects[i];
    if (obj.x + (obj.w ?? obj.radius) + 140 < leftWorld) continue;
    if (obj.x - (obj.w ?? obj.radius) - 140 > rightWorld) continue;

    switch (obj.type) {
      case 'WINDMILL':
        drawWindmill(ctx, obj, palette, s.highContrast);
        break;
      case 'CRATE':
        if (!obj.smashed) drawCrate(ctx, obj, s.highContrast);
        break;
      case 'STORM':
        drawStorm(ctx, obj, time, s.highContrast);
        break;
      case 'LANTERN_BOUNCE':
        drawLanternBounce(ctx, obj, time, palette);
        break;
      case 'RING':
        if (!obj.collected) drawLanternRing(ctx, obj, time, palette, s.highContrast);
        break;
      case 'SHARD':
        if (!obj.collected) drawSunShard(ctx, obj, time);
        break;
      case 'ANCHOR':
        drawAnchor(
          ctx,
          obj,
          time,
          palette,
          obj.id === s.bestAnchorId,
          obj.id === s.player.tetherAnchorId,
          obj.id === s.player.tetherAnchorId && s.player.inSweetSpot,
          s.highContrast
        );
        break;
      default:
        break;
    }
  }

  // 8. Player wake ribbon & silk tether line
  drawPlayerTrail(ctx, s.player, s.trail);
  if (s.player.tetherAnchorId !== null) {
    drawTetherLine(ctx, s.player, s.trail, time);
  }

  // 9. Particles (behind/around kite)
  drawParticles(ctx, s.particles);

  // 10. Articulated paper kite & physics tails
  drawPlayerKite(ctx, s.player, s.kite, s.trail, time, s.highContrast);

  // 11. Foreground rolling cloud sea / ocean mist floor
  drawCloudFloor(ctx, leftWorld, rightWorld, time, palette);

  // 12. Floating score/action callouts
  drawCallouts(ctx, s.callouts);

  ctx.restore();

  // Subtle ambient warm/cool tint glaze
  ctx.fillStyle = palette.ambientTint;
  ctx.fillRect(0, 0, viewW, viewH);

  // Gentle screen-edge speed vignette during high momentum / surge flash
  const speedRatio = Math.max(0, Math.min(1, (Math.hypot(s.player.vx, s.player.vy) - 420) / 380));
  if (speedRatio > 0.05) {
    const vig = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      viewW * 0.34,
      viewW * 0.5,
      viewH * 0.5,
      viewW * 0.72
    );
    vig.addColorStop(0, 'rgba(255,255,255,0)');
    vig.addColorStop(1, `rgba(255, 232, 175, ${speedRatio * 0.14})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  if (s.flashAlpha > 0.01) {
    ctx.fillStyle = `rgba(255, 240, 198, ${s.flashAlpha})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  ctx.restore();
}

function drawStars(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, camX: number): void {
  ctx.fillStyle = 'rgba(255, 248, 224, 0.75)';
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 197 + 41 - camX * 0.02) % w + w) % w;
    const sy = (i * 89 + 23) % (h * 0.52);
    const twinkle = 0.35 + 0.65 * Math.sin(time * (1.2 + (i % 5) * 0.4) + i);
    ctx.globalAlpha = twinkle * 0.65;
    const r = i % 7 === 0 ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMountainLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  offsetX: number,
  seed: number,
  baseY: number,
  amp: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h + 10);
  const step = 28;
  for (let sx = 0; sx <= w + step; sx += step) {
    const y = mountainY(sx + offsetX, seed, baseY, amp);
    ctx.lineTo(sx, y);
  }
  ctx.lineTo(w, h + 10);
  ctx.closePath();
  ctx.fill();
}

function drawClouds(
  ctx: CanvasRenderingContext2D,
  w: number,
  _h: number,
  offsetX: number,
  palette: BiomePalette,
  alpha: number,
  bandY: number,
  count: number
): void {
  const span = w + 520;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    const cx = (((i * 460 + 180 - offsetX) % span) + span) % span - 240;
    const cy = bandY + Math.sin(i * 2.3) * 34;
    const cw = 150 + (i % 3) * 58;
    const ch = 44 + (i % 2) * 18;

    // Shadow underside
    ctx.fillStyle = palette.cloudShadow;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 9, cw * 0.56, ch * 0.55, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - cw * 0.28, cy + 12, cw * 0.34, ch * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.3, cy + 12, cw * 0.32, ch * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit warm crest
    ctx.fillStyle = palette.cloudTop;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw * 0.52, ch * 0.56, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - cw * 0.26, cy + 5, cw * 0.32, ch * 0.44, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.26, cy + 4, cw * 0.3, ch * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAmbientLanterns(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, camX: number): void {
  for (let i = 0; i < 16; i++) {
    const lx = ((i * 220 + 60 - camX * 0.16 + Math.sin(time * 0.5 + i) * 18) % (w + 80) + (w + 80)) % (w + 80) - 40;
    const ly = ((i * 97 - time * (10 + (i % 4) * 3)) % (h + 40) + (h + 40)) % (h + 40) - 20;
    const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 16);
    glow.addColorStop(0, 'rgba(255, 224, 140, 0.72)');
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFE8A3';
    ctx.fillRect(lx - 3, ly - 4, 6, 8);
  }
}

function drawAmbientEmbers(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, camX: number): void {
  for (let i = 0; i < 24; i++) {
    const ex = ((i * 151 - camX * 0.22 + Math.sin(time * 1.4 + i) * 24) % (w + 40) + (w + 40)) % (w + 40) - 20;
    const ey = ((h - ((i * 63 + time * (45 + (i % 5) * 12)) % (h + 40))) + h + 40) % (h + 40);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 210, 120, 0.72)' : 'rgba(255, 130, 72, 0.65)';
    ctx.beginPath();
    ctx.arc(ex, ey, 1.5 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWindStreaks(ctx: CanvasRenderingContext2D, leftX: number, rightX: number, time: number, speed: number): void {
  const alpha = Math.min(0.28, Math.max(0.08, (speed - 220) / 1400));
  ctx.strokeStyle = `rgba(255, 248, 232, ${alpha})`;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  const spacing = 210;
  const firstIdx = Math.floor(leftX / spacing);
  const lastIdx = Math.ceil(rightX / spacing);
  for (let i = firstIdx; i <= lastIdx; i++) {
    const baseY = ((Math.abs(i * 173) % 540) + 45);
    const sx = i * spacing - ((time * (140 + (i % 3) * 35)) % spacing);
    const len = 44 + (Math.abs(i * 31) % 60);
    ctx.beginPath();
    ctx.moveTo(sx, baseY);
    ctx.lineTo(sx + len, baseY + Math.sin(time * 2 + i) * 3);
    ctx.stroke();
  }
}

function drawThermal(ctx: CanvasRenderingContext2D, obj: LevelObject, time: number, palette: BiomePalette): void {
  const w = obj.w ?? 120;
  const h = obj.h ?? 340;
  const x = obj.x;
  const y = obj.y;

  const grad = ctx.createLinearGradient(x, y + h, x, y);
  grad.addColorStop(0, 'rgba(255, 248, 224, 0.24)');
  grad.addColorStop(0.6, 'rgba(255, 248, 224, 0.09)');
  grad.addColorStop(1, 'rgba(255, 248, 224, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x - w / 2, y, w, h);

  // Soft rising side wind ribbons
  ctx.strokeStyle = palette.accentSoft;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.55;
  for (let c = 0; c < 4; c++) {
    const prog = ((time * 0.95 + c * 0.25) % 1);
    const cy = y + h - prog * h;
    const cw = w * 0.34;
    ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.65;
    ctx.beginPath();
    ctx.moveTo(x - cw, cy + 12);
    ctx.lineTo(x, cy);
    ctx.lineTo(x + cw, cy + 12);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawJetstream(ctx: CanvasRenderingContext2D, obj: LevelObject, time: number, palette: BiomePalette): void {
  const w = obj.w ?? 380;
  const h = obj.h ?? 100;
  const grad = ctx.createLinearGradient(obj.x, obj.y, obj.x + w, obj.y);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.2, 'rgba(232, 248, 250, 0.20)');
  grad.addColorStop(0.8, 'rgba(232, 248, 250, 0.20)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(obj.x, obj.y - h / 2, w, h, h / 2);
  ctx.fill();

  // Flowing interior wind streaks & directional chevrons
  ctx.strokeStyle = palette.accentSoft;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const prog = (time * 1.45 + i * 0.25) % 1;
    const sx = obj.x + prog * (w - 30);
    const sy = obj.y - h * 0.26 + (i % 3) * (h * 0.26);
    ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.78;
    ctx.beginPath();
    ctx.moveTo(sx - 18, sy);
    ctx.lineTo(sx + 26, sy);
    ctx.moveTo(sx + 16, sy - 7);
    ctx.lineTo(sx + 27, sy);
    ctx.lineTo(sx + 16, sy + 7);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawPillar(ctx: CanvasRenderingContext2D, obj: LevelObject, palette: BiomePalette, highContrast: boolean): void {
  const w = obj.w ?? 72;
  const h = obj.h ?? 240;
  const x = obj.x;
  const y = obj.y;

  // Stone body
  ctx.fillStyle = palette.structureDark;
  ctx.fillRect(x, y, w, h);

  // Sunlit left bevel
  ctx.fillStyle = palette.structureLight;
  ctx.fillRect(x, y, Math.min(18, w * 0.28), h);

  // Fluted stone courses
  ctx.strokeStyle = 'rgba(255, 246, 224, 0.16)';
  ctx.lineWidth = 1.5;
  for (let ry = y + 26; ry < y + h; ry += 34) {
    ctx.beginPath();
    ctx.moveTo(x + 4, ry);
    ctx.lineTo(x + w - 4, ry);
    ctx.stroke();
  }

  // Carved stone cap cornice
  ctx.fillStyle = palette.structureLight;
  ctx.fillRect(x - 6, y - 4, w + 12, 16);
  ctx.strokeStyle = highContrast ? '#FFFFFF' : '#1E1A18';
  ctx.lineWidth = highContrast ? 2.5 : 1.5;
  ctx.strokeRect(x - 6, y - 4, w + 12, 16);
}

function drawWindmill(ctx: CanvasRenderingContext2D, obj: LevelObject, palette: BiomePalette, highContrast: boolean): void {
  const len = obj.bladeLength ?? 112;
  const count = obj.bladeCount ?? 4;
  const angle = obj.angle ?? 0;

  // Vertical support mast reaching down to cloud floor
  if (obj.y > 260) {
    ctx.fillStyle = palette.structureDark;
    ctx.fillRect(obj.x - 10, obj.y, 20, CLOUD_FLOOR_Y - obj.y + 80);
    ctx.fillStyle = palette.structureLight;
    ctx.fillRect(obj.x - 10, obj.y, 7, CLOUD_FLOOR_Y - obj.y + 80);
  } else {
    // Upper floating sky-mill mooring strut
    ctx.strokeStyle = palette.structureDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(obj.x, obj.y);
    ctx.lineTo(obj.x, -120);
    ctx.stroke();
  }

  // Spinning sails
  ctx.save();
  ctx.translate(obj.x, obj.y);
  ctx.rotate(angle);
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / count);

    // Timber spar
    ctx.fillStyle = '#4E311D';
    ctx.fillRect(-4, 0, 8, len);

    // Canvas sail vane
    ctx.fillStyle = '#F2E7CF';
    ctx.strokeStyle = highContrast ? '#DF4B3E' : '#5E3D22';
    ctx.lineWidth = highContrast ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.rect(3, 22, 22, len - 28);
    ctx.fill();
    ctx.stroke();

    // Cross lattice ribs
    ctx.strokeStyle = '#7A5434';
    ctx.lineWidth = 1.2;
    for (let r = 38; r < len - 12; r += 20) {
      ctx.beginPath();
      ctx.moveTo(3, r);
      ctx.lineTo(25, r);
      ctx.stroke();
    }

    // Bright warning crimson tip stripe for clear readability
    ctx.fillStyle = '#C93F35';
    ctx.fillRect(3, len - 16, 22, 10);

    ctx.restore();
  }
  ctx.restore();

  // Central burnished brass hub
  ctx.fillStyle = '#47301D';
  ctx.beginPath();
  ctx.arc(obj.x, obj.y, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E8B954';
  ctx.beginPath();
  ctx.arc(obj.x, obj.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFF3C4';
  ctx.beginPath();
  ctx.arc(obj.x - 3, obj.y - 3, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrate(ctx: CanvasRenderingContext2D, obj: LevelObject, highContrast: boolean): void {
  const w = obj.w ?? 46;
  const h = obj.h ?? 46;
  const x = obj.x - w / 2;
  const y = obj.y - h / 2;

  ctx.save();
  ctx.fillStyle = '#A86D3B';
  ctx.strokeStyle = highContrast ? '#FFD166' : '#4B2B13';
  ctx.lineWidth = highContrast ? 3 : 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.stroke();

  // Cross brace timber slats
  ctx.strokeStyle = '#6E4220';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 6);
  ctx.lineTo(x + w - 6, y + h - 6);
  ctx.moveTo(x + w - 6, y + 6);
  ctx.lineTo(x + 6, y + h - 6);
  ctx.stroke();

  // Gold smashable wind-seal diamond center
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.moveTo(obj.x, obj.y - 8);
  ctx.lineTo(obj.x + 8, obj.y);
  ctx.lineTo(obj.x, obj.y + 8);
  ctx.lineTo(obj.x - 8, obj.y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStorm(ctx: CanvasRenderingContext2D, obj: LevelObject, time: number, highContrast: boolean): void {
  const r = obj.radius;
  const flicker = Math.sin(time * 9 + (obj.pulse ?? 0));

  ctx.save();
  ctx.translate(obj.x, obj.y);

  // Outer hazard ring signifier (non-hue-only readability)
  ctx.strokeStyle = highContrast ? '#FFFFFF' : 'rgba(220, 96, 86, 0.45)';
  ctx.lineWidth = highContrast ? 2.5 : 1.5;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, r + 6, time * 0.4, time * 0.4 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Sculpted serrated dark storm bank
  ctx.fillStyle = '#252638';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.arc(-r * 0.46, r * 0.14, r * 0.56, 0, Math.PI * 2);
  ctx.arc(r * 0.46, r * 0.16, r * 0.54, 0, Math.PI * 2);
  ctx.arc(-r * 0.22, -r * 0.34, r * 0.5, 0, Math.PI * 2);
  ctx.arc(r * 0.24, -r * 0.28, r * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Subtle top rim highlight
  ctx.fillStyle = '#40455E';
  ctx.beginPath();
  ctx.arc(-r * 0.18, -r * 0.34, r * 0.32, 0, Math.PI * 2);
  ctx.arc(r * 0.16, -r * 0.28, r * 0.28, 0, Math.PI * 2);
  ctx.fill();

  // Crisp lightning bolt warning glyph in center
  ctx.fillStyle = flicker > 0.7 ? '#FFF3B0' : '#E8735A';
  ctx.beginPath();
  ctx.moveTo(4, -15);
  ctx.lineTo(-9, 2);
  ctx.lineTo(-1, 2);
  ctx.lineTo(-5, 16);
  ctx.lineTo(10, -2);
  ctx.lineTo(2, -2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawLanternBounce(ctx: CanvasRenderingContext2D, obj: LevelObject, time: number, palette: BiomePalette): void {
  const pulse = (obj.cooldown ?? 0) > 0 ? 1.2 : 1 + Math.sin(time * 3 + obj.x * 0.01) * 0.04;
  ctx.save();
  ctx.translate(obj.x, obj.y);
  ctx.scale(pulse, pulse);

  // Warm ambient aura
  const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, obj.radius * 2.1);
  halo.addColorStop(0, 'rgba(255, 200, 105, 0.55)');
  halo.addColorStop(1, 'rgba(255, 160, 70, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, obj.radius * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Round plump paper lantern cushion
  ctx.fillStyle = '#F28E44';
  ctx.strokeStyle = '#6E3219';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, obj.radius, obj.radius * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner bright glow core
  ctx.fillStyle = '#FFE4A3';
  ctx.beginPath();
  ctx.ellipse(0, 0, obj.radius * 0.54, obj.radius * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brass top & bottom collars + upward bounce chevron hint
  ctx.fillStyle = palette.structureDark;
  ctx.fillRect(-10, -obj.radius * 0.94, 20, 6);
  ctx.fillRect(-8, obj.radius * 0.78, 16, 6);

  ctx.strokeStyle = '#6E3219';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-7, 3);
  ctx.lineTo(0, -5);
  ctx.lineTo(7, 3);
  ctx.stroke();

  ctx.restore();
}

function drawLanternRing(
  ctx: CanvasRenderingContext2D,
  obj: LevelObject,
  time: number,
  palette: BiomePalette,
  highContrast: boolean
): void {
  const r = obj.radius;
  const bob = Math.sin(time * 2.4 + obj.x * 0.01) * 4;
  ctx.save();
  ctx.translate(obj.x, obj.y + bob);

  // Soft radiant interior wash
  const glow = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * 1.4);
  glow.addColorStop(0, 'rgba(255, 226, 148, 0.25)');
  glow.addColorStop(1, 'rgba(255, 226, 148, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Perspective oval hoop (slightly narrow horizontally so player feels flying THROUGH it)
  ctx.strokeStyle = '#4E3119';
  ctx.lineWidth = highContrast ? 8 : 6.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.42, r, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = highContrast ? 4.5 : 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.42, r, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Bright front sheen
  ctx.strokeStyle = '#FFF5D2';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.42, r, 0, -Math.PI * 0.4, Math.PI * 0.4);
  ctx.stroke();

  // Tiny hanging tassel lantern at bottom
  ctx.fillStyle = '#DF4B3E';
  ctx.fillRect(-3.5, r - 1, 7, 10);
  ctx.fillStyle = '#FFE59E';
  ctx.fillRect(-1.5, r + 2, 3, 4);

  ctx.restore();
}

function drawSunShard(ctx: CanvasRenderingContext2D, obj: LevelObject, time: number): void {
  const pulse = 1 + Math.sin(time * 4 + obj.x * 0.02) * 0.09;
  const rot = Math.sin(time * 2 + obj.x) * 0.14;
  ctx.save();
  ctx.translate(obj.x, obj.y + Math.sin(time * 3 + obj.x * 0.01) * 6);

  // Rotating rays aura
  const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
  halo.addColorStop(0, 'rgba(255, 224, 120, 0.72)');
  halo.addColorStop(1, 'rgba(255, 200, 80, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(rot);
  ctx.scale(pulse, pulse);

  // Outer brass diamond
  ctx.fillStyle = '#F5B83D';
  ctx.strokeStyle = '#5C3A14';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(15, 0);
  ctx.lineTo(0, 22);
  ctx.lineTo(-15, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright facet inner core
  ctx.fillStyle = '#FFF5CC';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(6, -2);
  ctx.lineTo(0, 12);
  ctx.lineTo(-6, -2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawAnchor(
  ctx: CanvasRenderingContext2D,
  obj: LevelObject,
  time: number,
  _palette: BiomePalette,
  isTarget: boolean,
  isTethered: boolean,
  isSweetSpot: boolean,
  highContrast: boolean
): void {
  ctx.save();
  ctx.translate(obj.x, obj.y);

  // Hanging silk pennant ribbon underneath anchor
  ctx.strokeStyle = isTethered ? '#FFD166' : 'rgba(223, 75, 62, 0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, obj.radius);
  ctx.quadraticCurveTo(
    -12 + Math.sin(time * 4.5 + obj.id) * 6,
    obj.radius + 14,
    -24 + Math.cos(time * 4 + obj.id) * 8,
    obj.radius + 22
  );
  ctx.stroke();

  // Subtle brass sky-buoy cross struts
  ctx.strokeStyle = '#4E331A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -obj.radius - 10);
  ctx.lineTo(0, -obj.radius);
  ctx.stroke();
  ctx.fillStyle = '#FBF6EC';
  ctx.beginPath();
  ctx.arc(0, -obj.radius - 12, 4, 0, Math.PI * 2);
  ctx.fill();

  // Reachable target reticle halo
  if (isTarget || isTethered) {
    const rPulse = obj.radius + (isSweetSpot ? 18 : 11) + Math.sin(time * 10) * 3;
    ctx.strokeStyle = isSweetSpot ? '#FFE066' : isTethered ? '#FFD166' : 'rgba(255, 240, 190, 0.85)';
    ctx.lineWidth = isSweetSpot ? 3.5 : 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, rPulse, 0, Math.PI * 2);
    ctx.stroke();

    // Sweet-spot expanding diamond shimmer cues (signifies: RELEASE NOW!)
    if (isSweetSpot) {
      const glow = ctx.createRadialGradient(0, 0, obj.radius, 0, 0, obj.radius + 36);
      glow.addColorStop(0, 'rgba(255, 224, 102, 0.55)');
      glow.addColorStop(1, 'rgba(255, 224, 102, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, obj.radius + 36, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Main brass ring
  ctx.fillStyle = '#2B1F14';
  ctx.beginPath();
  ctx.arc(0, 0, obj.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isSweetSpot ? '#FFF099' : '#E8B954';
  ctx.lineWidth = highContrast ? 6.5 : 5;
  ctx.beginPath();
  ctx.arc(0, 0, obj.radius - 3, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp inner brass eyelet
  ctx.fillStyle = isTethered ? '#FFF5CC' : '#FBF6EC';
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBeacon(ctx: CanvasRenderingContext2D, obj: LevelObject, time: number, palette: BiomePalette): void {
  const x = obj.x;
  ctx.save();

  // Sweeping warm golden finish beam skyward
  const beamGrad = ctx.createLinearGradient(x, CLOUD_FLOOR_Y, x, -80);
  beamGrad.addColorStop(0, 'rgba(255, 224, 128, 0.42)');
  beamGrad.addColorStop(0.65, 'rgba(255, 224, 128, 0.14)');
  beamGrad.addColorStop(1, 'rgba(255, 224, 128, 0)');
  ctx.fillStyle = beamGrad;
  ctx.fillRect(x - 42, -100, 84, CLOUD_FLOOR_Y + 180);

  // Twin ceremonial brass-topped stone gate pillars
  ctx.fillStyle = palette.structureDark;
  ctx.fillRect(x - 16, 40, 32, CLOUD_FLOOR_Y + 80);
  ctx.fillStyle = palette.structureLight;
  ctx.fillRect(x - 16, 40, 10, CLOUD_FLOOR_Y + 80);

  // Arch lantern crown
  const pulse = 1 + Math.sin(time * 4) * 0.08;
  const glow = ctx.createRadialGradient(x, 120, 8, x, 120, 95 * pulse);
  glow.addColorStop(0, 'rgba(255, 238, 165, 0.9)');
  glow.addColorStop(1, 'rgba(255, 200, 90, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, 120, 95 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#E8B954';
  ctx.beginPath();
  ctx.arc(x, 120, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFF9DF';
  ctx.beginPath();
  ctx.arc(x, 120, 15, 0, Math.PI * 2);
  ctx.fill();

  // Fluttering crimson victory banners down gate
  for (let i = 0; i < 4; i++) {
    const by = 180 + i * 95;
    ctx.fillStyle = i % 2 === 0 ? '#DF4B3E' : '#E8B954';
    ctx.beginPath();
    ctx.moveTo(x - 16, by);
    ctx.lineTo(x - 58 + Math.sin(time * 5 + i) * 8, by + 16);
    ctx.lineTo(x - 16, by + 30);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawPlayerTrail(ctx: CanvasRenderingContext2D, p: PlayerState, trail: TrailStyle): void {
  const hist = p.trailHistory;
  if (hist.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < hist.length; i++) {
    const a = hist[i - 1];
    const b = hist[i];
    const t = i / hist.length;
    ctx.strokeStyle = b.boost ? trail.sparkColor : trail.ribbonPrimary;
    ctx.globalAlpha = t * (b.boost ? 0.65 : 0.34);
    ctx.lineWidth = (b.boost ? 7 : 3.5) * t;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTetherLine(ctx: CanvasRenderingContext2D, p: PlayerState, trail: TrailStyle, time: number): void {
  const ax = p.tetherAnchorX;
  const ay = p.tetherAnchorY;
  const dx = ax - p.x;
  const dy = ay - p.y;
  const dist = Math.hypot(dx, dy);
  const sag = Math.max(0, (p.tetherLength - dist) * 0.42);

  const mx = (p.x + ax) * 0.5;
  const my = (p.y + ay) * 0.5 + sag;

  ctx.save();
  if (p.inSweetSpot) {
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.45)';
    ctx.lineWidth = 8 + Math.sin(time * 16) * 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(mx, my, ax, ay);
    ctx.stroke();
  }

  ctx.strokeStyle = p.inSweetSpot ? trail.tetherSurgeColor : trail.tetherColor;
  ctx.lineWidth = p.inSweetSpot ? 3.5 : 2.6;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.quadraticCurveTo(mx, my, ax, ay);
  ctx.stroke();
  ctx.restore();
}

function drawPlayerKite(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  kite: KiteProfile,
  trail: TrailStyle,
  time: number,
  highContrast: boolean
): void {
  // Flashing invulnerability feedback
  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 14) % 2 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    drawKiteTails(ctx, p, kite, trail);
    drawKiteBody(ctx, p.x, p.y, p.visualPitch, p.isDiving ? 0.85 : 1, p.wingPhase, kite, p.dashTimer > 0, highContrast);
    ctx.restore();
    return;
  }

  drawKiteTails(ctx, p, kite, trail);
  drawKiteBody(ctx, p.x, p.y, p.visualPitch, p.isDiving ? 0.82 : 1, p.wingPhase, kite, p.dashTimer > 0, highContrast);

  // Subtle dive airflow arc around nose when Snap-Diving
  if (p.isDiving) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.visualPitch);
    ctx.strokeStyle = 'rgba(255, 248, 224, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(6, 0, 24, -0.75, 0.75);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle golden pulse ring during active Gale Dash
  if (p.dashTimer > 0) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.visualPitch);
    ctx.strokeStyle = trail.sparkColor;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(4 + Math.sin(time * 30) * 2, 0, 26, -1.0, 1.0);
    ctx.stroke();
    ctx.restore();
  }
}

function drawKiteTails(ctx: CanvasRenderingContext2D, p: PlayerState, kite: KiteProfile, trail: TrailStyle): void {
  const drawRibbon = (nodes: { x: number; y: number }[], color: string, width: number) => {
    if (nodes.length < 2) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < nodes.length; i++) {
      const t = 1 - i / nodes.length;
      ctx.lineWidth = Math.max(1.2, width * t);
      ctx.globalAlpha = 0.25 + t * 0.72;
      ctx.beginPath();
      ctx.moveTo(nodes[i - 1].x, nodes[i - 1].y);
      ctx.lineTo(nodes[i].x, nodes[i].y);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawRibbon(p.tailLeft, trail.ribbonPrimary || kite.tailColor, 4.5);
  drawRibbon(p.tailRight, trail.ribbonSecondary || kite.primaryColor, 3.2);
}

export function drawKiteBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  wingScaleY: number,
  wingPhase: number,
  kite: KiteProfile,
  dashing: boolean,
  highContrast: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const flap = 1 + Math.sin(wingPhase) * 0.06;
  ctx.scale(1, wingScaleY * flap);

  // Subtle drop aura for instant silhouette separation
  if (dashing) {
    ctx.shadowColor = kite.tailColor;
    ctx.shadowBlur = 16;
  }

  const outlineColor = highContrast ? '#FFFFFF' : '#26180F';
  const outlineW = highContrast ? 2.4 : 1.8;

  switch (kite.shape) {
    case 'ALBATROSS': {
      // Wide sweeping soaring wings
      ctx.fillStyle = kite.primaryColor;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = outlineW;
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.lineTo(-4, -27);
      ctx.lineTo(-16, -18);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-16, 18);
      ctx.lineTo(-4, 27);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = kite.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(-2, -11);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-2, 11);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'DART': {
      // Compact swept delta needle kite
      ctx.fillStyle = kite.primaryColor;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = outlineW;
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.lineTo(-18, -16);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-18, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = kite.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-10, -8);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-10, 8);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'LOTUS': {
      // Layered scalloped silk petals
      ctx.fillStyle = kite.primaryColor;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = outlineW;
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.quadraticCurveTo(10, -24, -14, -20);
      ctx.quadraticCurveTo(-6, -8, -18, 0);
      ctx.quadraticCurveTo(-6, 8, -14, 20);
      ctx.quadraticCurveTo(10, 24, 24, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = kite.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.quadraticCurveTo(4, -11, -10, -7);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-10, 7);
      ctx.quadraticCurveTo(4, 11, 18, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'SUNBIRD': {
      // Ornate winged diamond crest
      ctx.fillStyle = kite.secondaryColor;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = outlineW;
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.lineTo(0, -26);
      ctx.lineTo(-20, -14);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-20, 14);
      ctx.lineTo(0, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = kite.primaryColor;
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(0, -16);
      ctx.lineTo(-10, 0);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'SWALLOW':
    default: {
      // Classic crisp paper diamond-swallow kite
      ctx.fillStyle = kite.primaryColor;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = outlineW;
      ctx.beginPath();
      ctx.moveTo(25, 0);
      ctx.lineTo(-3, -21);
      ctx.lineTo(-17, -12);
      ctx.lineTo(-9, 0);
      ctx.lineTo(-17, 12);
      ctx.lineTo(-3, 21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cream inner wing panels
      ctx.fillStyle = kite.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(-2, -10);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-2, 10);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  // Bamboo spar frame
  ctx.strokeStyle = kite.sparColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(24, 0);
  ctx.moveTo(-2, -18);
  ctx.lineTo(-2, 18);
  ctx.stroke();

  // Bright brass nose pin
  ctx.fillStyle = '#FFE8A3';
  ctx.beginPath();
  ctx.arc(22, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawCloudFloor(
  ctx: CanvasRenderingContext2D,
  leftX: number,
  rightX: number,
  time: number,
  palette: BiomePalette
): void {
  const step = 96;
  const start = Math.floor(leftX / step) * step - step;
  const end = rightX + step;

  // Lower opaque sea/mist bed
  const grad = ctx.createLinearGradient(0, CLOUD_FLOOR_Y - 12, 0, WORLD_HEIGHT + 120);
  grad.addColorStop(0, palette.mistAccent);
  grad.addColorStop(0.28, palette.mistBottom);
  grad.addColorStop(1, palette.mountainNear);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(start, WORLD_HEIGHT + 140);
  for (let x = start; x <= end; x += step) {
    const wave = palette.hasWaves
      ? Math.sin(x * 0.018 + time * 2.8) * 10 + Math.cos(x * 0.032 - time * 1.9) * 5
      : Math.sin(x * 0.011 + time * 0.9) * 12;
    ctx.lineTo(x, CLOUD_FLOOR_Y + wave);
  }
  ctx.lineTo(end, WORLD_HEIGHT + 140);
  ctx.closePath();
  ctx.fill();

  // Crisp sunlit crest foam line
  ctx.strokeStyle = palette.cloudTop;
  ctx.lineWidth = palette.hasWaves ? 3.5 : 5;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  for (let x = start; x <= end; x += step) {
    const wave = palette.hasWaves
      ? Math.sin(x * 0.018 + time * 2.8) * 10 + Math.cos(x * 0.032 - time * 1.9) * 5
      : Math.sin(x * 0.011 + time * 0.9) * 12;
    if (x === start) ctx.moveTo(x, CLOUD_FLOOR_Y + wave);
    else ctx.lineTo(x, CLOUD_FLOOR_Y + wave);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    const t = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = pt.alpha * t;
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);

    if (pt.kind === 'RING') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3.5 * t;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * (1 + (1 - t) * 2.1), 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.kind === 'SPLINTER') {
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size, -pt.size * 0.35, pt.size * 2, pt.size * 0.7);
    } else if (pt.kind === 'FEATHER') {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.size * 1.4, pt.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'SPARK') {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(0, -pt.size);
      ctx.lineTo(pt.size * 0.55, 0);
      ctx.lineTo(0, pt.size);
      ctx.lineTo(-pt.size * 0.55, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * t, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawCallouts(ctx: CanvasRenderingContext2D, callouts: FloatingCallout[]): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < callouts.length; i++) {
    const c = callouts[i];
    const t = Math.max(0, c.life / c.maxLife);
    ctx.globalAlpha = Math.min(1, t * 1.6);
    const sz = Math.round(18 * c.scale);
    ctx.font = `700 ${sz}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(15, 22, 34, 0.78)';
    ctx.strokeText(c.text, c.x, c.y);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y);
  }
  ctx.restore();
}

/**
 * Animated mini kite showcase used inside the Hangar workshop panel.
 */
export function renderKitePreview(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  kite: KiteProfile,
  trail: TrailStyle,
  time: number
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#234C73');
  grad.addColorStop(0.65, '#4A7EA4');
  grad.addColorStop(1, '#E0C79E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Distant sunlit ring glow
  const sun = ctx.createRadialGradient(w * 0.78, h * 0.34, 8, w * 0.78, h * 0.34, 90);
  sun.addColorStop(0, 'rgba(255, 236, 175, 0.55)');
  sun.addColorStop(1, 'rgba(255, 236, 175, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.56;
  const cy = h * 0.48 + Math.sin(time * 2.1) * 8;
  const pitch = Math.sin(time * 1.4) * 0.1;

  // Flowing preview ribbons
  const drawPreviewTail = (offsetY: number, color: string, width: number, phase: number) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + offsetY);
    for (let i = 1; i <= 14; i++) {
      const tx = cx - 12 - i * 11;
      const ty = cy + offsetY + Math.sin(time * 5.2 - i * 0.45 + phase) * (2 + i * 1.05);
      ctx.lineTo(tx, ty);
    }
    ctx.stroke();
    ctx.restore();
  };

  drawPreviewTail(8, trail.ribbonPrimary, 5.5, 0);
  drawPreviewTail(-6, trail.ribbonSecondary, 4, 1.4);

  // Kite drawn enlarged for crisp showcase detail
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(2.15, 2.15);
  drawKiteBody(ctx, 0, 0, pitch, 1, time * 4, kite, false, false);
  ctx.restore();
}
