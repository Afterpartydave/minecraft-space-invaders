"use client";

import { useEffect, useRef, useCallback, useState } from "react";

// ─── TYPES ───────────────────────────────────────────────────
interface Vec2 {
  x: number;
  y: number;
}

interface Bullet extends Vec2 {
  w: number;
  h: number;
  speed: number;
  damage: number;
  isEnemy?: boolean;
  color: string;
}

interface Particle extends Vec2 {
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface PowerUp extends Vec2 {
  type: "diamond" | "golden_apple" | "tnt" | "ender_pearl";
  w: number;
  h: number;
  speed: number;
}

interface Star extends Vec2 {
  speed: number;
  size: number;
  brightness: number;
}

type EnemyType = "zombie" | "skeleton" | "creeper" | "enderman" | "ghast" | "wither";

interface Enemy extends Vec2 {
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  type: EnemyType;
  shootTimer: number;
  shootInterval: number;
  points: number;
  animFrame: number;
}

interface Player extends Vec2 {
  w: number;
  h: number;
  speed: number;
  hp: number;
  maxHp: number;
  shootCooldown: number;
  shootRate: number;
  bulletDamage: number;
  shield: number;
  shieldMax: number;
}

interface GameState {
  player: Player;
  bullets: Bullet[];
  enemies: Enemy[];
  particles: Particle[];
  powerUps: PowerUp[];
  stars: Star[];
  score: number;
  wave: number;
  gameOver: boolean;
  gameStarted: boolean;
  paused: boolean;
  screenShake: number;
  combo: number;
  comboTimer: number;
  highScore: number;
  bossWarning: number;
}

// ─── PIXEL ART DRAWING ──────────────────────────────────────
// Each sprite is a grid of color codes. '.' = transparent
const SPRITES: Record<string, { w: number; h: number; pixels: string[] }> = {
  // Player ship - a Minecraft-style diamond/iron spaceship
  player: {
    w: 16,
    h: 16,
    pixels: [
      "......7777......",
      ".....788887.....",
      "....78888887....",
      "...7888ff8887...",
      "..788fffff887...",
      ".78ffffffff87...",
      "78fffffffffF87..",
      "7fffffffffff87..",
      "78fffAAffff887..",
      ".78ffAAAAf887...",
      "..78fAAAA887....",
      "..788AAAA87.....",
      ".7887AA7887.....",
      ".787..7.787.....",
      ".77......77.....",
      ".7........7.....",
    ],
  },
  // Zombie - green blocky face
  zombie: {
    w: 12,
    h: 12,
    pixels: [
      "..GGGGGGGG..",
      ".GGggggggGG.",
      "GGggggggggGG",
      "GgDDggggDDgG",
      "GgDDggggDDgG",
      "GgggggggggGG",
      "GGggDDDDggGG",
      "GGggDggDggGG",
      ".GGgDggDgGG.",
      ".GGggggggGG.",
      "..GGGggGGG..",
      "...GGGGGG...",
    ],
  },
  // Skeleton - white/grey face with dark eyes
  skeleton: {
    w: 12,
    h: 12,
    pixels: [
      "..WWWWWWWW..",
      ".WWwwwwwwWW.",
      "WWwwwwwwwwWW",
      "WwDDwwwwDDwW",
      "WwDDwwwwDDwW",
      "WwwwwDDwwwwW",
      "WWwwDDDDwwWW",
      "WWwDwwwwDwWW",
      ".WWDwwwwDWW.",
      ".WWwwwwwwWW.",
      "..WWWwwWWW..",
      "...WWWWWW...",
    ],
  },
  // Creeper - iconic green face
  creeper: {
    w: 12,
    h: 12,
    pixels: [
      "..gggggggg..",
      ".ggGGggGGgg.",
      "ggGGGGGGGGgg",
      "gGDDGGGGDDGg",
      "gGDDGGGGDDGg",
      "gGGGGDDGGGGg",
      "ggGGDDDDGGgg",
      "ggGDDGGDDGgg",
      ".gGDDGGDDGg.",
      ".ggGGGGGGgg.",
      "..gggggggg..",
      "...gggggg...",
    ],
  },
  // Enderman - tall dark purple
  enderman: {
    w: 10,
    h: 16,
    pixels: [
      "..PPPPPP..",
      ".PPppppPP.",
      "PPppppppPP",
      "PpEEppEEpP",
      "PpEEppEEpP",
      "PpppppppPP",
      "PPppppppPP",
      ".PPppppPP.",
      "..PPPPPP..",
      "..PpppP...",
      "..PpppP...",
      "..PpppP...",
      ".PPpppPP..",
      "PPpppppPP.",
      "PpppppppP.",
      "PP......PP",
    ],
  },
  // Ghast - large white floating enemy
  ghast: {
    w: 16,
    h: 16,
    pixels: [
      "....WWWWWW......",
      "..WWwwwwwwWW....",
      ".WwwwwwwwwwwW...",
      "WwwwwwwwwwwwwW..",
      "WwwRRwwwwRRwwW..",
      "WwwRRwwwwRRwwW..",
      "WwwwwwwwwwwwwW..",
      "WwwwwRRRRwwwwW..",
      ".WwwRRRRRRwwW...",
      "..WWwwwwwwWW....",
      "...WwW.WwW.WwW..",
      "...WwW.WwW.WwW..",
      "...WwW.WwW.WwW..",
      "....W...W...W...",
      "....W...W...W...",
      "................",
    ],
  },
  // Wither - boss, 3 heads
  wither: {
    w: 16,
    h: 14,
    pixels: [
      ".DDD..DDDD..DDD.",
      "DdddDDddddDDdddD",
      "DdBBddddddddBBdD",
      "DdBBddddddddBBdD",
      "DddddddBBdddddD",
      ".DDDdddBBdddDDD.",
      "...DDDddddDDD...",
      ".....DdddD......",
      ".....DdddD......",
      "....DDddddDD....",
      "...DddddddddD...",
      "..DdddddddddD...",
      "..DDdddddddDD...",
      "...DDDDDDDDD....",
    ],
  },
  // Diamond power-up
  diamond: {
    w: 10,
    h: 10,
    pixels: [
      "....CC....",
      "...CCCC...",
      "..CCccCC..",
      ".CCccccCC.",
      "CCccccccCC",
      ".CCccccCC.",
      "..CCccCC..",
      "...CCCC...",
      "....CC....",
      "..........",
    ],
  },
  // Golden Apple
  golden_apple: {
    w: 10,
    h: 10,
    pixels: [
      "....gg....",
      "...gGg....",
      "..YYYYYY..",
      ".YYyyyyYY.",
      "YYyyyyyyYY",
      "YYyyyyyyYY",
      "YYyyyyyyYY",
      ".YYyyyyYY.",
      "..YYYYYY..",
      "..........",
    ],
  },
  // TNT
  tnt: {
    w: 10,
    h: 10,
    pixels: [
      "...dddd...",
      "..RRRRRR..",
      ".RRrrrrRR.",
      "RRrWWWWrRR",
      "RRrWrrWrRR",
      "RRrWrrWrRR",
      "RRrWWWWrRR",
      ".RRrrrrRR.",
      "..RRRRRR..",
      "..........",
    ],
  },
  // Ender Pearl
  ender_pearl: {
    w: 10,
    h: 10,
    pixels: [
      "...PPPP...",
      "..PPppPP..",
      ".PPpEEpPP.",
      "PPpEEEEpPP",
      "PPpEEEEpPP",
      "PPpEEEEpPP",
      ".PPpEEpPP.",
      "..PPppPP..",
      "...PPPP...",
      "..........",
    ],
  },
};

// Color palette mapping single chars to hex
const COLOR_MAP: Record<string, string> = {
  // Greens
  G: "#4a7a2e",
  g: "#6aaa3e",
  // Whites/Greys
  W: "#cccccc",
  w: "#eeeeee",
  // Darks
  D: "#222222",
  d: "#444444",
  // Reds
  R: "#cc3333",
  r: "#ee5555",
  // Blues/Cyan (diamond)
  C: "#22cccc",
  c: "#44eeee",
  // Yellows (golden apple)
  Y: "#ccaa22",
  y: "#eecc44",
  // Purples (enderman / ender pearl)
  P: "#5522aa",
  p: "#7744cc",
  E: "#cc44ff",
  // Iron/Steel (player ship)
  7: "#777799",
  8: "#99aabb",
  f: "#bbccdd",
  F: "#ddeeff",
  A: "#4488ff",
  // Black (wither eyes)
  B: "#000000",
};

function drawSprite(
  ctx: CanvasRenderingContext2D,
  name: string,
  x: number,
  y: number,
  scale: number
) {
  const sprite = SPRITES[name];
  if (!sprite) return;

  const pixelSize = scale;
  for (let row = 0; row < sprite.pixels.length; row++) {
    const line = sprite.pixels[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      if (ch === ".") continue;
      const color = COLOR_MAP[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(
        Math.floor(x + col * pixelSize),
        Math.floor(y + row * pixelSize),
        pixelSize + 0.5,
        pixelSize + 0.5
      );
    }
  }
}

// ─── AUDIO ───────────────────────────────────────────────────
class SoundEngine {
  private ctx: AudioContext | null = null;

  private getCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    return this.ctx;
  }

  shoot() {
    try {
      const ctx = this.getCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "square";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.1);
    } catch {}
  }

