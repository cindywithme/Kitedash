import { SoundEngine } from './audio';
import { CHAPTERS, getChapterById, getKiteById, getTrailById } from './catalog';
import { appendEndlessChunk, buildChapterObjects, endlessBiomeForDistance } from './levels';
import {
  ABYSS_Y,
  CLOUD_FLOOR_Y,
  PLAYER_HIT_RADIUS,
  SKY_CEILING_Y,
  TETHER_RANGE,
  WORLD_HEIGHT,
  clamp,
  distSq,
  findBestAnchor,
  hitsRect,
  hitsWindmillBlade,
  lerp,
} from './physics';
import { renderWorld } from './renderer';
import {
  FloatingCallout,
  GameMode,
  GameScreen,
  HudSnapshot,
  KiteProfile,
  LevelObject,
  MedalTier,
  Particle,
  PlayerState,
  RunSummary,
  Settings,
  TailNode,
  TrailStyle,
} from './types';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunComplete: (summary: RunSummary) => void;
  onPauseRequest: () => void;
  onQuickRestartRequest: () => void;
  onFirstSwing: () => void;
}

const FIXED_DT = 1 / 120;
const METERS_PER_PX = 0.08;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sound: SoundEngine;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private hudEmitTimer = 0;

  private viewW = 1280;
  private viewH = 720;
  private scale = 1;

  private screen: GameScreen = 'TITLE';
  private mode: GameMode = 'CHAPTER';
  private chapter = CHAPTERS[0];
  private kite: KiteProfile = getKiteById('swallow');
  private trail: TrailStyle = getTrailById('silk_gold');
  private settings: Settings;

  private time = 0;
  private runTime = 0;
  private score = 0;
  private combo = 1;
  private comboTimer = 0;
  private maxCombo = 1;
  private ringsHit = 0;
  private surges = 0;
  private cratesSmashed = 0;
  private swingsDone = 0;
  private notesThisRun = 0;
  private shardsCollected: [boolean, boolean, boolean] = [false, false, false];
  private endlessChunkIndex = 0;
  private endlessCursorX = 600;
  private firstSwingNotified = false;

  private cameraX = 0;
  private cameraY = 0;
  private shakeTrauma = 0;
  private hitStopTimer = 0;
  private flashAlpha = 0;
  private calloutIdCounter = 1;

  private objects: LevelObject[] = [];
  private particles: Particle[] = [];
  private callouts: FloatingCallout[] = [];
  private player: PlayerState;

  // Input flags
  private tetherHeld = false;
  private diveHeld = false;
  private tetherJustPressed = false;
  private dashBuffered = 0;
  private bestAnchorId: number | null = null;

  // Attract autopilot state for live Title backdrop
  private attractActive = true;

  // Bound event listeners for clean unmount
  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;

  constructor(
    canvas: HTMLCanvasElement,
    sound: SoundEngine,
    settings: Settings,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D rendering context');
    }
    this.ctx = ctx;
    this.sound = sound;
    this.settings = { ...settings };
    this.callbacks = callbacks;

    this.player = this.createPlayer(140, 290);
    this.setupAttractWorld();

    this.handleResizeBound = this.handleResize.bind(this);
    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleKeyUpBound = this.handleKeyUp.bind(this);

    this.handleResize();
    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;

      this.update(rawDt);
      this.render();

      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public dispose(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
  }

  public setGear(kiteId: string, trailId: string): void {
    this.kite = getKiteById(kiteId);
    this.trail = getTrailById(trailId);
  }

  public setSettings(settings: Settings): void {
    this.settings = { ...settings };
    this.sound.updateSettings(settings);
  }

  public setScreen(screen: GameScreen): void {
    const prev = this.screen;
    this.screen = screen;
    if (screen !== 'PLAYING' && screen !== 'PAUSED') {
      this.attractActive = true;
      this.tetherHeld = false;
      this.diveHeld = false;
    }
    if (screen === 'TITLE' && prev !== 'CHAPTERS' && prev !== 'HANGAR' && prev !== 'RECORDS' && prev !== 'SETTINGS') {
      this.setupAttractWorld();
    }
    this.emitHud();
  }

  public startChapter(chapterId: string): void {
    this.chapter = getChapterById(chapterId);
    this.mode = 'CHAPTER';
    this.attractActive = false;
    this.resetRunState();
    this.objects = buildChapterObjects(this.chapter);
    this.screen = 'PLAYING';
    this.sound.unlock();
    this.emitHud();
  }

  public startEndless(): void {
    this.chapter = CHAPTERS[0];
    this.mode = 'ENDLESS';
    this.attractActive = false;
    this.resetRunState();
    this.objects = [];
    this.endlessChunkIndex = 0;
    this.endlessCursorX = 520;
    this.objects.push({ id: 900001, type: 'RING', x: 420, y: 300, radius: 40, collected: false });
    this.ensureEndlessChunks();
    this.screen = 'PLAYING';
    this.sound.unlock();
    this.emitHud();
  }

  public pause(): void {
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
      this.tetherHeld = false;
      this.diveHeld = false;
      this.emitHud();
    }
  }

  public resume(): void {
    if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
      this.lastTimestamp = performance.now();
      this.emitHud();
    }
  }

  // Pointer / Touch input API called directly by Canvas or TouchControls
  public setTetherInput(pressed: boolean): void {
    this.sound.unlock();
    if (this.screen !== 'PLAYING') return;
    if (pressed && !this.tetherHeld) {
      this.tetherJustPressed = true;
    }
    if (!pressed && this.tetherHeld) {
      this.releaseTether();
    }
    this.tetherHeld = pressed;
  }

  public setDiveInput(pressed: boolean): void {
    this.sound.unlock();
    if (this.screen !== 'PLAYING') return;
    this.diveHeld = pressed;
  }

  public triggerDash(): void {
    this.sound.unlock();
    if (this.screen !== 'PLAYING') return;
    this.dashBuffered = 0.14;
  }

  private handleResize(): void {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, w);
    this.viewH = Math.max(240, h);
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Keep vertical world consistent across desktop/tablet/mobile while adapting comfortably
    this.scale = this.viewH / WORLD_HEIGHT;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (code === 'Escape' || code === 'KeyP') {
      if (this.screen === 'PLAYING' || this.screen === 'PAUSED') {
        this.callbacks.onPauseRequest();
      }
      return;
    }

    if (code === 'KeyR' && (this.screen === 'PLAYING' || this.screen === 'PAUSED')) {
      this.callbacks.onQuickRestartRequest();
      return;
    }

    if (this.screen !== 'PLAYING') return;

    if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
      this.setTetherInput(true);
    } else if (code === 'KeyS' || code === 'ArrowDown') {
      this.setDiveInput(true);
    } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyD' || code === 'ArrowRight' || code === 'KeyE') {
      this.triggerDash();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    const code = e.code;
    if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
      this.setTetherInput(false);
    } else if (code === 'KeyS' || code === 'ArrowDown') {
      this.setDiveInput(false);
    }
  }

  private createPlayer(x: number, y: number): PlayerState {
    const tailLeft: TailNode[] = [];
    const tailRight: TailNode[] = [];
    for (let i = 0; i < 11; i++) {
      tailLeft.push({ x: x - i * 9, y: y + 6 });
      tailRight.push({ x: x - i * 8, y: y - 5 });
    }
    return {
      x,
      y,
      vx: 315,
      vy: -40,
      angle: 0,
      visualPitch: 0,
      radius: PLAYER_HIT_RADIUS,
      integrity: this.kite.maxIntegrity,
      maxIntegrity: this.kite.maxIntegrity,
      invulnTimer: 0,
      dashCharges: this.kite.dashMaxCharges,
      dashMaxCharges: this.kite.dashMaxCharges,
      dashCooldown: 0,
      dashTimer: 0,
      isDiving: false,
      tetherAnchorId: null,
      tetherLength: 0,
      tetherAnchorX: 0,
      tetherAnchorY: 0,
      tetherAge: 0,
      inSweetSpot: false,
      coyoteSurgeTimer: 0,
      tailLeft,
      tailRight,
      trailHistory: [],
      wingPhase: 0,
    };
  }

  private setupAttractWorld(): void {
    this.chapter = CHAPTERS[0];
    this.mode = 'ENDLESS';
    this.attractActive = true;
    this.resetRunState();
    this.objects = [];
    this.endlessChunkIndex = 0;
    this.endlessCursorX = 520;
    this.ensureEndlessChunks();
  }

  private resetRunState(): void {
    this.player = this.createPlayer(150, 290);
    this.particles = [];
    this.callouts = [];
    this.runTime = 0;
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.maxCombo = 1;
    this.ringsHit = 0;
    this.surges = 0;
    this.cratesSmashed = 0;
    this.swingsDone = 0;
    this.notesThisRun = 0;
    this.shardsCollected = [false, false, false];
    this.firstSwingNotified = false;
    this.tetherHeld = false;
    this.diveHeld = false;
    this.tetherJustPressed = false;
    this.dashBuffered = 0;
    this.bestAnchorId = null;
    this.cameraX = 0;
    this.cameraY = 0;
    this.shakeTrauma = 0;
    this.hitStopTimer = 0;
    this.flashAlpha = 0;
  }

  private ensureEndlessChunks(): void {
    const horizon = this.player.x + 2600;
    while (this.endlessCursorX < horizon) {
      this.endlessCursorX = appendEndlessChunk(
        this.objects,
        this.endlessCursorX,
        this.endlessChunkIndex++
      );
    }
    // Prune far-behind objects for rock-solid memory & 60fps performance
    const cullX = this.player.x - 900;
    if (this.objects.length > 70) {
      this.objects = this.objects.filter((o) => o.x + (o.w ?? o.radius) > cullX);
    }
  }

  private update(dt: number): void {
    if (this.screen === 'PAUSED') {
      this.sound.updateWind(0, false);
      return;
    }

    this.time += dt;
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.8);
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.2);

    if (this.screen === 'SUMMARY') {
      // Gentle celebratory slow-drift coast behind summary modal
      this.updateParticles(dt * 0.65);
      this.updateCallouts(dt * 0.8);
      this.player.wingPhase += dt * 4.5;
      this.sound.updateWind(0.08, false);
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.updateParticles(dt * 0.25);
      return;
    }

    this.accumulator += dt;
    while (this.accumulator >= FIXED_DT) {
      this.fixedStep(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    const speed = Math.hypot(this.player.vx, this.player.vy);
    this.sound.updateWind(clamp((speed - 200) / 560, 0, 1), this.screen === 'PLAYING');
  }

  private fixedStep(dt: number): void {
    const p = this.player;
    const isPlaying = this.screen === 'PLAYING';

    // Update animated world props (windmills, bobbing anchors & lanterns)
    for (let i = 0; i < this.objects.length; i++) {
      const obj = this.objects[i];
      if (obj.type === 'WINDMILL') {
        obj.angle = (obj.angle ?? 0) + (obj.angularSpeed ?? 1) * dt;
      } else if ((obj.type === 'ANCHOR' || obj.type === 'LANTERN_BOUNCE') && obj.bobAmp) {
        obj.y = (obj.baseY ?? obj.y) + Math.sin(this.time * (obj.bobSpeed ?? 1.6) + (obj.bobPhase ?? 0)) * obj.bobAmp;
      }
      if (obj.cooldown && obj.cooldown > 0) {
        obj.cooldown = Math.max(0, obj.cooldown - dt);
      }
    }

    // Attract mode autopilot gently glides & swings behind menus
    if (this.attractActive) {
      this.updateAttractPilot();
    } else if (isPlaying) {
      this.runTime += dt;
    }

    // Update combo decay
    if (isPlaying && this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    // Update timers
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.dashTimer > 0) p.dashTimer = Math.max(0, p.dashTimer - dt);
    if (p.coyoteSurgeTimer > 0) p.coyoteSurgeTimer = Math.max(0, p.coyoteSurgeTimer - dt);
    if (this.dashBuffered > 0) this.dashBuffered = Math.max(0, this.dashBuffered - dt);

    // Recharge Gale Dash charges smoothly
    if (p.dashCharges < p.dashMaxCharges) {
      p.dashCooldown += dt;
      if (p.dashCooldown >= this.kite.dashRechargeSec) {
        p.dashCooldown = 0;
        p.dashCharges++;
        if (isPlaying) {
          this.spawnRingPulse(p.x, p.y, 18, this.trail.sparkColor);
        }
      }
    } else {
      p.dashCooldown = 0;
    }

    // Identify best reachable anchor for visual reticle
    const nearest = findBestAnchor(p.x, p.y, this.objects, TETHER_RANGE);
    this.bestAnchorId = nearest ? nearest.id : null;

    // Handle buffered Gale Dash
    if (isPlaying && this.dashBuffered > 0 && p.dashCharges > 0 && p.dashTimer <= 0.02) {
      this.executeDash();
    }

    // Handle fresh Tether press
    if (isPlaying && this.tetherJustPressed) {
      this.tetherJustPressed = false;
      if (nearest) {
        this.attachTether(nearest);
      } else if (p.dashCharges > 0) {
        // Smart feel-good fallback: pressing Space/Click when no anchor is nearby triggers a Gale Dash!
        this.executeDash();
      }
    }

    // Hold-to-catch: if holding tether and entering range of an anchor while falling
    if (isPlaying && this.tetherHeld && p.tetherAnchorId === null && nearest && p.y > 240) {
      this.attachTether(nearest);
    }

    // Physics forces
    p.isDiving = this.diveHeld && p.tetherAnchorId === null && !this.attractActive;
    const baseGravity = 600 * this.chapter.gravityScale;
    let grav = baseGravity;

    if (p.isDiving) {
      grav = 1480 * this.kite.diveAccel;
    } else if (p.tetherAnchorId === null && p.vy > 0) {
      // Natural graceful kite glide lift slows descent!
      grav = baseGravity / (1.35 * this.kite.glideFactor);
    }

    // Soft tailwind breeze keeps forward pace buoyant and lively
    const minCruise = 275 + this.chapter.windBase * 1.15;
    if (p.vx < minCruise && p.tetherAnchorId === null) {
      p.vx += (minCruise - p.vx) * 2.2 * dt;
    }
    // Gentle forward drag only at extreme speed
    if (p.vx > 760) {
      p.vx -= (p.vx - 760) * 1.8 * dt;
    }

    p.vy += grav * dt;

    // Pendulum Tether constraint solver
    if (p.tetherAnchorId !== null) {
      const anchorObj = this.objects.find((o) => o.id === p.tetherAnchorId);
      if (!anchorObj) {
        p.tetherAnchorId = null;
        p.inSweetSpot = false;
      } else {
        p.tetherAnchorX = anchorObj.x;
        p.tetherAnchorY = anchorObj.y;
        p.tetherAge += dt;

        // Slight reel-in so grabbing feels lifting & snappy
        const idealMinLen = 115;
        if (p.tetherLength > idealMinLen) {
          p.tetherLength = Math.max(idealMinLen, p.tetherLength - 95 * this.kite.grapplePull * dt);
        }

        const dx = p.x - anchorObj.x;
        const dy = p.y - anchorObj.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = dx / dist;
        const ny = dy / dist;

        // Enforce taut circle constraint and conserve tangential momentum
        if (dist > p.tetherLength) {
          p.x = anchorObj.x + nx * p.tetherLength;
          p.y = anchorObj.y + ny * p.tetherLength;
          const radialDot = p.vx * nx + p.vy * ny;
          if (radialDot > 0) {
            p.vx -= radialDot * nx;
            p.vy -= radialDot * ny;
          }
          // Gentle tangential swing boost so pendulum always feels exhilarating!
          const tx = -ny;
          const ty = nx;
          if (tx > -0.25) {
            p.vx += tx * 240 * this.kite.grapplePull * dt;
            p.vy += ty * 150 * this.kite.grapplePull * dt;
          }
        }

        // Sweet-spot Apex detection: swinging forward & starting to rise past anchor bottom
        p.inSweetSpot = p.vx > 240 && dx > -50 && p.vy < 140 && p.tetherAge > 0.08;

        // Auto-release smoothly when kite climbs way ahead and above the anchor
        if (dx > p.tetherLength * 0.92 && dy < -10) {
          this.releaseTether();
        }
      }
    } else {
      p.inSweetSpot = false;
    }

    // Clamp velocities for stability
    p.vx = clamp(p.vx, 120, 880);
    p.vy = clamp(p.vy, -760, 760);

    // Integrate position
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Gentle sky ceiling cushion
    if (p.y < SKY_CEILING_Y) {
      p.y = SKY_CEILING_Y;
      p.vy = Math.max(0, p.vy * 0.2 + 80);
    }

    // Skim boost just above the cloud sea / coastal waves!
    if (p.y > CLOUD_FLOOR_Y - 22 && p.y < CLOUD_FLOOR_Y + 26 && p.vy > 0 && p.isDiving) {
      p.vy = -260;
      p.vx = Math.min(760, p.vx + 115);
      if (isPlaying) {
        this.sound.playBounce();
        this.addCallout(p.x, CLOUD_FLOOR_Y - 30, 'Skim Boost', '#FFE599', 0.95);
        this.score += 60 * this.combo;
        this.spawnBurst(p.x, CLOUD_FLOOR_Y, '#FFF7E8', 10, 'DOT');
      }
    }

    // Lower mist floor rescue / damage
    if (p.y > ABYSS_Y - 35) {
      if (this.attractActive) {
        p.y = CLOUD_FLOOR_Y - 40;
        p.vy = -380;
      } else if (isPlaying) {
        this.releaseTetherForce();
        p.y = CLOUD_FLOOR_Y - 28;
        p.vy = -490;
        p.vx = Math.max(300, p.vx);
        this.damagePlayer('Cloud Drop');
      }
    }

    // Visual pitch & wing flutter animation
    const targetPitch = clamp(Math.atan2(p.vy, Math.max(140, p.vx)), -0.78, 0.85);
    p.visualPitch = lerp(p.visualPitch, targetPitch, 1 - Math.exp(-14 * dt));
    p.wingPhase += dt * (p.isDiving ? 14 : 6.5 + Math.hypot(p.vx, p.vy) * 0.008);

    // Update flowing dual physics ribbons
    this.updateTails(dt);

    // Object interactions (only during live play; attract only avoids floor)
    if (isPlaying) {
      this.handleCollisions(dt);
    }

    // Keep endless horizon stocked
    if (this.mode === 'ENDLESS' || this.attractActive) {
      this.ensureEndlessChunks();
    }

    // Smooth camera with forward look-ahead so players always read upcoming obstacles effortlessly
    const viewWorldW = this.viewW / this.scale;
    const targetCamX = p.x - viewWorldW * 0.27 + clamp((p.vx - 320) * 0.14, 0, 55);
    this.cameraX = lerp(this.cameraX, targetCamX, 1 - Math.exp(-10 * dt));
    const targetCamY = clamp((p.y - WORLD_HEIGHT * 0.45) * 0.16, -50, 34);
    this.cameraY = lerp(this.cameraY, targetCamY, 1 - Math.exp(-6 * dt));

    // Distance score drip during active play
    if (isPlaying) {
      this.score += Math.round(p.vx * dt * 0.12);
    }

    this.updateParticles(dt);
    this.updateCallouts(dt);
  }

  private updateAttractPilot(): void {
    const p = this.player;
    const nearest = findBestAnchor(p.x, p.y, this.objects, TETHER_RANGE);
    if (p.tetherAnchorId === null && p.y > 330 && nearest) {
      p.tetherAnchorId = nearest.id;
      p.tetherAnchorX = nearest.x;
      p.tetherAnchorY = nearest.y;
      p.tetherLength = Math.max(130, Math.hypot(p.x - nearest.x, p.y - nearest.y));
      p.tetherAge = 0;
    } else if (p.tetherAnchorId !== null && p.inSweetSpot && p.x > p.tetherAnchorX + 20) {
      p.tetherAnchorId = null;
      p.vy = Math.min(p.vy, -180);
      p.vx = Math.max(p.vx, 340);
    }
    if (p.y > 490 && p.tetherAnchorId === null) {
      p.vy -= 12;
    }
  }

  private attachTether(anchor: LevelObject): void {
    const p = this.player;
    p.tetherAnchorId = anchor.id;
    p.tetherAnchorX = anchor.x;
    p.tetherAnchorY = anchor.y;
    p.tetherLength = clamp(Math.hypot(p.x - anchor.x, p.y - anchor.y), 115, TETHER_RANGE);
    p.tetherAge = 0;
    p.inSweetSpot = false;
    this.swingsDone++;
    if (!this.firstSwingNotified) {
      this.firstSwingNotified = true;
      this.callbacks.onFirstSwing();
    }
    this.sound.playLatch();
    this.spawnRingPulse(anchor.x, anchor.y, 16, this.trail.tetherColor);
  }

  private releaseTether(): void {
    const p = this.player;
    if (p.tetherAnchorId === null) return;
    const wasSweet = p.inSweetSpot;
    p.tetherAnchorId = null;
    p.inSweetSpot = false;

    if (wasSweet) {
      this.surges++;
      p.vx = Math.min(820, p.vx + 145);
      p.vy = Math.min(-215, p.vy - 95);
      p.coyoteSurgeTimer = 0.5;
      this.bumpCombo();
      const pts = 150 * this.combo;
      this.score += pts;
      this.notesThisRun += 3;
      if (p.dashCharges < p.dashMaxCharges) {
        p.dashCharges++;
      }
      this.sound.playRelease(true);
      this.triggerHitStop(0.035);
      this.addShake(0.28);
      this.flashAlpha = 0.14;
      this.spawnRingPulse(p.x, p.y, 26, '#FFE066');
      this.spawnBurst(p.x, p.y, '#FFE599', 14, 'SPARK');
      this.addCallout(p.x, p.y - 34, `Surge +${pts}`, '#FFE599', 1.12);
    } else {
      // Friendly slight upward snap even on casual releases
      p.vy -= 45;
      this.sound.playRelease(false);
    }
  }

  private releaseTetherForce(): void {
    this.player.tetherAnchorId = null;
    this.player.inSweetSpot = false;
  }

  private executeDash(): void {
    const p = this.player;
    this.dashBuffered = 0;
    this.releaseTetherForce();
    p.dashCharges = Math.max(0, p.dashCharges - 1);
    p.dashTimer = 0.34;
    p.vx = Math.min(840, Math.max(p.vx + 185 * this.kite.dashPower, 560 * this.kite.dashPower));
    p.vy = Math.min(p.vy, -135);
    this.sound.playDash();
    this.addShake(0.22);
    this.spawnRingPulse(p.x, p.y, 20, this.trail.sparkColor);
    this.spawnBurst(p.x - 10, p.y, this.trail.sparkColor, 12, 'SPARK');
  }

  private handleCollisions(dt: number): void {
    const p = this.player;
    const magnet = this.kite.magnetRadius;

    for (let i = 0; i < this.objects.length; i++) {
      const obj = this.objects[i];

      switch (obj.type) {
        case 'RING': {
          if (obj.collected) break;
          const r = obj.radius + magnet * 0.45;
          if (distSq(p.x, p.y, obj.x, obj.y) <= r * r) {
            obj.collected = true;
            this.ringsHit++;
            this.bumpCombo();
            const pts = 100 * this.combo;
            this.score += pts;
            this.notesThisRun += 4;
            p.vx = Math.min(800, p.vx + 32);
            this.sound.playRing(this.combo);
            this.spawnRingPulse(obj.x, obj.y, obj.radius * 0.7, '#FFE07A');
            this.spawnBurst(obj.x, obj.y, '#FFE8A3', 10, 'SPARK');
            this.addCallout(obj.x, obj.y - 26, this.combo > 1 ? `+${pts} ×${this.combo}` : `+${pts}`, '#FFF0B8', 1);
          }
          break;
        }

        case 'SHARD': {
          if (obj.collected) break;
          const r = obj.radius + magnet * 0.65;
          if (distSq(p.x, p.y, obj.x, obj.y) <= r * r) {
            obj.collected = true;
            if (typeof obj.shardSlot === 'number' && obj.shardSlot >= 0 && obj.shardSlot < 3) {
              this.shardsCollected[obj.shardSlot] = true;
            }
            this.score += 500;
            this.notesThisRun += 25;
            this.sound.playShard();
            this.triggerHitStop(0.045);
            this.flashAlpha = 0.22;
            this.spawnRingPulse(obj.x, obj.y, 32, '#FFD166');
            this.spawnBurst(obj.x, obj.y, '#FFF2B2', 18, 'SPARK');
            this.addCallout(obj.x, obj.y - 36, 'Sun Shard', '#FFD166', 1.24);
          }
          break;
        }

        case 'THERMAL': {
          const w = obj.w ?? 120;
          const h = obj.h ?? 340;
          if (
            p.x > obj.x - w / 2 - 12 &&
            p.x < obj.x + w / 2 + 12 &&
            p.y > obj.y - 10 &&
            p.y < obj.y + h + 12
          ) {
            p.vy -= (obj.strength ?? 980) * dt;
            p.vy = Math.max(p.vy, -460);
            if (Math.random() < 0.22) {
              this.particles.push({
                x: p.x + (Math.random() - 0.5) * 28,
                y: p.y + 10,
                vx: p.vx * 0.2,
                vy: -220 - Math.random() * 140,
                size: 4,
                alpha: 0.7,
                life: 0.4,
                maxLife: 0.4,
                color: '#FFF5D6',
                kind: 'DOT',
                rot: 0,
                vrot: 0,
              });
            }
          }
          break;
        }

        case 'JETSTREAM': {
          const w = obj.w ?? 380;
          const h = obj.h ?? 100;
          if (
            p.x > obj.x - 10 &&
            p.x < obj.x + w + 10 &&
            p.y > obj.y - h / 2 - 12 &&
            p.y < obj.y + h / 2 + 12
          ) {
            p.vx = lerp(p.vx, obj.vx ?? 620, 4.2 * dt);
            p.vy = lerp(p.vy, obj.vy ?? -35, 3.6 * dt);
            if (Math.random() < 0.3) {
              this.particles.push({
                x: p.x - 16,
                y: p.y + (Math.random() - 0.5) * 20,
                vx: p.vx * 0.4,
                vy: (Math.random() - 0.5) * 20,
                size: 3.5,
                alpha: 0.8,
                life: 0.35,
                maxLife: 0.35,
                color: '#E6F9FC',
                kind: 'DOT',
                rot: 0,
                vrot: 0,
              });
            }
          }
          break;
        }

        case 'LANTERN_BOUNCE': {
          if ((obj.cooldown ?? 0) > 0) break;
          const r = obj.radius + p.radius + 8;
          if (distSq(p.x, p.y, obj.x, obj.y) <= r * r) {
            obj.cooldown = 0.42;
            p.vy = -510;
            p.vx = Math.max(p.vx + 55, 370);
            if (p.dashCharges < p.dashMaxCharges) p.dashCharges++;
            this.bumpCombo();
            const pts = 90 * this.combo;
            this.score += pts;
            this.notesThisRun += 3;
            this.sound.playBounce();
            this.addShake(0.16);
            this.spawnRingPulse(obj.x, obj.y, 26, '#FFBA66');
            this.spawnBurst(obj.x, obj.y, '#FFE29E', 10, 'SPARK');
            this.addCallout(obj.x, obj.y - 32, `+${pts}`, '#FFD08A', 1);
          }
          break;
        }

        case 'CRATE': {
          if (obj.smashed) break;
          const w = obj.w ?? 46;
          const h = obj.h ?? 46;
          if (hitsRect(p.x, p.y, p.radius + 4, obj.x - w / 2, obj.y - h / 2, w, h)) {
            const smashing = p.dashTimer > 0 || p.isDiving || p.coyoteSurgeTimer > 0 || p.vx > 520;
            obj.smashed = true;
            this.cratesSmashed++;
            this.sound.playCrateBreak();
            this.addShake(0.24);
            this.spawnBurst(obj.x, obj.y, '#C28149', 14, 'SPLINTER');
            this.spawnBurst(obj.x, obj.y, '#FFE07A', 6, 'SPARK');
            if (smashing) {
              this.bumpCombo();
              const pts = 180 * this.combo;
              this.score += pts;
              this.notesThisRun += 6;
              this.triggerHitStop(0.03);
              this.addCallout(obj.x, obj.y - 28, `Smash +${pts}`, '#FFD166', 1.06);
            } else {
              // Gentle bump & break even if cruising normally, just minor slowdown
              p.vx = Math.max(250, p.vx - 85);
              this.score += 60;
              this.notesThisRun += 2;
              this.addCallout(obj.x, obj.y - 24, 'Break +60', '#F4DFAC', 0.92);
            }
          }
          break;
        }

        case 'STORM': {
          if (p.invulnTimer > 0) break;
          if (distSq(p.x, p.y, obj.x, obj.y) <= Math.pow(obj.radius * 0.72 + p.radius, 2)) {
            if (p.dashTimer > 0) {
              // Dash shrugs through storm clouds cleanly!
              p.invulnTimer = 0.25;
              this.spawnBurst(p.x, p.y, '#DCE3F0', 10, 'DOT');
            } else {
              this.releaseTetherForce();
              p.vy = -240;
              p.vx = Math.max(240, p.vx * 0.78);
              this.damagePlayer('Storm Hit');
            }
          }
          break;
        }

        case 'WINDMILL': {
          if (p.invulnTimer > 0) break;
          if (hitsWindmillBlade(p.x, p.y, p.radius, obj)) {
            this.releaseTetherForce();
            p.vy = p.y < obj.y ? -320 : 210;
            p.vx = Math.max(250, p.vx * 0.78);
            this.damagePlayer('Sail Clip');
          }
          break;
        }

        case 'PILLAR': {
          if (p.invulnTimer > 0) break;
          const w = obj.w ?? 72;
          const h = obj.h ?? 240;
          if (hitsRect(p.x, p.y, p.radius, obj.x, obj.y, w, h)) {
            this.releaseTetherForce();
            p.y = Math.min(p.y, obj.y - p.radius - 6);
            p.vy = -340;
            p.vx = Math.max(270, p.vx * 0.8);
            this.damagePlayer('Stone Clip');
          }
          break;
        }

        case 'BEACON': {
          if (this.mode === 'CHAPTER' && !obj.triggered && p.x >= obj.x - 16) {
            obj.triggered = true;
            this.finishRun('CLEARED');
            return;
          }
          break;
        }
      }
    }
  }

  private damagePlayer(label: string): void {
    const p = this.player;
    p.integrity--;
    p.invulnTimer = 1.35;
    this.combo = 1;
    this.comboTimer = 0;
    this.sound.playHit();
    this.addShake(0.45);
    this.triggerHitStop(0.055);
    this.spawnBurst(p.x, p.y, this.kite.primaryColor, 10, 'FEATHER');
    this.addCallout(p.x, p.y - 34, label, '#FF9B8C', 1.04);

    if (p.integrity <= 0) {
      this.finishRun('CRASHED');
    }
  }

  private finishRun(outcome: 'CLEARED' | 'CRASHED' | 'ENDED'): void {
    this.screen = 'SUMMARY';
    this.tetherHeld = false;
    this.diveHeld = false;
    this.releaseTetherForce();

    if (outcome === 'CLEARED') {
      this.sound.playVictory();
      this.flashAlpha = 0.28;
      this.spawnBurst(this.player.x, this.player.y, '#FFE599', 26, 'SPARK');
      this.spawnRingPulse(this.player.x, this.player.y, 48, '#FFD166');
    }

    const distance = Math.max(0, Math.round(this.player.x * METERS_PER_PX));
    let medal: MedalTier = 'NONE';
    if (this.mode === 'CHAPTER' && outcome === 'CLEARED') {
      if (this.runTime <= this.chapter.goldTime) medal = 'GOLD';
      else if (this.runTime <= this.chapter.silverTime) medal = 'SILVER';
      else if (this.runTime <= this.chapter.bronzeTime) medal = 'BRONZE';
    }

    const breakdown: { label: string; value: number }[] = [];
    if (this.notesThisRun > 0) {
      breakdown.push({ label: 'Flight & Rings', value: this.notesThisRun });
    }
    const distNotes = Math.floor(distance / 40);
    if (distNotes > 0) {
      breakdown.push({ label: 'Distance Bonus', value: distNotes });
    }
    let medalBonus = 0;
    if (outcome === 'CLEARED') {
      const clearBonus = 30;
      breakdown.push({ label: 'Beacon Clear', value: clearBonus });
      if (medal === 'GOLD') medalBonus = 60;
      else if (medal === 'SILVER') medalBonus = 35;
      else if (medal === 'BRONZE') medalBonus = 15;
      if (medalBonus > 0) {
        breakdown.push({ label: `${medal[0] + medal.slice(1).toLowerCase()} Medal`, value: medalBonus });
      }
      this.score += medalBonus * 10 + 400;
    }

    const notesEarned = breakdown.reduce((acc, b) => acc + b.value, 0);

    const chapterIdx = CHAPTERS.findIndex((c) => c.id === this.chapter.id);
    const nextChapterId =
      this.mode === 'CHAPTER' && chapterIdx >= 0 && chapterIdx < CHAPTERS.length - 1
        ? CHAPTERS[chapterIdx + 1].id
        : null;

    this.callbacks.onRunComplete({
      mode: this.mode,
      chapterId: this.mode === 'CHAPTER' ? this.chapter.id : null,
      chapterTitle: this.mode === 'CHAPTER' ? this.chapter.title : 'Endless Skyway',
      outcome,
      score: Math.round(this.score),
      distance,
      timeSec: this.runTime,
      ringsHit: this.ringsHit,
      surges: this.surges,
      cratesSmashed: this.cratesSmashed,
      maxCombo: this.maxCombo,
      shardsCollected: [...this.shardsCollected] as [boolean, boolean, boolean],
      newShardsCount: 0, // populated accurately by App against save data
      medal,
      bestTimeBefore: null,
      isNewBestScore: false,
      isNewBestTime: false,
      isNewBestDistance: false,
      notesEarned,
      notesBreakdown: breakdown,
      nextChapterId,
    });
  }

  private bumpCombo(): void {
    this.combo = Math.min(8, this.combo + 1);
    this.comboTimer = 4.2;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
  }

  private updateTails(dt: number): void {
    const p = this.player;
    const cos = Math.cos(p.visualPitch);
    const sin = Math.sin(p.visualPitch);

    const solve = (nodes: TailNode[], ox: number, oy: number, segLen: number, wavePhase: number) => {
      nodes[0].x = p.x + ox * cos - oy * sin;
      nodes[0].y = p.y + ox * sin + oy * cos;
      for (let i = 1; i < nodes.length; i++) {
        const prev = nodes[i - 1];
        const cur = nodes[i];
        // Flutter gently in wind wake
        cur.y += Math.sin(this.time * 13 + i * 0.7 + wavePhase) * 38 * dt;
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const d = Math.hypot(dx, dy) || 1;
        cur.x = prev.x + (dx / d) * segLen;
        cur.y = prev.y + (dy / d) * segLen;
      }
    };

    solve(p.tailLeft, -10, 6, 8.5, 0);
    solve(p.tailRight, -10, -6, 7.8, 1.8);

    p.trailHistory.push({ x: p.x - 10, y: p.y, boost: p.dashTimer > 0 || p.coyoteSurgeTimer > 0 });
    if (p.trailHistory.length > 26) {
      p.trailHistory.shift();
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number, kind: Particle['kind']): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = 70 + Math.random() * 220;
      const life = 0.35 + Math.random() * 0.42;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd + this.player.vx * 0.25,
        vy: Math.sin(a) * spd - 40,
        size: 3.5 + Math.random() * 4.5,
        alpha: 0.95,
        life,
        maxLife: life,
        color,
        kind,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
      });
    }
  }

  private spawnRingPulse(x: number, y: number, size: number, color: string): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size,
      alpha: 0.9,
      life: 0.38,
      maxLife: 0.38,
      color,
      kind: 'RING',
      rot: 0,
      vrot: 0,
    });
  }

  private addCallout(x: number, y: number, text: string, color: string, scale = 1): void {
    this.callouts.push({
      id: this.calloutIdCounter++,
      x,
      y,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
      scale,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vrot * dt;
      if (pt.kind === 'SPLINTER' || pt.kind === 'FEATHER') {
        pt.vy += 320 * dt;
      }
    }
  }

  private updateCallouts(dt: number): void {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y -= 42 * dt;
      if (c.life <= 0) {
        this.callouts.splice(i, 1);
      }
    }
  }

  private addShake(amount: number): void {
    if (this.settings.reducedMotion) return;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  private triggerHitStop(duration: number): void {
    if (this.settings.reducedMotion) return;
    this.hitStopTimer = Math.max(this.hitStopTimer, duration);
  }

  private render(): void {
    const distMeters = Math.max(0, Math.round(this.player.x * METERS_PER_PX));
    const activeBiome =
      this.mode === 'ENDLESS' && !this.attractActive
        ? endlessBiomeForDistance(distMeters)
        : this.chapter;

    const shakeMag = this.settings.reducedMotion ? 0 : this.shakeTrauma * this.shakeTrauma * 14;
    const shakeX = (Math.random() - 0.5) * 2 * shakeMag;
    const shakeY = (Math.random() - 0.5) * 2 * shakeMag;

    renderWorld(this.ctx, {
      time: this.time,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      viewW: this.viewW,
      viewH: this.viewH,
      scale: this.scale,
      shakeX,
      shakeY,
      palette: activeBiome.palette,
      player: this.player,
      kite: this.kite,
      trail: this.trail,
      objects: this.objects,
      particles: this.particles,
      callouts: this.callouts,
      bestAnchorId: this.screen === 'PLAYING' ? this.bestAnchorId : null,
      highContrast: this.settings.highContrast,
      flashAlpha: this.flashAlpha,
    });
  }

  private emitHud(): void {
    const distance = Math.max(0, Math.round(this.player.x * METERS_PER_PX));
    const targetDistance = Math.round(this.chapter.length * METERS_PER_PX);
    const activeBiome =
      this.mode === 'ENDLESS'
        ? endlessBiomeForDistance(distance)
        : this.chapter;

    this.callbacks.onHudUpdate({
      screen: this.screen,
      mode: this.mode,
      chapterId: this.mode === 'CHAPTER' ? this.chapter.id : null,
      chapterTitle: this.mode === 'CHAPTER' ? this.chapter.title : 'Endless Skyway',
      chapterIndex: this.chapter.index,
      score: Math.round(this.score),
      distance,
      targetDistance,
      progressRatio: this.mode === 'CHAPTER' ? clamp(this.player.x / this.chapter.length, 0, 1) : 0,
      timeSec: this.runTime,
      combo: this.combo,
      maxCombo: this.maxCombo,
      integrity: this.player.integrity,
      maxIntegrity: this.player.maxIntegrity,
      dashCharges: this.player.dashCharges,
      dashMaxCharges: this.player.dashMaxCharges,
      dashRechargeRatio: clamp(this.player.dashCooldown / this.kite.dashRechargeSec, 0, 1),
      shardsCollected: [...this.shardsCollected] as [boolean, boolean, boolean],
      speedKmh: Math.round(Math.hypot(this.player.vx, this.player.vy) * 0.14),
      inSweetSpot: this.player.inSweetSpot,
      tethered: this.player.tetherAnchorId !== null,
      notesThisRun: this.notesThisRun,
      swingsDone: this.swingsDone,
      biomeName: activeBiome.title,
      muted: this.settings.muted,
    });
  }
}
