"use client";

import { useEffect, useRef, useCallback, useState } from "react";

// ─── TYPES ───────────────────────────────────────────────────
interface Vec2 {
  x: number;
  y: number;
}

type WeaponType =
  | "iron_sword"
  | "flame_bow"
  | "trident"
  | "crossbow"
  | "blaze_rod"
  | "dragon_breath";

interface Bullet extends Vec2 {
  w: number;
  h: number;
  speed: number;
  speedX?: number;
  damage: number;
  isEnemy?: boolean;
  color: string;
  weapon?: WeaponType;
  piercing?: boolean;
  homing?: boolean;
  trail?: boolean;
  aoe?: boolean;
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
  type:
    | "diamond"
    | "golden_apple"
    | "tnt"
    | "ender_pearl"
    | "iron_sword"
    | "flame_bow"
    | "trident"
    | "crossbow"
    | "blaze_rod"
    | "dragon_breath";
  w: number;
  h: number;
  speed: number;
}

interface Star extends Vec2 {
  speed: number;
  size: number;
  brightness: number;
}

type EnemyType =
  | "zombie"
  | "skeleton"
  | "creeper"
  | "enderman"
  | "ghast"
  | "wither";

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
  weapon: WeaponType;
  weaponTimer: number;
}

interface TouchState {
  active: boolean;
  x: number;
  y: number;
  startX: number;
  startY: number;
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
  weaponPopup: string;
  weaponPopupTimer: number;
  isTouchDevice: boolean;
}

// ─── WEAPON DEFINITIONS ─────────────────────────────────────
const WEAPON_INFO: Record<
  WeaponType,
  {
    name: string;
    desc: string;
    color: string;
    shootRate: number;
    damage: number;
    duration: number; // seconds, 0 = permanent until replaced
  }
> = {
  iron_sword: {
    name: "Iron Sword",
    desc: "Default blaster",
    color: "#bbccdd",
    shootRate: 200,
    damage: 1,
    duration: 0,
  },
  flame_bow: {
    name: "Flame Bow",
    desc: "Rapid fire arrows",
    color: "#ff8844",
    shootRate: 100,
    damage: 1,
    duration: 12,
  },
  trident: {
    name: "Trident",
    desc: "Piercing triple shot",
    color: "#44dddd",
    shootRate: 300,
    damage: 2,
    duration: 10,
  },
  crossbow: {
    name: "Crossbow",
    desc: "Spread shot",
    color: "#aa8866",
    shootRate: 350,
    damage: 1,
    duration: 12,
  },
  blaze_rod: {
    name: "Blaze Rod",
    desc: "Homing fireballs",
    color: "#ffaa22",
    shootRate: 400,
    damage: 3,
    duration: 8,
  },
  dragon_breath: {
    name: "Dragon Breath",
    desc: "AOE explosions",
    color: "#cc44ff",
    shootRate: 500,
    damage: 2,
    duration: 8,
  },
};

// ─── PIXEL ART DRAWING ──────────────────────────────────────
const SPRITES: Record<string, { w: number; h: number; pixels: string[] }> = {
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
  // ─── WEAPON DROP SPRITES ──────────────────────────────────
  flame_bow: {
    w: 10,
    h: 10,
    pixels: [
      "..........",
      "..RR.....r",
      ".RrrR...r.",
      ".RrrR..r..",
      "..Rr..r...",
      "...Rrr....",
      "...rRrR...",
      "..r..RrrR.",
      ".r...RrrR.",
      "r.....RR..",
    ],
  },
  trident: {
    w: 10,
    h: 10,
    pixels: [
      ".C..CC..C.",
      ".Cc.CC.cC.",
      "..CcCCcC..",
      "...CCCC...",
      "....CC....",
      "....cc....",
      "....cc....",
      "....cc....",
      "....cc....",
      "....CC....",
    ],
  },
  crossbow: {
    w: 10,
    h: 10,
    pixels: [
      "..........",
      "dd......dd",
      ".dd....dd.",
      "..dddddd..",
      "...dWWd...",
      "...dWWd...",
      "..dddddd..",
      "....dd....",
      "....dd....",
      "....dd....",
    ],
  },
  blaze_rod: {
    w: 10,
    h: 10,
    pixels: [
      "....YY....",
      "...YyyY...",
      "...YyyY...",
      "..RYyyYR..",
      ".R.YyyY.R.",
      "...YyyY...",
      "..RYyyYR..",
      ".R.YyyY.R.",
      "...YyyY...",
      "....YY....",
    ],
  },
  dragon_breath: {
    w: 10,
    h: 10,
    pixels: [
      "...PPPP...",
      "..PEppEP..",
      ".PEEppEEP.",
      "PEEEppEEEP",
      "PEEppppEEP",
      "PEEppppEEP",
      "PEEEppEEEP",
      ".PEEppEEP.",
      "..PEppEP..",
      "...PPPP...",
    ],
  },
};