  explosion() {
    try {
      const ctx = this.getCtx();
      const bufferSize = ctx.sampleRate * 0.3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(ctx.currentTime);
    } catch {}
  }

  powerup() {
    try {
      const ctx = this.getCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.25);
    } catch {}
  }

  hit() {
    try {
      const ctx = this.getCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(200, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.08);
    } catch {}
  }

  waveStart() {
    try {
      const ctx = this.getCtx();
      for (let i = 0; i < 3; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "sine";
        const t = ctx.currentTime + i * 0.15;
        osc.frequency.setValueAtTime(330 * (i + 1), t);
        gain.gain.setValueAtTime(0.06, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        osc.start(t);
        osc.stop(t + 0.2);
      }
    } catch {}
  }
}

// ─── GAME CONSTANTS ──────────────────────────────────────────
const CANVAS_W = 800;
const CANVAS_H = 600;
const PLAYER_PIXEL_SCALE = 3;

// ─── ENEMY DEFINITIONS ──────────────────────────────────────
const ENEMY_DEFS: Record<
  EnemyType,
  { hp: number; points: number; shootInterval: number; w: number; h: number; scale: number }
> = {
  zombie: { hp: 2, points: 100, shootInterval: 3000, w: 36, h: 36, scale: 3 },
  skeleton: { hp: 2, points: 150, shootInterval: 2000, w: 36, h: 36, scale: 3 },
  creeper: { hp: 3, points: 200, shootInterval: 2500, w: 36, h: 36, scale: 3 },
  enderman: { hp: 4, points: 300, shootInterval: 1800, w: 30, h: 48, scale: 3 },
  ghast: { hp: 6, points: 400, shootInterval: 1500, w: 48, h: 48, scale: 3 },
  wither: { hp: 20, points: 1000, shootInterval: 800, w: 64, h: 56, scale: 4 },
};

// ─── HELPERS ─────────────────────────────────────────────────
function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function spawnParticles(
  particles: Particle[],
  x: number,
  y: number,
  count: number,
  color: string,
  speed = 3
) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = Math.random() * speed + 0.5;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      life: 1,
      maxLife: 1,
      color,
      size: Math.random() * 4 + 2,
    });
  }
}

function createEnemyWave(wave: number): Enemy[] {
  const enemies: Enemy[] = [];
  const hasBoss = wave % 5 === 0;

  // Determine which enemy types are available for this wave
  const availableTypes: EnemyType[] = ["zombie"];
  if (wave >= 2) availableTypes.push("skeleton");
  if (wave >= 3) availableTypes.push("creeper");
  if (wave >= 4) availableTypes.push("enderman");
  if (wave >= 6) availableTypes.push("ghast");

  const enemyCount = Math.min(5 + wave * 2, 24);
  const cols = Math.min(enemyCount, 8);
  const rows = Math.ceil(enemyCount / cols);

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (row * cols + col >= enemyCount) break;
      const type = availableTypes[Math.floor(Math.random() * availableTypes.length)];
      const def = ENEMY_DEFS[type];
      const spacing = 70;
      const startX = (CANVAS_W - cols * spacing) / 2 + 20;
      const hpScale = 1 + (wave - 1) * 0.3;
      enemies.push({
        x: startX + col * spacing,
        y: 40 + row * 60,
        w: def.w,
        h: def.h,
        hp: Math.ceil(def.hp * hpScale),
        maxHp: Math.ceil(def.hp * hpScale),
        type,
        shootTimer: Math.random() * def.shootInterval,
        shootInterval: Math.max(def.shootInterval - wave * 50, 400),
        points: def.points,
        animFrame: 0,
      });
    }
  }

  if (hasBoss) {
    const def = ENEMY_DEFS.wither;
    const hpScale = 1 + (wave - 1) * 0.5;
    enemies.push({
      x: CANVAS_W / 2 - def.w / 2,
      y: 20,
      w: def.w,
      h: def.h,
      hp: Math.ceil(def.hp * hpScale),
      maxHp: Math.ceil(def.hp * hpScale),
      type: "wither",
      shootTimer: 0,
      shootInterval: def.shootInterval,
      points: def.points * wave,
      animFrame: 0,
    });
  }

  return enemies;
}