// Color palette
const COLOR_MAP: Record<string, string> = {
  G: "#4a7a2e",
  g: "#6aaa3e",
  W: "#cccccc",
  w: "#eeeeee",
  D: "#222222",
  d: "#444444",
  R: "#cc3333",
  r: "#ee5555",
  C: "#22cccc",
  c: "#44eeee",
  Y: "#ccaa22",
  y: "#eecc44",
  P: "#5522aa",
  p: "#7744cc",
  E: "#cc44ff",
  7: "#777799",
  8: "#99aabb",
  f: "#bbccdd",
  F: "#ddeeff",
  A: "#4488ff",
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
    if (!this.ctx) this.ctx = new AudioContext();
    return this.ctx;
  }

  shoot(weapon?: WeaponType) {
    try {
      const ctx = this.getCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      switch (weapon) {
        case "flame_bow":
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(1200, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.05);
          gain.gain.setValueAtTime(0.05, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.05);
          break;
        case "trident":
          osc.type = "sine";
          osc.frequency.setValueAtTime(600, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.12);
          gain.gain.setValueAtTime(0.07, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.12);
          break;
        case "crossbow":
          osc.type = "triangle";
          osc.frequency.setValueAtTime(300, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.08);
          gain.gain.setValueAtTime(0.08, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.08);
          break;
        case "blaze_rod":
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(200, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.15);
          gain.gain.setValueAtTime(0.06, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.15);
          break;
        case "dragon_breath":
          osc.type = "square";
          osc.frequency.setValueAtTime(150, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.2);
          gain.gain.setValueAtTime(0.06, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.2);
          break;
        default:
          osc.type = "square";
          osc.frequency.setValueAtTime(880, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.1);
          gain.gain.setValueAtTime(0.08, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.1);
      }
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

  weaponPickup() {
    try {
      const ctx = this.getCtx();
      for (let i = 0; i < 4; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "sine";
        const t = ctx.currentTime + i * 0.08;
        osc.frequency.setValueAtTime(440 * (1 + i * 0.25), t);
        gain.gain.setValueAtTime(0.07, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.start(t);
        osc.stop(t + 0.12);
      }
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

const ENEMY_DEFS: Record<
  EnemyType,
  {
    hp: number;
    points: number;
    shootInterval: number;
    w: number;
    h: number;
    scale: number;
  }
> = {
  zombie: { hp: 2, points: 100, shootInterval: 3000, w: 36, h: 36, scale: 3 },
  skeleton: {
    hp: 2,
    points: 150,
    shootInterval: 2000,
    w: 36,
    h: 36,
    scale: 3,
  },
  creeper: {
    hp: 3,
    points: 200,
    shootInterval: 2500,
    w: 36,
    h: 36,
    scale: 3,
  },
  enderman: {
    hp: 4,
    points: 300,
    shootInterval: 1800,
    w: 30,
    h: 48,
    scale: 3,
  },
  ghast: { hp: 6, points: 400, shootInterval: 1500, w: 48, h: 48, scale: 3 },
  wither: {
    hp: 20,
    points: 1000,
    shootInterval: 800,
    w: 64,
    h: 56,
    scale: 4,
  },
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
      const type =
        availableTypes[Math.floor(Math.random() * availableTypes.length)];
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

// ─── WEAPON SHOOTING LOGIC ──────────────────────────────────
function fireWeapon(
  state: GameState,
  player: Player
): Bullet[] {
  const cx = player.x + player.w / 2;
  const top = player.y - 4;
  const w = WEAPON_INFO[player.weapon];
  const dmg = w.damage + player.bulletDamage - 1; // base weapon dmg + bonus from diamonds

  switch (player.weapon) {
    case "iron_sword":
      return [
        {
          x: cx - 2,
          y: top,
          w: 4,
          h: 10,
          speed: -8,
          damage: dmg,
          color: "#4488ff",
        },
      ];

    case "flame_bow":
      // Rapid single fire with trail
      return [
        {
          x: cx - 2,
          y: top,
          w: 4,
          h: 8,
          speed: -10,
          damage: dmg,
          color: "#ff8844",
          weapon: "flame_bow",
          trail: true,
        },
      ];

    case "trident":
      // 3 piercing projectiles
      return [
        {
          x: cx - 2,
          y: top,
          w: 4,
          h: 12,
          speed: -7,
          speedX: 0,
          damage: dmg,
          color: "#44dddd",
          weapon: "trident",
          piercing: true,
        },
        {
          x: cx - 14,
          y: top + 6,
          w: 4,
          h: 12,
          speed: -6.5,
          speedX: -0.5,
          damage: dmg,
          color: "#44dddd",
          weapon: "trident",
          piercing: true,
        },
        {
          x: cx + 10,
          y: top + 6,
          w: 4,
          h: 12,
          speed: -6.5,
          speedX: 0.5,
          damage: dmg,
          color: "#44dddd",
          weapon: "trident",
          piercing: true,
        },
      ];

    case "crossbow":
      // 5-way spread
      return [-2, -1, 0, 1, 2].map((a) => ({
        x: cx - 2,
        y: top,
        w: 3,
        h: 6,
        speed: -7,
        speedX: a * 1.8,
        damage: dmg,
        color: "#aa8866",
        weapon: "crossbow",
      }));

    case "blaze_rod":
      // Single homing fireball
      return [
        {
          x: cx - 4,
          y: top,
          w: 8,
          h: 8,
          speed: -5,
          damage: dmg,
          color: "#ffaa22",
          weapon: "blaze_rod",
          homing: true,
        },
      ];

    case "dragon_breath":
      // AOE explosive shot
      return [
        {
          x: cx - 5,
          y: top,
          w: 10,
          h: 10,
          speed: -6,
          damage: dmg,
          color: "#cc44ff",
          weapon: "dragon_breath",
          aoe: true,
        },
      ];

    default:
      return [
        {
          x: cx - 2,
          y: top,
          w: 4,
          h: 10,
          speed: -8,
          damage: dmg,
          color: "#4488ff",
        },
      ];
  }
}

// ─── MAIN COMPONENT ──────────────────────────────────────────
export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const soundRef = useRef<SoundEngine | null>(null);
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const touchRef = useRef<TouchState>({
    active: false,
    x: CANVAS_W / 2,
    y: CANVAS_H / 2,
    startX: 0,
    startY: 0,
  });
  const [, forceRender] = useState(0);

  const initGame = useCallback((): GameState => {
    let highScore = 0;
    try {
      highScore =
        parseInt(localStorage.getItem("minevaders_high") || "0", 10) || 0;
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
        weapon: "iron_sword",
        weaponTimer: 0,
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
      weaponPopup: "",
      weaponPopupTimer: 0,
      isTouchDevice: false,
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

      // Stars
      for (const star of state.stars) {
        star.y += star.speed;
        if (star.y > CANVAS_H) {
          star.y = 0;
          star.x = Math.random() * CANVAS_W;
        }
      }

      // Screen shake
      if (state.screenShake > 0) state.screenShake -= dt * 10;

      // Boss warning
      if (state.bossWarning > 0) state.bossWarning -= 1;

      // Combo timer
      if (state.comboTimer > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) state.combo = 0;
      }

      // Weapon popup timer
      if (state.weaponPopupTimer > 0) {
        state.weaponPopupTimer -= dt;
      }

      // Weapon duration timer
      if (player.weapon !== "iron_sword" && player.weaponTimer > 0) {
        player.weaponTimer -= dt;
        if (player.weaponTimer <= 0) {
          player.weapon = "iron_sword";
          player.shootRate = WEAPON_INFO.iron_sword.shootRate;
          state.weaponPopup = "Iron Sword";
          state.weaponPopupTimer = 1.5;
        }
      }

      // Apply weapon shoot rate
      const wInfo = WEAPON_INFO[player.weapon];
      player.shootRate = wInfo.shootRate;

      // Player movement — keyboard
      if (keys.has("arrowleft") || keys.has("a")) {
        player.x -= player.speed;
      }
      if (keys.has("arrowright") || keys.has("d")) {
        player.x += player.speed;
      }

      // Player movement — touch: move toward touch X position
      const touch = touchRef.current;
      if (touch.active) {
        const targetX = touch.x - player.w / 2;
        const dx = targetX - player.x;
        if (Math.abs(dx) > 3) {
          player.x += Math.sign(dx) * Math.min(Math.abs(dx), player.speed + 2);
        }
      }

      player.x = Math.max(0, Math.min(CANVAS_W - player.w, player.x));

      // Player shooting — keyboard or auto-fire on touch
      player.shootCooldown -= dt * 1000;
      const wantsShoot =
        keys.has(" ") || keys.has("arrowup") || keys.has("w") || touch.active;
      if (wantsShoot && player.shootCooldown <= 0) {
        player.shootCooldown = player.shootRate;
        const newBullets = fireWeapon(state, player);
        state.bullets.push(...newBullets);
        soundRef.current?.shoot(player.weapon);
      }

      // Move bullets
      for (const b of state.bullets) {
        b.y += b.speed;
        if (b.speedX) b.x += b.speedX;

        // Homing behavior
        if (b.homing && !b.isEnemy && state.enemies.length > 0) {
          let closest: Enemy | null = null;
          let closestDist = Infinity;
          for (const e of state.enemies) {
            const dist = Math.hypot(
              e.x + e.w / 2 - b.x,
              e.y + e.h / 2 - b.y
            );
            if (dist < closestDist) {
              closestDist = dist;
              closest = e;
            }
          }
          if (closest) {
            const dx = closest.x + closest.w / 2 - b.x;
            const dy = closest.y + closest.h / 2 - b.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0) {
              b.speedX = (b.speedX || 0) + (dx / dist) * 0.3;
              b.speed += (dy / dist) * 0.1;
              // Clamp speed
              b.speed = Math.max(-8, Math.min(-2, b.speed));
              b.speedX = Math.max(-4, Math.min(4, b.speedX || 0));
            }
          }
        }

        // Trail particles for flame bow
        if (b.trail && !b.isEnemy && Math.random() < 0.5) {
          state.particles.push({
            x: b.x + b.w / 2,
            y: b.y + b.h,
            vx: (Math.random() - 0.5) * 1,
            vy: Math.random() * 2,
            life: 0.3,
            maxLife: 0.3,
            color: Math.random() > 0.5 ? "#ff8844" : "#ffcc22",
            size: Math.random() * 3 + 1,
          });
        }
      }
      state.bullets = state.bullets.filter(
        (b) => b.y > -20 && b.y < CANVAS_H + 20 && b.x > -20 && b.x < CANVAS_W + 20
      );

      // Enemy movement and logic
      const moveDir = Math.sin(Date.now() * 0.001) > 0 ? 1 : -1;
      const moveSpeed = 0.5 + state.wave * 0.15;

      for (const enemy of state.enemies) {
        enemy.x += moveDir * moveSpeed;
        enemy.animFrame += dt;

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
            for (let a = -1; a <= 1; a++) {
              state.bullets.push({
                x: enemy.x + enemy.w / 2 - 3 + a * 15,
                y: enemy.y + enemy.h,
                w: 6,
                h: 6,
                speed: 3 + state.wave * 0.1,
                damage: 1,
                isEnemy: true,
                color: bulletColor,
              });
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
        if (deadBullets.has(b)) continue;
        for (const e of state.enemies) {
          if (deadEnemies.has(e)) continue;
          if (rectsOverlap(b.x, b.y, b.w, b.h, e.x, e.y, e.w, e.h)) {
            // Piercing bullets don't die on hit
            if (!b.piercing) {
              deadBullets.add(b);
            }

            // AOE damage
            if (b.aoe) {
              deadBullets.add(b);
              state.screenShake = 4;
              spawnParticles(
                state.particles,
                b.x,
                b.y,
                12,
                "#cc44ff",
                5
              );
              // Damage all enemies in radius
              for (const e2 of state.enemies) {
                const dist = Math.hypot(
                  e2.x + e2.w / 2 - b.x,
                  e2.y + e2.h / 2 - b.y
                );
                if (dist < 100) {
                  e2.hp -= b.damage;
                  spawnParticles(
                    state.particles,
                    e2.x + e2.w / 2,
                    e2.y + e2.h / 2,
                    5,
                    "#cc44ff",
                    3
                  );
                  if (e2.hp <= 0 && !deadEnemies.has(e2)) {
                    deadEnemies.add(e2);
                    state.combo++;
                    state.comboTimer = 2;
                    state.score +=
                      e2.points * Math.min(state.combo, 10);
                    soundRef.current?.explosion();
                    spawnParticles(
                      state.particles,
                      e2.x + e2.w / 2,
                      e2.y + e2.h / 2,
                      15,
                      "#cc44ff",
                      5
                    );
                  }
                }
              }
              break; // AOE bullet is consumed
            }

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

              // ─── DROP LOGIC: 50% weapon, else 15% power-up ───
              if (Math.random() < 0.5) {
                // 50% chance weapon drop
                const weaponTypes: WeaponType[] = [
                  "flame_bow",
                  "trident",
                  "crossbow",
                  "blaze_rod",
                  "dragon_breath",
                ];
                const wType =
                  weaponTypes[
                    Math.floor(Math.random() * weaponTypes.length)
                  ];
                state.powerUps.push({
                  x: e.x + e.w / 2 - 15,
                  y: e.y + e.h / 2,
                  type: wType,
                  w: 30,
                  h: 30,
                  speed: 1.5,
                });
              } else if (Math.random() < 0.3 || e.type === "wither") {
                // ~15% power-up (or guaranteed from wither)
                const types: PowerUp["type"][] = [
                  "diamond",
                  "golden_apple",
                  "tnt",
                  "ender_pearl",
                ];
                const pType =
                  types[Math.floor(Math.random() * types.length)];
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

            if (!b.piercing) break; // Non-piercing stops at first enemy
          }
        }
      }

      // Bullet-player collision
      for (const b of state.bullets) {
        if (!b.isEnemy) continue;
        if (
          rectsOverlap(
            b.x,
            b.y,
            b.w,
            b.h,
            player.x,
            player.y,
            player.w,
            player.h
          )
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
                localStorage.setItem(
                  "minevaders_high",
                  state.score.toString()
                );
              } catch {}
            }
          }
        }
      }

      // Remove dead
      state.bullets = state.bullets.filter((b) => !deadBullets.has(b));
      state.enemies = state.enemies.filter((e) => !deadEnemies.has(e));

      // PowerUp movement & collection
      for (const p of state.powerUps) {
        p.y += p.speed;
      }
      const collectedPowerUps: Set<PowerUp> = new Set();
      const weaponDropTypes: Set<string> = new Set([
        "flame_bow",
        "trident",
        "crossbow",
        "blaze_rod",
        "dragon_breath",
      ]);

      for (const p of state.powerUps) {
        if (
          rectsOverlap(
            p.x,
            p.y,
            p.w,
            p.h,
            player.x,
            player.y,
            player.w,
            player.h
          )
        ) {
          collectedPowerUps.add(p);

          if (weaponDropTypes.has(p.type)) {
            // Weapon pickup
            const wType = p.type as WeaponType;
            const wInfo = WEAPON_INFO[wType];
            player.weapon = wType;
            player.weaponTimer = wInfo.duration;
            player.shootRate = wInfo.shootRate;
            state.weaponPopup = wInfo.name;
            state.weaponPopupTimer = 2;
            soundRef.current?.weaponPickup();
            spawnParticles(
              state.particles,
              p.x + p.w / 2,
              p.y + p.h / 2,
              12,
              wInfo.color,
              4
            );
          } else {
            // Original power-ups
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
                state.enemies = state.enemies.filter((e) => {
                  if (e.hp <= 0) {
                    state.score += e.points;
                    return false;
                  }
                  return true;
                });
                break;
              case "ender_pearl":
                player.shield = Math.min(
                  player.shield + 2,
                  player.shieldMax
                );
                break;
            }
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

      // Wave cleared
      if (state.enemies.length === 0 && state.wave > 0) {
        startWave(state);
      }
    },
    [startWave]
  );

  // ─── RENDER ───────────────────────────────────────────────
  const render = useCallback(
    (ctx: CanvasRenderingContext2D, state: GameState) => {
      ctx.save();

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
        ctx.fillText("MINEVADERS", CANVAS_W / 2, 150);

        ctx.fillStyle = "#44ff44";
        ctx.font = "bold 20px monospace";
        ctx.fillText("Minecraft meets Space Invaders", CANVAS_W / 2, 190);

        // Sample enemies
        drawSprite(ctx, "zombie", 200, 230, 3);
        drawSprite(ctx, "skeleton", 300, 230, 3);
        drawSprite(ctx, "creeper", 400, 230, 3);
        drawSprite(ctx, "enderman", 500, 220, 3);

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 22px monospace";
        if (state.isTouchDevice) {
          ctx.fillText("Tap to start", CANVAS_W / 2, 340);
        } else {
          ctx.fillText("Press ENTER or SPACE to start", CANVAS_W / 2, 340);
        }

        ctx.fillStyle = "#aaaaaa";
        ctx.font = "16px monospace";
        if (state.isTouchDevice) {
          ctx.fillText("Touch & drag to move", CANVAS_W / 2, 375);
          ctx.fillText("Auto-fires while touching", CANVAS_W / 2, 398);
        } else {
          ctx.fillText("Arrow keys / WASD to move", CANVAS_W / 2, 375);
          ctx.fillText("SPACE / W / UP to shoot", CANVAS_W / 2, 398);
        }

        // Weapon legend
        ctx.fillStyle = "#ffaa44";
        ctx.font = "bold 14px monospace";
        ctx.fillText("── WEAPON DROPS (50% chance) ──", CANVAS_W / 2, 435);
        ctx.font = "12px monospace";

        const weapons: { name: string; desc: string; color: string; sprite: string }[] = [
          { name: "Flame Bow", desc: "Rapid fire", color: "#ff8844", sprite: "flame_bow" },
          { name: "Trident", desc: "Piercing x3", color: "#44dddd", sprite: "trident" },
          { name: "Crossbow", desc: "5-way spread", color: "#aa8866", sprite: "crossbow" },
          { name: "Blaze Rod", desc: "Homing", color: "#ffaa22", sprite: "blaze_rod" },
          { name: "Dragon Breath", desc: "AOE blast", color: "#cc44ff", sprite: "dragon_breath" },
        ];
        weapons.forEach((w, i) => {
          const wx = 100 + i * 130;
          drawSprite(ctx, w.sprite, wx, 450, 2.5);
          ctx.fillStyle = w.color;
          ctx.fillText(w.name, wx + 12, 482);
          ctx.fillStyle = "#888";
          ctx.fillText(w.desc, wx + 12, 496);
        });

        // Power-up legend
        ctx.fillStyle = "#ffaa44";
        ctx.font = "bold 14px monospace";
        ctx.fillText("── POWER-UPS ──", CANVAS_W / 2, 525);
        ctx.font = "12px monospace";
        ctx.fillStyle = "#44eeee";
        ctx.fillText("Diamond=+DMG", 160, 545);
        ctx.fillStyle = "#eecc44";
        ctx.fillText("G.Apple=+HP", 320, 545);
        ctx.fillStyle = "#ee5555";
        ctx.fillText("TNT=Boom!", 460, 545);
        ctx.fillStyle = "#cc44ff";
        ctx.fillText("E.Pearl=Shield", 590, 545);

        if (state.highScore > 0) {
          ctx.fillStyle = "#ffaa44";
          ctx.font = "18px monospace";
          ctx.fillText(
            `High Score: ${state.highScore}`,
            CANVAS_W / 2,
            575
          );
        }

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
        // Glow for weapon drops
        if (
          [
            "flame_bow",
            "trident",
            "crossbow",
            "blaze_rod",
            "dragon_breath",
          ].includes(p.type)
        ) {
          const glow = Math.sin(Date.now() * 0.006) * 0.15 + 0.25;
          const wColor = WEAPON_INFO[p.type as WeaponType]?.color || "#fff";
          ctx.shadowColor = wColor;
          ctx.shadowBlur = 12;
          ctx.fillStyle = `rgba(255,255,255,${glow})`;
          ctx.fillRect(p.x + 5, p.y + 5, p.w - 10, p.h - 10);
          ctx.shadowBlur = 0;
        }
      }

      // Enemies
      for (const enemy of state.enemies) {
        const def = ENEMY_DEFS[enemy.type];
        drawSprite(ctx, enemy.type, enemy.x, enemy.y, def.scale);

        if (enemy.hp < enemy.maxHp) {
          const barW = enemy.w;
          const barH = 4;
          const barY = enemy.y - 8;
          ctx.fillStyle = "#333333";
          ctx.fillRect(enemy.x, barY, barW, barH);
          ctx.fillStyle =
            enemy.hp / enemy.maxHp > 0.5 ? "#44ff44" : "#ff4444";
          ctx.fillRect(
            enemy.x,
            barY,
            barW * (enemy.hp / enemy.maxHp),
            barH
          );
        }
      }

      // Player
      drawSprite(
        ctx,
        "player",
        state.player.x,
        state.player.y,
        PLAYER_PIXEL_SCALE
      );

      // Shield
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

      // Touch indicator
      if (state.isTouchDevice && touchRef.current.active) {
        const tx = touchRef.current.x;
        const alpha = 0.15 + Math.sin(Date.now() * 0.008) * 0.05;
        ctx.strokeStyle = `rgba(68, 136, 255, ${alpha + 0.2})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(tx, 0);
        ctx.lineTo(tx, CANVAS_H);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Bullets
      for (const b of state.bullets) {
        ctx.fillStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = b.aoe ? 12 : b.homing ? 10 : 6;
        ctx.fillRect(b.x, b.y, b.w, b.h);

        // Special bullet visuals
        if (b.homing && !b.isEnemy) {
          ctx.beginPath();
          ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 6, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 170, 34, 0.3)`;
          ctx.fill();
        }
        if (b.aoe && !b.isEnemy) {
          ctx.beginPath();
          ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 8, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(204, 68, 255, 0.3)`;
          ctx.fill();
        }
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

      // Hearts
      ctx.font = "16px monospace";
      for (let i = 0; i < state.player.maxHp; i++) {
        ctx.fillStyle = i < state.player.hp ? "#ff4444" : "#444444";
        ctx.fillText("\u2764", 10 + i * 22, 24);
      }

      // Shield
      if (state.player.shield > 0) {
        ctx.fillStyle = "#44ccff";
        for (let i = 0; i < state.player.shield; i++) {
          ctx.fillText("\u25c6", 10 + i * 22, 48);
        }
      }

      // Current weapon display
      const currentW = WEAPON_INFO[state.player.weapon];
      ctx.fillStyle = currentW.color;
      ctx.font = "bold 13px monospace";
      ctx.fillText(`\u2694 ${currentW.name}`, 10, 70);
      if (
        state.player.weapon !== "iron_sword" &&
        state.player.weaponTimer > 0
      ) {
        // Timer bar
        const maxDur = WEAPON_INFO[state.player.weapon].duration;
        const pct = state.player.weaponTimer / maxDur;
        ctx.fillStyle = "#333";
        ctx.fillRect(10, 76, 100, 4);
        ctx.fillStyle = currentW.color;
        ctx.fillRect(10, 76, 100 * pct, 4);
      }

      // Damage bonus
      if (state.player.bulletDamage > 1) {
        ctx.fillStyle = "#44eeee";
        ctx.font = "12px monospace";
        ctx.fillText(`DMG: ${state.player.bulletDamage}`, 10, 94);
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

      // Weapon pickup popup
      if (state.weaponPopupTimer > 0) {
        const alpha = Math.min(1, state.weaponPopupTimer / 0.5);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#000000aa";
        ctx.fillRect(CANVAS_W / 2 - 120, CANVAS_H / 2 + 100, 240, 40);
        ctx.fillStyle =
          WEAPON_INFO[state.player.weapon]?.color || "#ffffff";
        ctx.font = "bold 18px monospace";
        ctx.textAlign = "center";
        ctx.fillText(
          `\u2694 ${state.weaponPopup}!`,
          CANVAS_W / 2,
          CANVAS_H / 2 + 126
        );
        ctx.globalAlpha = 1;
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
        ctx.fillText(
          `Score: ${state.score}`,
          CANVAS_W / 2,
          CANVAS_H / 2 + 10
        );

        ctx.fillStyle = "#ffaa44";
        ctx.font = "20px monospace";
        ctx.fillText(
          `High Score: ${state.highScore}`,
          CANVAS_W / 2,
          CANVAS_H / 2 + 50
        );

        ctx.fillStyle = "#aaaaaa";
        ctx.font = "18px monospace";
        ctx.fillText(
          state.isTouchDevice ? "Tap to restart" : "Press ENTER to restart",
          CANVAS_W / 2,
          CANVAS_H / 2 + 100
        );
      }

      ctx.restore();
    },
    []
  );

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

  // ─── HELPER: convert touch/mouse coords to canvas coords ──
  const getCanvasCoords = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      const scaleX = CANVAS_W / rect.width;
      const scaleY = CANVAS_H / rect.height;
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY,
      };
    },
    []
  );

  // ─── INIT ─────────────────────────────────────────────────
  useEffect(() => {
    soundRef.current = new SoundEngine();
    stateRef.current = initGame();
    // Detect touch device
    const isTouch =
      "ontouchstart" in window || navigator.maxTouchPoints > 0;
    stateRef.current.isTouchDevice = isTouch;

    lastTimeRef.current = performance.now();
    rafRef.current = requestAnimationFrame(gameLoop);

    // ── Keyboard handlers ───────────────────────────────────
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
          stateRef.current.isTouchDevice = state.isTouchDevice;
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

      if (
        ["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)
      ) {
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    // ── Touch handlers ──────────────────────────────────────
    const canvas = canvasRef.current;

    const handleTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      const state = stateRef.current;
      if (!state) return;

      // Mark as touch device
      state.isTouchDevice = true;

      const t = e.touches[0];
      const coords = getCanvasCoords(t.clientX, t.clientY);
      touchRef.current = {
        active: true,
        x: coords.x,
        y: coords.y,
        startX: coords.x,
        startY: coords.y,
      };

      // Tap to start / restart
      if (!state.gameStarted) {
        state.gameStarted = true;
        startWave(state);
        forceRender((n) => n + 1);
      } else if (state.gameOver) {
        const wasTouchDevice = state.isTouchDevice;
        stateRef.current = initGame();
        stateRef.current.gameStarted = true;
        stateRef.current.isTouchDevice = wasTouchDevice;
        startWave(stateRef.current);
        forceRender((n) => n + 1);
      } else if (state.paused) {
        state.paused = false;
        forceRender((n) => n + 1);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      const t = e.touches[0];
      const coords = getCanvasCoords(t.clientX, t.clientY);
      touchRef.current.x = coords.x;
      touchRef.current.y = coords.y;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      e.preventDefault();
      touchRef.current.active = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    if (canvas) {
      canvas.addEventListener("touchstart", handleTouchStart, {
        passive: false,
      });
      canvas.addEventListener("touchmove", handleTouchMove, {
        passive: false,
      });
      canvas.addEventListener("touchend", handleTouchEnd, {
        passive: false,
      });
      canvas.addEventListener("touchcancel", handleTouchEnd, {
        passive: false,
      });
    }

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      if (canvas) {
        canvas.removeEventListener("touchstart", handleTouchStart);
        canvas.removeEventListener("touchmove", handleTouchMove);
        canvas.removeEventListener("touchend", handleTouchEnd);
        canvas.removeEventListener("touchcancel", handleTouchEnd);
      }
    };
  }, [initGame, gameLoop, startWave, getCanvasCoords]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#0a0a0a] select-none p-2 overflow-hidden">
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="border-2 border-[#333] rounded-lg shadow-[0_0_40px_rgba(68,136,255,0.2)] max-w-full max-h-[85vh] touch-none"
        style={{
          imageRendering: "pixelated",
          width: "min(100vw - 16px, 800px)",
          height: "auto",
          aspectRatio: "800 / 600",
        }}
      />
      <div className="mt-2 text-[#666] text-xs sm:text-sm font-mono text-center">
        <span className="hidden sm:inline">
          <span className="text-[#888]">WASD/Arrows</span> Move &nbsp;|&nbsp;
          <span className="text-[#888]">Space/W/Up</span> Shoot &nbsp;|&nbsp;
          <span className="text-[#888]">P/Esc</span> Pause
        </span>
        <span className="sm:hidden text-[#888]">
          Touch &amp; drag to move &bull; Auto-fires while touching
        </span>
      </div>
    </div>
  );
}