// ─── MAIN COMPONENT ──────────────────────────────────────────
export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const soundRef = useRef<SoundEngine | null>(null);
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const [, forceRender] = useState(0);

  const initGame = useCallback((): GameState => {
    let highScore = 0;
    try {
      highScore = parseInt(localStorage.getItem("minevaders_high") || "0", 10) || 0;
    } catch {}

    const stars: Star[] = [];
    for (let i = 0; i < 100; i++) {
      stars.push({
        x: Math.random() * CANVAS_W,
        y: Math.random() * CANVAS_H,
        speed: Math.random() * 0.5 + 0.1,
        size: Math.random() * 2 + 0.5,
        brightness: Math.random(),
      });
    }

    return {
      player: {
        x: CANVAS_W / 2 - 24,
        y: CANVAS_H - 70,
        w: 48,
        h: 48,
        speed: 5,
        hp: 5,
        maxHp: 5,
        shootCooldown: 0,
        shootRate: 200,
        bulletDamage: 1,
        shield: 0,
        shieldMax: 3,
      },
      bullets: [],
      enemies: [],
      particles: [],
      powerUps: [],
      stars,
      score: 0,
      wave: 0,
      gameOver: false,
      gameStarted: false,
      paused: false,
      screenShake: 0,
      combo: 0,
      comboTimer: 0,
      highScore,
      bossWarning: 0,
    };
  }, []);

  const startWave = useCallback((state: GameState) => {
    state.wave++;
    state.enemies = createEnemyWave(state.wave);
    if (state.wave % 5 === 0) {
      state.bossWarning = 120;
    }
    soundRef.current?.waveStart();
  }, []);

  // ─── GAME LOOP ────────────────────────────────────────────
  const update = useCallback(
    (state: GameState, dt: number) => {
      if (state.gameOver || !state.gameStarted || state.paused) return;

      const keys = keysRef.current;
      const { player } = state;

      // Update stars
      for (const star of state.stars) {
        star.y += star.speed;
        if (star.y > CANVAS_H) {
          star.y = 0;
          star.x = Math.random() * CANVAS_W;
        }
      }

      // Screen shake decay
      if (state.screenShake > 0) state.screenShake -= dt * 10;

      // Boss warning
      if (state.bossWarning > 0) state.bossWarning -= 1;

      // Combo timer
      if (state.comboTimer > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) state.combo = 0;
      }

      // Player movement
      if (keys.has("arrowleft") || keys.has("a")) {
        player.x -= player.speed;
      }
      if (keys.has("arrowright") || keys.has("d")) {
        player.x += player.speed;
      }
      player.x = Math.max(0, Math.min(CANVAS_W - player.w, player.x));

      // Player shooting
      player.shootCooldown -= dt * 1000;
      if ((keys.has(" ") || keys.has("arrowup") || keys.has("w")) && player.shootCooldown <= 0) {
        player.shootCooldown = player.shootRate;
        state.bullets.push({
          x: player.x + player.w / 2 - 2,
          y: player.y - 4,
          w: 4,
          h: 10,
          speed: -8,
          damage: player.bulletDamage,
          color: "#4488ff",
        });
        soundRef.current?.shoot();
      }

      // Move bullets
      for (const b of state.bullets) {
        b.y += b.speed;
      }
      state.bullets = state.bullets.filter(
        (b) => b.y > -20 && b.y < CANVAS_H + 20
      );

      // Enemy movement and logic
      const moveDir = Math.sin(Date.now() * 0.001) > 0 ? 1 : -1;
      const moveSpeed = 0.5 + state.wave * 0.15;

      for (const enemy of state.enemies) {
        enemy.x += moveDir * moveSpeed;
        enemy.animFrame += dt;

        // Enemy shooting
        enemy.shootTimer -= dt * 1000;
        if (enemy.shootTimer <= 0) {
          enemy.shootTimer = enemy.shootInterval + Math.random() * 500;
          const bulletColor =
            enemy.type === "creeper"
              ? "#44ff44"
              : enemy.type === "ghast"
              ? "#ff8844"
              : enemy.type === "wither"
              ? "#8844ff"
              : "#ff4444";

          if (enemy.type === "ghast" || enemy.type === "wither") {
            // Fire spread pattern
            for (let a = -1; a <= 1; a++) {
              state.bullets.push({
                x: enemy.x + enemy.w / 2 - 3,
                y: enemy.y + enemy.h,
                w: 6,
                h: 6,
                speed: 3 + state.wave * 0.1,
                damage: 1,
                isEnemy: true,
                color: bulletColor,
              });
              // Offset horizontal
              state.bullets[state.bullets.length - 1].x += a * 15;
            }
          } else {
            state.bullets.push({
              x: enemy.x + enemy.w / 2 - 2,
              y: enemy.y + enemy.h,
              w: 4,
              h: 8,
              speed: 3 + state.wave * 0.1,
              damage: 1,
              isEnemy: true,
              color: bulletColor,
            });
          }
        }
      }

      // Bullet-enemy collision
      const deadEnemies: Set<Enemy> = new Set();
      const deadBullets: Set<Bullet> = new Set();

      for (const b of state.bullets) {
        if (b.isEnemy) continue;
        for (const e of state.enemies) {
          if (deadEnemies.has(e)) continue;
          if (rectsOverlap(b.x, b.y, b.w, b.h, e.x, e.y, e.w, e.h)) {
            deadBullets.add(b);
            e.hp -= b.damage;
            soundRef.current?.hit();
            spawnParticles(
              state.particles,
              b.x,
              b.y,
              3,
              e.type === "creeper" ? "#44ff44" : "#ff8844"
            );

            if (e.hp <= 0) {
              deadEnemies.add(e);
              state.combo++;
              state.comboTimer = 2;
              const multiplier = Math.min(state.combo, 10);
              state.score += e.points * multiplier;
              state.screenShake = 3;
              soundRef.current?.explosion();
              spawnParticles(
                state.particles,
                e.x + e.w / 2,
                e.y + e.h / 2,
                15,
                e.type === "creeper"
                  ? "#44ff44"
                  : e.type === "enderman"
                  ? "#cc44ff"
                  : e.type === "wither"
                  ? "#8844ff"
                  : "#ff8844",
                5
              );

              // Power-up drop chance
              if (Math.random() < 0.15 || e.type === "wither") {
                const types: PowerUp["type"][] = [
                  "diamond",
                  "golden_apple",
                  "tnt",
                  "ender_pearl",
                ];
                const pType = types[Math.floor(Math.random() * types.length)];
                state.powerUps.push({
                  x: e.x + e.w / 2 - 15,
                  y: e.y + e.h / 2,
                  type: pType,
                  w: 30,
                  h: 30,
                  speed: 1.5,
                });
              }
            }
          }
        }
      }

      // Bullet-player collision
      for (const b of state.bullets) {
        if (!b.isEnemy) continue;
        if (
          rectsOverlap(b.x, b.y, b.w, b.h, player.x, player.y, player.w, player.h)
        ) {
          deadBullets.add(b);
          if (player.shield > 0) {
            player.shield--;
            spawnParticles(
              state.particles,
              player.x + player.w / 2,
              player.y,
              5,
              "#44ccff"
            );
          } else {
            player.hp--;
            state.screenShake = 5;
            soundRef.current?.explosion();
            spawnParticles(
              state.particles,
              player.x + player.w / 2,
              player.y + player.h / 2,
              8,
              "#ff4444"
            );
          }

          if (player.hp <= 0) {
            state.gameOver = true;
            if (state.score > state.highScore) {
              state.highScore = state.score;
              try {
                localStorage.setItem("minevaders_high", state.score.toString());
              } catch {}
            }
          }
        }
      }

      // Remove dead things
      state.bullets = state.bullets.filter((b) => !deadBullets.has(b));
      state.enemies = state.enemies.filter((e) => !deadEnemies.has(e));

      // PowerUp movement & collection
      for (const p of state.powerUps) {
        p.y += p.speed;
      }
      const collectedPowerUps: Set<PowerUp> = new Set();
      for (const p of state.powerUps) {
        if (
          rectsOverlap(p.x, p.y, p.w, p.h, player.x, player.y, player.w, player.h)
        ) {
          collectedPowerUps.add(p);
          soundRef.current?.powerup();
          spawnParticles(
            state.particles,
            p.x + p.w / 2,
            p.y + p.h / 2,
            10,
            "#ffff44",
            4
          );

          switch (p.type) {
            case "diamond":
              player.bulletDamage += 1;
              break;
            case "golden_apple":
              player.hp = Math.min(player.hp + 2, player.maxHp);
              break;
            case "tnt":
              // Explode all nearby enemies
              for (const e of state.enemies) {
                const dist = Math.hypot(
                  e.x + e.w / 2 - (p.x + p.w / 2),
                  e.y + e.h / 2 - (p.y + p.h / 2)
                );
                if (dist < 200) {
                  e.hp -= 5;
                  spawnParticles(
                    state.particles,
                    e.x + e.w / 2,
                    e.y + e.h / 2,
                    8,
                    "#ff8844",
                    4
                  );
                }
              }
              state.screenShake = 8;
              soundRef.current?.explosion();
              // Remove dead enemies from TNT
              state.enemies = state.enemies.filter((e) => {
                if (e.hp <= 0) {
                  state.score += e.points;
                  return false;
                }
                return true;
              });
              break;
            case "ender_pearl":
              player.shield = Math.min(player.shield + 2, player.shieldMax);
              break;
          }
        }
      }
      state.powerUps = state.powerUps.filter(
        (p) => !collectedPowerUps.has(p) && p.y < CANVAS_H + 20
      );

      // Particles
      for (const p of state.particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= dt * 2;
      }
      state.particles = state.particles.filter((p) => p.life > 0);

      // Check if wave is cleared
      if (state.enemies.length === 0 && state.wave > 0) {
        startWave(state);
      }
    },
    [startWave]
  );

  // ─── RENDER ───────────────────────────────────────────────
  const render = useCallback((ctx: CanvasRenderingContext2D, state: GameState) => {
    ctx.save();

    // Screen shake
    if (state.screenShake > 0) {
      const shakeX = (Math.random() - 0.5) * state.screenShake * 2;
      const shakeY = (Math.random() - 0.5) * state.screenShake * 2;
      ctx.translate(shakeX, shakeY);
    }

    // Background
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Stars
    for (const star of state.stars) {
      const alpha = 0.3 + star.brightness * 0.7;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }

    if (!state.gameStarted) {
      // Title screen
      ctx.fillStyle = "#4488ff";
      ctx.font = "bold 48px monospace";
      ctx.textAlign = "center";
      ctx.fillText("MINEVADERS", CANVAS_W / 2, 180);

      ctx.fillStyle = "#44ff44";
      ctx.font = "bold 20px monospace";
      ctx.fillText("Minecraft meets Space Invaders", CANVAS_W / 2, 220);

      // Draw sample enemies
      drawSprite(ctx, "zombie", 200, 280, 3);
      drawSprite(ctx, "skeleton", 300, 280, 3);
      drawSprite(ctx, "creeper", 400, 280, 3);
      drawSprite(ctx, "enderman", 500, 270, 3);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 22px monospace";
      ctx.fillText("Press ENTER or SPACE to start", CANVAS_W / 2, 400);

      ctx.fillStyle = "#aaaaaa";
      ctx.font = "16px monospace";
      ctx.fillText("Arrow keys / WASD to move", CANVAS_W / 2, 440);
      ctx.fillText("SPACE / W / UP to shoot", CANVAS_W / 2, 465);

      if (state.highScore > 0) {
        ctx.fillStyle = "#ffaa44";
        ctx.font = "18px monospace";
        ctx.fillText(`High Score: ${state.highScore}`, CANVAS_W / 2, 520);
      }

      // Draw power-up legend
      ctx.font = "12px monospace";
      ctx.fillStyle = "#44eeee";
      ctx.fillText("Diamond = +Damage", 200, 540);
      ctx.fillStyle = "#eecc44";
      ctx.fillText("G.Apple = +Health", 370, 540);
      ctx.fillStyle = "#ee5555";
      ctx.fillText("TNT = Boom!", 510, 540);
      ctx.fillStyle = "#cc44ff";
      ctx.fillText("E.Pearl = +Shield", 650, 540);

      ctx.restore();
      return;
    }

    // Boss warning
    if (state.bossWarning > 0) {
      const alpha = Math.sin(state.bossWarning * 0.2) * 0.3 + 0.3;
      ctx.fillStyle = `rgba(128, 0, 255, ${alpha})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = "#ff44ff";
      ctx.font = "bold 36px monospace";
      ctx.textAlign = "center";
      ctx.fillText("WITHER BOSS INCOMING!", CANVAS_W / 2, CANVAS_H / 2);
    }

    // Power-ups
    for (const p of state.powerUps) {
      drawSprite(ctx, p.type, p.x, p.y, 3);
    }

    // Enemies
    for (const enemy of state.enemies) {
      const def = ENEMY_DEFS[enemy.type];
      drawSprite(ctx, enemy.type, enemy.x, enemy.y, def.scale);

      // HP bar
      if (enemy.hp < enemy.maxHp) {
        const barW = enemy.w;
        const barH = 4;
        const barY = enemy.y - 8;
        ctx.fillStyle = "#333333";
        ctx.fillRect(enemy.x, barY, barW, barH);
        ctx.fillStyle = enemy.hp / enemy.maxHp > 0.5 ? "#44ff44" : "#ff4444";
        ctx.fillRect(enemy.x, barY, barW * (enemy.hp / enemy.maxHp), barH);
      }
    }

    // Player
    drawSprite(ctx, "player", state.player.x, state.player.y, PLAYER_PIXEL_SCALE);

    // Shield effect
    if (state.player.shield > 0) {
      ctx.strokeStyle = `rgba(68, 204, 255, ${0.4 + Math.sin(Date.now() * 0.005) * 0.2})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(
        state.player.x + state.player.w / 2,
        state.player.y + state.player.h / 2,
        state.player.w / 2 + 8,
        state.player.h / 2 + 8,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    // Bullets
    for (const b of state.bullets) {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      // Glow
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 6;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.shadowBlur = 0;
    }

    // Particles
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // ─── HUD ──────────────────────────────────
    ctx.textAlign = "left";

    // Health hearts
    ctx.fillStyle = "#ff4444";
    ctx.font = "16px monospace";
    for (let i = 0; i < state.player.maxHp; i++) {
      const heartX = 10 + i * 22;
      if (i < state.player.hp) {
        ctx.fillStyle = "#ff4444";
        ctx.fillText("\u2764", heartX, 24);
      } else {
        ctx.fillStyle = "#444444";
        ctx.fillText("\u2764", heartX, 24);
      }
    }

    // Shield
    if (state.player.shield > 0) {
      ctx.fillStyle = "#44ccff";
      for (let i = 0; i < state.player.shield; i++) {
        ctx.fillText("\u25c6", 10 + i * 22, 48);
      }
    }

    // Score
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`Score: ${state.score}`, CANVAS_W - 10, 24);

    // Wave
    ctx.fillStyle = "#aaaaaa";
    ctx.font = "14px monospace";
    ctx.fillText(`Wave ${state.wave}`, CANVAS_W - 10, 48);

    // Combo
    if (state.combo > 1) {
      ctx.fillStyle = "#ffaa44";
      ctx.font = "bold 16px monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${state.combo}x COMBO!`, CANVAS_W / 2, 24);
    }

    // Damage level indicator
    if (state.player.bulletDamage > 1) {
      ctx.fillStyle = "#44eeee";
      ctx.font = "12px monospace";
      ctx.textAlign = "left";
      ctx.fillText(`DMG: ${state.player.bulletDamage}`, 10, 70);
    }

    // Game Over
    if (state.gameOver) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.fillStyle = "#ff4444";
      ctx.font = "bold 48px monospace";
      ctx.textAlign = "center";
      ctx.fillText("GAME OVER", CANVAS_W / 2, CANVAS_H / 2 - 40);

      ctx.fillStyle = "#ffffff";
      ctx.font = "24px monospace";
      ctx.fillText(`Score: ${state.score}`, CANVAS_W / 2, CANVAS_H / 2 + 10);

      ctx.fillStyle = "#ffaa44";
      ctx.font = "20px monospace";
      ctx.fillText(`High Score: ${state.highScore}`, CANVAS_W / 2, CANVAS_H / 2 + 50);

      ctx.fillStyle = "#aaaaaa";
      ctx.font = "18px monospace";
      ctx.fillText("Press ENTER to restart", CANVAS_W / 2, CANVAS_H / 2 + 100);
    }

    ctx.restore();
  }, []);

  // ─── MAIN LOOP ────────────────────────────────────────────
  const gameLoop = useCallback(
    (timestamp: number) => {
      const state = stateRef.current;
      if (!state) return;

      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = timestamp;

      update(state, dt);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        render(ctx, state);
      }

      rafRef.current = requestAnimationFrame(gameLoop);
    },
    [update, render]
  );

  // ─── INIT ─────────────────────────────────────────────────
  useEffect(() => {
    soundRef.current = new SoundEngine();
    stateRef.current = initGame();
    lastTimeRef.current = performance.now();
    rafRef.current = requestAnimationFrame(gameLoop);

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      keysRef.current.add(key);

      const state = stateRef.current;
      if (!state) return;

      if (key === "enter" || key === " ") {
        if (!state.gameStarted) {
          state.gameStarted = true;
          startWave(state);
          forceRender((n) => n + 1);
          e.preventDefault();
        } else if (state.gameOver) {
          stateRef.current = initGame();
          stateRef.current.gameStarted = true;
          startWave(stateRef.current);
          forceRender((n) => n + 1);
          e.preventDefault();
        }
      }

      if (key === "p" || key === "escape") {
        if (state.gameStarted && !state.gameOver) {
          state.paused = !state.paused;
          forceRender((n) => n + 1);
        }
      }

      // Prevent scrolling
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [initGame, gameLoop, startWave]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#0a0a0a] select-none">
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="border-2 border-[#333] rounded-lg shadow-[0_0_40px_rgba(68,136,255,0.2)]"
        style={{ imageRendering: "pixelated" }}
      />
      <div className="mt-4 text-[#666] text-sm font-mono text-center">
        <span className="text-[#888]">WASD/Arrows</span> Move &nbsp;|&nbsp;
        <span className="text-[#888]">Space/W/Up</span> Shoot &nbsp;|&nbsp;
        <span className="text-[#888]">P/Esc</span> Pause
      </div>
    </div>
  );
}
