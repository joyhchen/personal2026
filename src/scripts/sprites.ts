// 2D Canvas rendering, backed by generated pixel-art sprite images
// (with vector-drawing fallbacks if the images cannot be loaded).

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  style?: 'wood' | 'stone';
}

export interface MerchantStand {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  awningColor: string;
  stripeColor: string;
  title: string;
  subline: string;
  lines: string[];
  hairColor: string;
  outfitColor: string;
  isShop?: boolean;
}

export type SlimeColor = 'green' | 'blue' | 'orange' | 'pink';

export interface SlimeEntity {
  id: string;
  color: SlimeColor;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseX: number;
  hopTimer: number;
  squash: number;
  facing: number;
  heartTimer: number;
  blinkTimer: number;
}

export interface PortalEntity {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sublabel: string;
  targetScene: 'free_market' | 'dungeon';
}

export type BossKind = 'mushmom' | 'slime' | 'tree' | 'pig';

export interface BossEntity {
  kind: BossKind;
  name: string;
  tier: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  facing: number;
  state: 'idle' | 'hop' | 'charge' | 'shoot' | 'dead';
  stateTimer: number;
  hitFlash: number;
  hurtTimer?: number;
  windup?: 'hop' | 'charge' | 'shoot' | null;
  windupTimer?: number;
  windupMax?: number;
  landSquash?: number;
  slamRingTimer?: number;
  deathTime?: number;
  grounded: boolean;
}

export interface PlayerVisual {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  grounded: boolean;
  onPlatform: boolean;
  walkPhase: number;
  attackTimer: number;
  attackDuration: number;
  attackKind: 'slash' | 'beam' | 'nova';
  attackCombo: number;
  invulnTimer: number;
  dead: boolean;
  deathTime?: number;
  levelUpTimer: number;
  landSquash: number;
  dropTimer: number;
}

export interface AttackVfx {
  kind: 'slash_wave' | 'starburst' | 'nova_burst' | 'wand_charge';
  x: number;
  y: number;
  facing: number;
  life: number;
  maxLife: number;
  delay?: number;
  scale: number;
  rotation: number;
  combo?: number;
  crit?: boolean;
}

export interface DamageNumberVisual {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  kind?: 'label' | 'damage';
  amount?: number;
  crit?: boolean;
}

// ---------------------------------------------------------------------------
// Generated sprite assets
// ---------------------------------------------------------------------------

export interface SpriteAsset {
  img: HTMLImageElement;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  frames: number;
  cols: number;
  heightScale?: number;
}

export interface AttackVfxAssets {
  slashArc: SpriteAsset;
  starburst: SpriteAsset;
  wandBurst: SpriteAsset;
  wandBeamH: SpriteAsset;
  wandBeamDU: SpriteAsset;
  wandBeamDD: SpriteAsset;
  wandBeamV: SpriteAsset;
  wandMini: SpriteAsset;
}

export interface BossSpritePair {
  base: SpriteAsset;
  hurt: SpriteAsset;
}

export interface GameAssets {
  joy: { idle: SpriteAsset; walk: SpriteAsset; jump: SpriteAsset; attack: SpriteAsset };
  vfx: AttackVfxAssets;
  vendors: SpriteAsset[];
  slimes: Record<SlimeColor, SpriteAsset>;
  boss: SpriteAsset;
  bossHurt: SpriteAsset;
  bosses: Record<BossKind, BossSpritePair>;
  tombstone: SpriteAsset;
  stall: SpriteAsset;
  potionStall: SpriteAsset;
  portal: SpriteAsset;
  platformWood: SpriteAsset;
  platformStone: SpriteAsset;
  heartBubble: SpriteAsset;
  levelUp: SpriteAsset;
  nameTag: SpriteAsset;
  fmBg: HTMLImageElement;
  dungeonBg: HTMLImageElement;
  floorFm: HTMLImageElement;
  floorDungeon: HTMLImageElement;
}

interface ManifestEntry {
  file: string;
  width: number;
  height: number;
  frames?: number;
  cols?: number;
  heightScale?: number;
  bbox?: { x: number; y: number; w: number; h: number };
}

let assets: GameAssets | null = null;

export function setGameAssets(a: GameAssets | null) {
  assets = a;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

export async function loadGameAssets(): Promise<GameAssets> {
  const res = await fetch('assets/img/manifest.json');
  if (!res.ok) throw new Error('manifest.json unavailable');
  const manifest: Record<string, ManifestEntry> = await res.json();

  const sprite = async (name: string): Promise<SpriteAsset> => {
    const e = manifest[name];
    if (!e) throw new Error(`missing manifest entry for ${name}`);
    const img = await loadImage(`assets/img/${name}`);
    const b = e.bbox ?? { x: 0, y: 0, w: e.width, h: e.height };
    const frames = e.frames ?? 1;
    return {
      img,
      sx: b.x,
      sy: b.y,
      sw: b.w,
      sh: b.h,
      frames,
      cols: e.cols ?? frames,
      heightScale: e.heightScale,
    };
  };

  const [
    joyIdle,
    joyAttack,
    vfxSlashArc,
    vfxStarburst,
    vfxWandBurst,
    vfxWandBeamH,
    vfxWandBeamDU,
    vfxWandBeamDD,
    vfxWandBeamV,
    vfxWandMini,
    vendor1,
    vendor2,
    vendor3,
    green,
    blue,
    orange,
    pink,
    boss,
    bossHurt,
    bossSlime,
    bossSlimeHurt,
    bossTree,
    bossTreeHurt,
    bossPig,
    bossPigHurt,
    tombstone,
    stall,
    potionStall,
    portal,
    wood,
    stone,
    heartBubble,
    levelUp,
    nameTag,
    fmBg,
    dungeonBg,
    floorFm,
    floorDungeon,
  ] = await Promise.all([
    sprite('joy-idle.png'),
    sprite('joy-attack.png'),
    sprite('vfx-slash-arc.png'),
    sprite('vfx-starburst.png'),
    sprite('vfx-wand-burst.png'),
    sprite('vfx-wand-beam-h.png'),
    sprite('vfx-wand-beam-du.png'),
    sprite('vfx-wand-beam-dd.png'),
    sprite('vfx-wand-beam-v.png'),
    sprite('vfx-wand-mini.png'),
    sprite('vendor-1.png'),
    sprite('vendor-2.png'),
    sprite('vendor-3.png'),
    sprite('slime-green.png'),
    sprite('slime-blue.png'),
    sprite('slime-orange.png'),
    sprite('slime-pink.png'),
    sprite('boss.png'),
    sprite('boss-hurt.png'),
    sprite('boss-slime.png'),
    sprite('boss-slime-hurt.png'),
    sprite('boss-tree.png'),
    sprite('boss-tree-hurt.png'),
    sprite('boss-pig.png'),
    sprite('boss-pig-hurt.png'),
    sprite('tombstone.png'),
    sprite('merchant-stall.png'),
    sprite('potion-stall.png'),
    sprite('portal.png'),
    sprite('platform-wood.png'),
    sprite('platform-stone.png'),
    sprite('heart-bubble.png'),
    sprite('level-up.png'),
    sprite('name-tag.png'),
    loadImage('assets/img/fm-background.jpg'),
    loadImage('assets/img/dungeon-background.jpg'),
    loadImage('assets/img/floor-fm.png'),
    loadImage('assets/img/floor-dungeon.png'),
  ]);

  return {
    joy: { idle: joyIdle, walk: joyIdle, jump: joyIdle, attack: joyAttack },
    vfx: {
      slashArc: vfxSlashArc,
      starburst: vfxStarburst,
      wandBurst: vfxWandBurst,
      wandBeamH: vfxWandBeamH,
      wandBeamDU: vfxWandBeamDU,
      wandBeamDD: vfxWandBeamDD,
      wandBeamV: vfxWandBeamV,
      wandMini: vfxWandMini,
    },
    vendors: [vendor1, vendor2, vendor3],
    slimes: { green, blue, orange, pink },
    boss,
    bossHurt,
    bosses: {
      mushmom: { base: boss, hurt: bossHurt },
      slime: { base: bossSlime, hurt: bossSlimeHurt },
      tree: { base: bossTree, hurt: bossTreeHurt },
      pig: { base: bossPig, hurt: bossPigHurt },
    },
    tombstone,
    stall,
    potionStall,
    portal,
    platformWood: wood,
    platformStone: stone,
    heartBubble,
    levelUp,
    nameTag,
    fmBg,
    dungeonBg,
    floorFm,
    floorDungeon,
  };
}

// Display constants (world units)
export const STAND_H = 150;
export const JOY_H = 150;
export const BOSS_H = 185;
export const SLIME_H = 58;
export const PORTAL_H = 150;
export const TOMBSTONE_H = 104;

export function getMerchantRect(stand: MerchantStand): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  const a = stand.isShop ? (assets?.potionStall ?? assets?.stall) : assets?.stall;
  if (!a) return { x: stand.x - 16, y: stand.y - 46, w: stand.w + 32, h: stand.h + 46 };
  const drawW = (STAND_H * a.sw) / a.sh;
  return {
    x: stand.x + stand.w / 2 - drawW / 2,
    y: stand.y + stand.h - STAND_H - 2,
    w: drawW,
    h: STAND_H,
  };
}

// ---------------------------------------------------------------------------
// Shared drawing helpers
// ---------------------------------------------------------------------------

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawSprite(
  ctx: CanvasRenderingContext2D,
  a: SpriteAsset,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  ctx.drawImage(a.img, a.sx, a.sy, a.sw, a.sh, dx, dy, dw, dh);
}

/** Draw one frame of an animated strip/sheet (frames read row-major). */
function drawFrame(
  ctx: CanvasRenderingContext2D,
  a: SpriteAsset,
  frame: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const cols = Math.max(1, a.cols);
  const rows = Math.ceil(a.frames / cols);
  const fx = frame % cols;
  const fy = Math.floor(frame / cols);
  const fw = a.sw / cols;
  const fh = a.sh / rows;
  ctx.drawImage(a.img, a.sx + fx * fw, a.sy + fy * fh, fw, fh, dx, dy, dw, dh);
}

/** Display width of one cell of an animated strip at the given height. */
function frameAspectW(a: SpriteAsset, drawH: number): number {
  const cols = Math.max(1, a.cols);
  const rows = Math.ceil(a.frames / cols);
  return (drawH * (a.sw / cols)) / (a.sh / rows);
}

// ---------------------------------------------------------------------------
// Ambient Atmosphere (Free Market golden dust motes & Dungeon glowing embers)
// ---------------------------------------------------------------------------

export function drawAmbientAtmosphere(
  ctx: CanvasRenderingContext2D,
  scene: 'free_market' | 'dungeon',
  worldW: number,
  groundY: number,
  time: number,
  layer: 'back' | 'front'
) {
  const seedOffset = layer === 'back' ? 1 : 41;
  const minY = -120;
  const spanY = groundY - minY;

  ctx.save();

  if (scene === 'free_market') {
    // Low-key, cozy drifting warm golden dust motes (no harsh additive blowout)
    const count = layer === 'back' ? 16 : 6;
    for (let i = 0; i < count; i++) {
      const k = i + seedOffset;
      const hash1 = ((k * 2654435761) >>> 0) / 4294967296;
      const hash2 = ((k * 1597334677) >>> 0) / 4294967296;
      const hash3 = ((k * 3266489917) >>> 0) / 4294967296;

      const speedY = (layer === 'front' ? 10 : 6.5) + hash1 * 6;
      const baseX = hash2 * worldW;
      const x =
        ((baseX + Math.sin(time * (0.35 + hash3 * 0.3) + k * 1.7) * 22 + time * (2.5 + hash1 * 3.5)) %
          worldW +
          worldW) %
        worldW;
      const y = groundY - ((hash3 * spanY + time * speedY) % spanY);

      const twinkle = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(time * (1.2 + hash1 * 1.5) + k * 2.3), 2);
      const baseAlpha = (layer === 'front' ? 0.22 : 0.16) * twinkle;
      const radius = (layer === 'front' ? 1.5 : 1.1) + hash2 * 1.1;

      // Soft muted warm-gold mote
      const haloR = radius * 2.5;
      const grad = ctx.createRadialGradient(x, y, 0.2, x, y, haloR);
      grad.addColorStop(0, `rgba(255, 244, 206, ${baseAlpha})`);
      grad.addColorStop(0.55, `rgba(255, 214, 138, ${baseAlpha * 0.42})`);
      grad.addColorStop(1, 'rgba(255, 214, 138, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, haloR, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Subtle rising Dungeon glowing embers & arcane cavern sparks
    ctx.globalCompositeOperation = 'lighter';
    const count = layer === 'back' ? 20 : 8;
    for (let i = 0; i < count; i++) {
      const k = i + seedOffset;
      const hash1 = ((k * 2246822519) >>> 0) / 4294967296;
      const hash2 = ((k * 3266489917) >>> 0) / 4294967296;
      const hash3 = ((k * 668265263) >>> 0) / 4294967296;

      const riseSpeed = (layer === 'front' ? 26 : 16) + hash1 * 18;
      const lifeProg = ((hash3 + (time * riseSpeed) / spanY) % 1 + 1) % 1;
      const y = groundY + 12 - lifeProg * (spanY + 12);
      const sway = Math.sin(time * (1.1 + hash2 * 1.3) + k * 2.1) * (16 + hash1 * 14);
      const x = ((hash2 * worldW + sway + time * (hash1 > 0.5 ? 6 : -5)) % worldW + worldW) % worldW;

      const edgeFade = Math.sin(Math.min(1, lifeProg) * Math.PI);
      const flicker = 0.55 + 0.45 * Math.sin(time * (4.5 + hash1 * 4.0) + k * 3.7);
      const alpha = (layer === 'front' ? 0.44 : 0.3) * edgeFade * flicker;
      if (alpha < 0.02) continue;

      const radius = (layer === 'front' ? 1.8 : 1.3) + hash3 * 1.4;
      const palette = i % 5 === 0 ? 'cyan' : i % 3 === 0 ? 'violet' : 'ember';
      const haloR = radius * 3.0;
      const grad = ctx.createRadialGradient(x, y, 0.2, x, y, haloR);
      if (palette === 'ember') {
        grad.addColorStop(0, `rgba(255, 236, 175, ${alpha})`);
        grad.addColorStop(0.5, `rgba(255, 118, 56, ${alpha * 0.45})`);
        grad.addColorStop(1, 'rgba(255, 72, 48, 0)');
      } else if (palette === 'violet') {
        grad.addColorStop(0, `rgba(255, 224, 255, ${alpha})`);
        grad.addColorStop(0.5, `rgba(182, 108, 255, ${alpha * 0.45})`);
        grad.addColorStop(1, 'rgba(148, 72, 255, 0)');
      } else {
        grad.addColorStop(0, `rgba(225, 252, 255, ${alpha})`);
        grad.addColorStop(0.5, `rgba(92, 225, 255, ${alpha * 0.42})`);
        grad.addColorStop(1, 'rgba(92, 225, 255, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, haloR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Backgrounds
// ---------------------------------------------------------------------------

function drawTiledFloor(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  worldW: number,
  worldH: number,
  groundY: number
) {
  const floorH = Math.max(150, worldH - groundY + 12);
  const tileW = (floorH * img.width) / img.height;
  // Slightly overlap adjacent tiles by 1px to avoid subpixel hairline seams on fractional DPI
  const step = Math.max(1, tileW - 1);
  for (let x = 0; x < worldW; x += step) {
    ctx.drawImage(img, x, groundY - 2, tileW, floorH);
  }
}

function drawFmFloor(
  ctx: CanvasRenderingContext2D,
  worldW: number,
  worldH: number,
  groundY: number
) {
  const floorImg = assets?.floorFm;
  if (floorImg) {
    drawTiledFloor(ctx, floorImg, worldW, worldH, groundY);
    return;
  }

  const floorH = worldH - groundY;
  const floorGrad = ctx.createLinearGradient(0, groundY, 0, worldH);
  floorGrad.addColorStop(0, '#d9b48a');
  floorGrad.addColorStop(0.25, '#c1966d');
  floorGrad.addColorStop(1, '#7e5942');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, groundY, worldW, floorH);

  const tileW = 48;
  for (let x = 0; x < worldW; x += tileW) {
    const isAlt = Math.floor(x / tileW) % 2 === 0;
    ctx.fillStyle = isAlt ? 'rgba(255, 240, 215, 0.14)' : 'rgba(65, 38, 25, 0.1)';
    ctx.fillRect(x, groundY, tileW, 24);
    ctx.strokeStyle = 'rgba(72, 42, 30, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, groundY, tileW, 24);
  }
  ctx.fillStyle = '#ffe5bf';
  ctx.fillRect(0, groundY, worldW, 4);
  ctx.fillStyle = '#5a3a2b';
  ctx.fillRect(0, groundY + 4, worldW, 2);
}

function drawDungeonFloor(
  ctx: CanvasRenderingContext2D,
  worldW: number,
  worldH: number,
  groundY: number
) {
  const floorImg = assets?.floorDungeon;
  if (floorImg) {
    drawTiledFloor(ctx, floorImg, worldW, worldH, groundY);
    return;
  }

  const floorGrad = ctx.createLinearGradient(0, groundY, 0, worldH);
  floorGrad.addColorStop(0, '#443c5e');
  floorGrad.addColorStop(0.3, '#2d2642');
  floorGrad.addColorStop(1, '#171226');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, groundY, worldW, worldH - groundY);

  for (let x = 0; x < worldW; x += 56) {
    ctx.strokeStyle = 'rgba(130, 115, 175, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, groundY, 56, 26);
    if ((x / 56) % 3 === 0) {
      ctx.fillStyle = 'rgba(104, 224, 170, 0.35)';
      ctx.fillRect(x + 4, groundY, 24, 4);
    }
  }
  ctx.fillStyle = '#7c70a6';
  ctx.fillRect(0, groundY, worldW, 3);
}

export function drawFreeMarketBackground(
  ctx: CanvasRenderingContext2D,
  worldW: number,
  worldH: number,
  groundY: number,
  platforms: Platform[],
  time: number
) {
  const bg = assets?.fmBg;
  if (bg) {
    // Painted market hall; image bottom sits exactly on the gameplay ground.
    drawCover(ctx, bg, 0, -240, worldW, groundY + 240);
  } else {
    // Vector fallback wall
    const wallGrad = ctx.createLinearGradient(0, -240, 0, groundY);
    wallGrad.addColorStop(0, '#2e1d38');
    wallGrad.addColorStop(0.25, '#3d2848');
    wallGrad.addColorStop(0.6, '#684561');
    wallGrad.addColorStop(1, '#9c6e70');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, -240, worldW, groundY + 240);

    ctx.fillStyle = 'rgba(42, 23, 38, 0.35)';
    ctx.fillRect(0, groundY - 92, worldW, 92);
    ctx.fillStyle = '#c89b6e';
    ctx.fillRect(0, groundY - 96, worldW, 6);

    const windowXs = [190, 480, 770, 1060];
    for (const wx of windowXs) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(wx, 185, 58, Math.PI, 0);
      ctx.lineTo(wx + 58, 325);
      ctx.lineTo(wx - 58, 325);
      ctx.closePath();
      const skyGrad = ctx.createLinearGradient(wx, 125, wx, 325);
      skyGrad.addColorStop(0, '#ffd8b0');
      skyGrad.addColorStop(0.55, '#ffe7c7');
      skyGrad.addColorStop(1, '#fff3dc');
      ctx.fillStyle = skyGrad;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#4c2f3f';
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(wx, 127);
      ctx.lineTo(wx, 325);
      ctx.moveTo(wx - 58, 225);
      ctx.lineTo(wx + 58, 225);
      ctx.stroke();
      ctx.globalAlpha = 0.08 + Math.sin(time * 1.1 + wx) * 0.02;
      ctx.fillStyle = '#fff1c9';
      ctx.beginPath();
      ctx.moveTo(wx - 50, 190);
      ctx.lineTo(wx + 50, 190);
      ctx.lineTo(wx + 145, groundY);
      ctx.lineTo(wx - 10, groundY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    const pillarXs = [60, 340, 625, 915, 1190];
    for (let i = 0; i < pillarXs.length; i++) {
      const px = pillarXs[i];
      ctx.fillStyle = '#53353e';
      ctx.fillRect(px - 18, -240, 36, groundY + 240);
      ctx.fillStyle = '#734b52';
      ctx.fillRect(px - 12, -240, 10, groundY + 240);
      ctx.fillStyle = '#d6a45b';
      ctx.fillRect(px - 22, groundY - 22, 44, 22);
      ctx.fillRect(px - 22, 62, 44, 14);

      if (i === 1 || i === 3) {
        ctx.save();
        const sway = Math.sin(time * 1.5 + i) * 2;
        ctx.fillStyle = '#b9335c';
        ctx.beginPath();
        ctx.moveTo(px - 18, 76);
        ctx.lineTo(px + 18, 76);
        ctx.lineTo(px + 18 + sway, 175);
        ctx.lineTo(px + sway, 195);
        ctx.lineTo(px - 18 + sway, 175);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffd15c';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffd15c';
        ctx.font = 'bold 14px "Azeret Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('FM', px + sway * 0.5, 126);
        ctx.font = 'bold 11px "Azeret Mono", monospace';
        ctx.fillText('CH.1', px + sway * 0.5, 146);
        ctx.restore();
      }

      const lanternY = 92 + Math.sin(time * 2 + i) * 2;
      ctx.save();
      const glow = ctx.createRadialGradient(px, lanternY + 12, 2, px, lanternY + 12, 34);
      glow.addColorStop(0, 'rgba(255, 226, 138, 0.55)');
      glow.addColorStop(1, 'rgba(255, 226, 138, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, lanternY + 12, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffdf85';
      roundRect(ctx, px - 7, lanternY, 14, 18, 4);
      ctx.fill();
      ctx.strokeStyle = '#4e2c26';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  drawFmFloor(ctx, worldW, worldH, groundY);

  // Platforms
  const woodSprite = assets?.platformWood;
  for (const plat of platforms) {
    if (woodSprite) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      roundRect(ctx, plat.x - 4, plat.y + 8, plat.w + 16, 30, 6);
      ctx.fill();
      drawSprite(ctx, woodSprite, plat.x - 8, plat.y - 2, plat.w + 16, 36);
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      roundRect(ctx, plat.x + 4, plat.y + 6, plat.w, plat.h, 5);
      ctx.fill();
      const pGrad = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h);
      pGrad.addColorStop(0, '#d69c65');
      pGrad.addColorStop(1, '#8c5a37');
      ctx.fillStyle = pGrad;
      roundRect(ctx, plat.x, plat.y, plat.w, plat.h, 5);
      ctx.fill();
      ctx.strokeStyle = '#4e2e1d';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#f3c692';
      ctx.fillRect(plat.x + 6, plat.y + 2, plat.w - 12, 3);
      ctx.restore();
    }
  }
}

export function drawDungeonBackground(
  ctx: CanvasRenderingContext2D,
  worldW: number,
  worldH: number,
  groundY: number,
  platforms: Platform[],
  time: number
) {
  const bg = assets?.dungeonBg;
  if (bg) {
    drawCover(ctx, bg, 0, -240, worldW, groundY + 240);
  } else {
    const bgGrad = ctx.createLinearGradient(0, -240, 0, groundY);
    bgGrad.addColorStop(0, '#0a0814');
    bgGrad.addColorStop(0.3, '#0f0c1d');
    bgGrad.addColorStop(0.68, '#1d1636');
    bgGrad.addColorStop(1, '#2b1e45');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, -240, worldW, groundY + 240);

    ctx.fillStyle = '#151029';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = 0; x <= worldW; x += 70) {
      const spike = 45 + ((x * 37) % 55);
      ctx.lineTo(x + 35, spike);
      ctx.lineTo(x + 70, 14);
    }
    ctx.lineTo(worldW, 0);
    ctx.closePath();
    ctx.fill();

    const crystals = [
      { x: 240, y: groundY - 40, color: '#5ce1ff', h: 46 },
      { x: 640, y: groundY - 34, color: '#ff6eb4', h: 38 },
      { x: 1020, y: groundY - 44, color: '#9c7bff', h: 50 },
    ];
    for (const c of crystals) {
      ctx.save();
      const glow = ctx.createRadialGradient(c.x, c.y - c.h * 0.4, 2, c.x, c.y - c.h * 0.4, 60);
      glow.addColorStop(0, c.color + '44');
      glow.addColorStop(1, c.color + '00');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(c.x, c.y - c.h * 0.4, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.moveTo(c.x - 10, c.y + 30);
      ctx.lineTo(c.x - 4, c.y - c.h);
      ctx.lineTo(c.x + 8, c.y - c.h + 10);
      ctx.lineTo(c.x + 12, c.y + 30);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    const torchXs = [150, 440, 820, 1120];
    for (let i = 0; i < torchXs.length; i++) {
      const tx = torchXs[i];
      const ty = 220;
      const flicker = Math.sin(time * 9 + i * 2.1) * 3;
      ctx.save();
      const glow = ctx.createRadialGradient(tx, ty - 8, 4, tx, ty - 8, 72 + flicker);
      glow.addColorStop(0, 'rgba(255, 168, 76, 0.45)');
      glow.addColorStop(0.5, 'rgba(255, 90, 110, 0.16)');
      glow.addColorStop(1, 'rgba(255, 90, 110, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tx, ty - 8, 72 + flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4c4663';
      ctx.fillRect(tx - 4, ty, 8, 24);
      ctx.fillStyle = '#ff7b3b';
      ctx.beginPath();
      ctx.arc(tx, ty - 6, 9 + flicker * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe57f';
      ctx.beginPath();
      ctx.arc(tx, ty - 4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawDungeonFloor(ctx, worldW, worldH, groundY);

  const stoneSprite = assets?.platformStone;
  for (const plat of platforms) {
    if (stoneSprite) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      roundRect(ctx, plat.x - 4, plat.y + 8, plat.w + 16, 32, 6);
      ctx.fill();
      drawSprite(ctx, stoneSprite, plat.x - 8, plat.y - 2, plat.w + 16, 38);
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      roundRect(ctx, plat.x + 4, plat.y + 6, plat.w, plat.h, 5);
      ctx.fill();
      const pGrad = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h);
      pGrad.addColorStop(0, '#5a507c');
      pGrad.addColorStop(1, '#312947');
      ctx.fillStyle = pGrad;
      roundRect(ctx, plat.x, plat.y, plat.w, plat.h, 5);
      ctx.fill();
      ctx.strokeStyle = '#8b7ec2';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------------------
// Merchant stalls
// ---------------------------------------------------------------------------

export function drawMerchantStand(
  ctx: CanvasRenderingContext2D,
  stand: MerchantStand,
  time: number,
  isNearShop = false
) {
  const a = stand.isShop ? (assets?.potionStall ?? assets?.stall) : assets?.stall;

  if (a) {
    const drawW = (STAND_H * a.sw) / a.sh;
    const bx = stand.x + stand.w / 2 - drawW / 2;
    const by = stand.y + stand.h - STAND_H - 2;

    ctx.save();
    if (stand.isShop) {
      const pulse = 0.22 + Math.sin(time * 3.2) * 0.08 + (isNearShop ? 0.16 : 0);
      const glow = ctx.createRadialGradient(
        stand.x + stand.w / 2,
        stand.y + stand.h - 60,
        12,
        stand.x + stand.w / 2,
        stand.y + stand.h - 60,
        104
      );
      glow.addColorStop(0, `rgba(255, 214, 107, ${pulse})`);
      glow.addColorStop(1, 'rgba(255, 214, 107, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(stand.x + stand.w / 2, stand.y + stand.h - 60, 104, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(stand.x + stand.w / 2, stand.y + stand.h - 2, drawW * 0.42, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (stand.id === 'merchant-2') ctx.filter = 'hue-rotate(215deg)';
    else if (stand.id === 'merchant-3' && !assets?.potionStall) {
      ctx.filter = 'hue-rotate(275deg) saturate(0.85)';
    }
    drawSprite(ctx, a, bx, by, drawW, STAND_H);
    ctx.filter = 'none';
    ctx.restore();

    // Vendor sprite standing in front of the stall (Free Market seller
    // style). The stall art's baked-in shopkeeper has been removed, so this
    // is purely decorative placement.
    const vendorAssets = assets?.vendors;
    if (vendorAssets && vendorAssets.length) {
      const idx = stand.id === 'merchant-2' ? 1 : stand.id === 'merchant-3' ? 2 : 0;
      const v = vendorAssets[idx];
      const vH = STAND_H * 0.92;
      const vW = frameAspectW(v, vH);
      // Cropped chibi vendors are centered in their frame.
      const bodyCenterFrac = 0.5;
      const vX = bx + drawW / 2 - bodyCenterFrac * vW;
      const vY = stand.y + stand.h - 6;
      // Source art faces left. Left-side stalls turn to face the market.
      const faceRight = stand.x < 640;
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.beginPath();
      ctx.ellipse(vX + vW / 2, vY, vW * 0.22, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      const frame = Math.floor(time * 2 + idx) % v.frames;
      if (faceRight) {
        ctx.translate(vX + vW, 0);
        ctx.scale(-1, 1);
        drawFrame(ctx, v, frame, 0, vY - vH, vW, vH);
      } else {
        drawFrame(ctx, v, frame, vX, vY - vH, vW, vH);
      }
      ctx.restore();
    }

    drawStallSign(ctx, stand, bx, by, time, isNearShop);
    return;
  }

  // Vector fallback
  const { x, y, w, h } = stand;
  ctx.save();
  ctx.fillStyle = '#6c422a';
  ctx.fillRect(x + 6, y + 18, 8, h - 18);
  ctx.fillRect(x + w - 14, y + 18, 8, h - 18);

  const npcX = x + w / 2;
  const npcY = y + h - 36;
  ctx.fillStyle = stand.outfitColor;
  roundRect(ctx, npcX - 11, npcY - 12, 22, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#ffe1c9';
  ctx.beginPath();
  ctx.arc(npcX, npcY - 22, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = stand.hairColor;
  ctx.beginPath();
  ctx.arc(npcX, npcY - 25, 14, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#23162a';
  ctx.fillRect(npcX - 5, npcY - 22, 2.5, 4);
  ctx.fillRect(npcX + 3, npcY - 22, 2.5, 4);

  ctx.fillStyle = '#a86b3e';
  roundRect(ctx, x, y + h - 28, w, 28, 4);
  ctx.fill();
  ctx.strokeStyle = '#4f2d1b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#d49a64';
  ctx.fillRect(x + 3, y + h - 26, w - 6, 5);

  const stripes = 6;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stand.awningColor : stand.stripeColor;
    ctx.fillRect(x - 4 + i * ((w + 8) / stripes), y + 4, (w + 8) / stripes + 1, 18);
  }
  ctx.strokeStyle = '#4a2634';
  ctx.lineWidth = 2;
  roundRect(ctx, x - 4, y + 4, w + 8, 18, 4);
  ctx.stroke();
  ctx.restore();

  drawStallSign(ctx, stand, x + w / 2 - 62, y - 2, time, isNearShop);
}

function drawStallSign(
  ctx: CanvasRenderingContext2D,
  stand: MerchantStand,
  anchorX: number,
  anchorY: number,
  time: number,
  isNearShop = false
) {
  const signW = stand.isShop ? 140 : 124;
  const signH = 40;
  const sx = anchorX - (stand.isShop ? 8 : 0);
  const sy = anchorY - 48;
  if (stand.isShop) {
    ctx.fillStyle = isNearShop ? 'rgba(255, 214, 107, 0.96)' : 'rgba(22, 29, 66, 0.94)';
    roundRect(ctx, sx, sy, signW, signH, 9);
    ctx.fill();
    ctx.strokeStyle = isNearShop ? '#fff6d6' : '#ffd66b';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = isNearShop ? '#231507' : '#ffd66b';
    ctx.font = '700 11px "Azeret Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(stand.title, sx + signW / 2, sy + 16);
    ctx.fillStyle = isNearShop ? '#5a2240' : '#9ceeff';
    ctx.font = '600 10px "Azeret Mono", monospace';
    ctx.fillText(isNearShop ? '[E / CLICK TO SHOP]' : stand.subline, sx + signW / 2, sy + 31);
    return;
  }

  ctx.fillStyle = 'rgba(255, 252, 244, 0.94)';
  roundRect(ctx, sx, sy, signW, signH, 9);
  ctx.fill();
  ctx.strokeStyle = '#4c365c';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#332040';
  ctx.font = '700 11px "Azeret Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(stand.title, sx + signW / 2, sy + 16);
  ctx.fillStyle = '#9c4e7e';
  ctx.font = '600 10px "Azeret Mono", monospace';
  ctx.fillText(stand.subline, sx + signW / 2, sy + 31);
}

// ---------------------------------------------------------------------------
// Portal
// ---------------------------------------------------------------------------

export function drawPortal(
  ctx: CanvasRenderingContext2D,
  portal: PortalEntity,
  time: number,
  isNear: boolean
) {
  const cx = portal.x + portal.w / 2;
  const bottomY = portal.y + portal.h;
  const a = assets?.portal;

  ctx.save();

  if (a) {
    // Animated 64-frame swirl loop, stretched into a tall portal oval
    const drawW = 112;
    if (isNear) {
      const glow = ctx.createRadialGradient(cx, bottomY - 70, 10, cx, bottomY - 70, 95);
      glow.addColorStop(0, 'rgba(130, 238, 255, 0.55)');
      glow.addColorStop(1, 'rgba(130, 238, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, bottomY - 70, 95, 0, Math.PI * 2);
      ctx.fill();
    }
    const frame = Math.floor(time * 16) % a.frames;
    drawFrame(ctx, a, frame, cx - drawW / 2, bottomY - PORTAL_H, drawW, PORTAL_H);
  } else {
    const glowR = isNear ? 76 : 60;
    const glow = ctx.createRadialGradient(cx, bottomY - 46, 8, cx, bottomY - 46, glowR);
    glow.addColorStop(0, 'rgba(130, 238, 255, 0.72)');
    glow.addColorStop(0.5, 'rgba(92, 168, 255, 0.28)');
    glow.addColorStop(1, 'rgba(92, 168, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, bottomY - 46, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(110, 232, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, bottomY - 4, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, bottomY - 4, 24 + Math.sin(time * 5) * 3, 6, 0, 0, Math.PI * 2);
    ctx.stroke();

    const beamGrad = ctx.createLinearGradient(cx, bottomY - 96, cx, bottomY);
    beamGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    beamGrad.addColorStop(0.35, 'rgba(135, 238, 255, 0.55)');
    beamGrad.addColorStop(0.85, 'rgba(215, 250, 255, 0.85)');
    beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0.95)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.ellipse(cx, bottomY - 44, 24, 48, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    ctx.ellipse(cx, bottomY - 36, 11 + Math.sin(time * 7) * 2, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 6; i++) {
      const phase = (time * 0.9 + i * 0.17) % 1;
      const px = cx + Math.sin(time * 4 + i * 1.7) * 20;
      const py = bottomY - 6 - phase * 86;
      ctx.fillStyle = `rgba(255, 255, 255, ${1 - phase})`;
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Floating sign above portal
  const topY = bottomY - (a ? PORTAL_H : 96);
  const signY = topY - 32;
  const pillW = 148;
  ctx.fillStyle = isNear ? 'rgba(255, 110, 180, 0.94)' : 'rgba(20, 18, 36, 0.88)';
  roundRect(ctx, cx - pillW / 2, signY, pillW, 34, 10);
  ctx.fill();
  ctx.strokeStyle = isNear ? '#fff2f8' : '#5ce1ff';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 11px "Azeret Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(portal.label, cx, signY + 14);
  ctx.fillStyle = isNear ? '#fff6cc' : '#9ceeff';
  ctx.font = '600 10px "Azeret Mono", monospace';
  ctx.fillText(portal.sublabel, cx, signY + 27);

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Slimes
// ---------------------------------------------------------------------------

const SLIME_PALETTES = {
  green: { body: '#6ee068', shade: '#3aa848', gloss: '#d4ffd0', cheek: '#ff8da8' },
  blue: { body: '#5ec9ff', shade: '#2c84cc', gloss: '#d9f4ff', cheek: '#ff96b7' },
  orange: { body: '#ffa24c', shade: '#d9691e', gloss: '#ffe7cc', cheek: '#ff708d' },
  pink: { body: '#ff82c4', shade: '#d94592', gloss: '#ffe0f1', cheek: '#ff4f8b' },
};

export function drawSlime(ctx: CanvasRenderingContext2D, slime: SlimeEntity, time: number) {
  const a = assets?.slimes[slime.color];

  if (a) {
    const drawH = SLIME_H;
    const drawW = (drawH * a.sw) / a.sh;
    const sx = 1 + slime.squash * 0.22;
    const sy = 1 - slime.squash * 0.2;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(slime.x, slime.y + 2, 22 * sx, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(slime.x, slime.y);
    ctx.scale(sx * (slime.facing < 0 ? -1 : 1), sy);
    drawSprite(ctx, a, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();
  } else {
    const pal = SLIME_PALETTES[slime.color];
    const sx = 1 + slime.squash * 0.22;
    const sy = 1 - slime.squash * 0.2;

    ctx.save();
    ctx.translate(slime.x, slime.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 18 * sx, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(sx, sy);

    const sway = Math.sin(time * 5 + slime.baseX) * 2.5;
    ctx.strokeStyle = pal.shade;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(sway, -34, sway * 1.4 + 4, -32);
    ctx.stroke();
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.arc(sway * 1.4 + 4, -32, 4, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(-5, -18, 3, 0, -12, 22);
    grad.addColorStop(0, pal.gloss);
    grad.addColorStop(0.35, pal.body);
    grad.addColorStop(1, pal.shade);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-19, -2);
    ctx.bezierCurveTo(-21, -24, -10, -28, 0, -28);
    ctx.bezierCurveTo(10, -28, 21, -24, 19, -2);
    ctx.quadraticCurveTo(0, 3, -19, -2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2d1c33';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-7, -19, 4.5, 2.5, -0.4, 0, Math.PI * 2);
    ctx.fill();

    const dir = slime.facing >= 0 ? 1 : -1;
    const blinking = slime.blinkTimer > 0;
    ctx.fillStyle = '#231429';
    if (blinking) {
      ctx.fillRect(-7 + dir * 2, -12, 5, 1.8);
      ctx.fillRect(3 + dir * 2, -12, 5, 1.8);
    } else {
      ctx.beginPath();
      ctx.arc(-5 + dir * 2, -12, 2.6, 0, Math.PI * 2);
      ctx.arc(5 + dir * 2, -12, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6 + dir * 2, -14, 1.5, 1.5);
      ctx.fillRect(4 + dir * 2, -14, 1.5, 1.5);
    }

    ctx.fillStyle = pal.cheek;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.ellipse(-10 + dir * 2, -9, 3, 1.8, 0, 0, Math.PI * 2);
    ctx.ellipse(10 + dir * 2, -9, 3, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = '#231429';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(dir * 2, -9.5, 3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  if (slime.heartTimer > 0) {
    const progress = Math.min(1, Math.max(0, 1 - slime.heartTimer / 0.95));
    const hx = slime.x + Math.sin(progress * Math.PI * 2) * 5;
    const hy = slime.y - 62 - progress * 30;
    const scale = 0.8 + Math.sin(Math.min(1, progress * 2.5) * Math.PI * 0.5) * 0.32;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress * progress);
    ctx.translate(hx, hy);
    ctx.scale(scale, scale);
    const heart = assets?.heartBubble;
    if (heart) {
      ctx.imageSmoothingEnabled = false;
      const hSize = 28;
      const hW = (hSize * heart.sw) / heart.sh;
      drawSprite(ctx, heart, -hW / 2, -hSize / 2, hW, hSize);
    } else {
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeText('♥', 0, 0);
      ctx.fillStyle = '#ff4d94';
      ctx.fillText('♥', 0, 0);
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Joy Chen character
// ---------------------------------------------------------------------------

export function drawJoyCharacter(
  ctx: CanvasRenderingContext2D,
  p: PlayerVisual,
  time: number
) {
  const a = assets?.joy;

  // Level-up golden light pillar!
  if (p.levelUpTimer > 0) {
    const alpha = Math.min(1, p.levelUpTimer);
    const pillar = ctx.createLinearGradient(0, p.y - 250, 0, p.y);
    pillar.addColorStop(0, 'rgba(255, 224, 102, 0)');
    pillar.addColorStop(0.5, `rgba(255, 224, 102, ${alpha * 0.4})`);
    pillar.addColorStop(1, `rgba(255, 130, 200, ${alpha * 0.55})`);
    ctx.fillStyle = pillar;
    ctx.fillRect(p.x - 40, p.y - 250, 80, 255);
  }

  // Tombstone if KO'd (classic MapleStory drop-from-above + thud settle)
  if (p.dead) {
    const deathTime = p.deathTime ?? 1;
    const dropDur = 0.28;
    const dropProg = Math.min(1, Math.max(0, deathTime / dropDur));
    const dropY = -(1 - dropProg * dropProg * dropProg) * 260;

    let scaleX = 1;
    let scaleY = 1;
    if (deathTime >= dropDur && deathTime < dropDur + 0.22) {
      const settle = (deathTime - dropDur) / 0.22;
      const amp = Math.sin(settle * Math.PI) * (1 - settle * 0.45);
      scaleX = 1 + 0.14 * amp;
      scaleY = 1 - 0.13 * amp;
    }

    // Ground shadow directly beneath the falling/resting tombstone
    const tomb = assets?.tombstone;
    const drawH = TOMBSTONE_H;
    const drawW = tomb ? (drawH * tomb.sw) / tomb.sh : 56;

    ctx.save();
    const shadowScale = 0.35 + 0.65 * dropProg;
    ctx.fillStyle = `rgba(12, 8, 26, ${0.42 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 1, (drawW * 0.46) * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle ghostly aura & drifting spirit wisps once landed
    if (dropProg >= 1) {
      const pulse = 0.72 + 0.28 * Math.sin(time * 2.6);
      const aura = ctx.createRadialGradient(p.x, p.y - drawH * 0.42, 6, p.x, p.y - drawH * 0.42, drawH * 0.72);
      aura.addColorStop(0, `rgba(176, 168, 255, ${0.22 * pulse})`);
      aura.addColorStop(0.6, `rgba(124, 152, 255, ${0.09 * pulse})`);
      aura.addColorStop(1, 'rgba(124, 152, 255, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(p.x, p.y - drawH * 0.42, drawH * 0.72, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 3; i++) {
        const wispLife = ((time * 0.55 + i * 0.34) % 1 + 1) % 1;
        const wx = p.x + Math.sin(time * 2.1 + i * 2.2) * (16 + i * 5);
        const wy = p.y - 18 - wispLife * (drawH + 22);
        const wAlpha = Math.sin(wispLife * Math.PI) * 0.48;
        const wr = 3 + (1 - wispLife) * 2.5;
        ctx.fillStyle = `rgba(205, 224, 255, ${wAlpha})`;
        ctx.beginPath();
        ctx.arc(wx, wy, wr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.translate(p.x, p.y + dropY);
    ctx.scale(scaleX, scaleY);

    if (tomb) {
      ctx.imageSmoothingEnabled = false;
      drawSprite(ctx, tomb, -drawW / 2, -drawH + 3, drawW, drawH);
    } else {
      ctx.fillStyle = '#8b8ca3';
      roundRect(ctx, -20, -42, 40, 42, 12);
      ctx.fill();
      ctx.strokeStyle = '#2c283d';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#2c283d';
      ctx.font = '700 12px "Azeret Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('R.I.P', 0, -18);
    }
    ctx.restore();
    return;
  }

  const isMoving = Math.abs(p.vx) > 10 && p.grounded;
  const isAttacking = p.attackTimer > 0;

  if (a) {
    // Pick the animation strip + frame (2D action state machine)
    let strip: SpriteAsset;
    let frame: number;
    let lungeX = 0;
    let hoverY = 0;
    let atkScaleX = 1;
    let atkScaleY = 1;
    let ghostAlpha = 0;
    let ghostOffsetX = 0;

    if (isAttacking && a.attack) {
      strip = a.attack;
      const dur = Math.max(0.08, p.attackDuration || 0.34);
      const prog = Math.min(1, Math.max(0, 1 - p.attackTimer / dur));

      if (p.attackKind === 'nova') {
        // Cash Flex Nova: dramatic hover wind-up (Frame 1) -> shouting release (Frame 2) -> landing stride (Frame 3)
        if (prog < 0.32) {
          frame = 1;
          const ease = Math.sin((prog / 0.32) * (Math.PI / 2));
          hoverY = -16 * ease;
          atkScaleX = 1 - 0.04 * ease;
          atkScaleY = 1 + 0.05 * ease;
        } else if (prog < 0.76) {
          frame = 2;
          const p2 = (prog - 0.32) / 0.44;
          hoverY = -16 * (1 - p2 * p2);
          lungeX = Math.sin(p2 * Math.PI) * 6;
          atkScaleX = 1 + Math.sin(p2 * Math.PI) * 0.08;
          atkScaleY = 1 - Math.sin(p2 * Math.PI) * 0.06;
          ghostAlpha = Math.max(0, 0.42 * (1 - p2));
          ghostOffsetX = -10;
        } else {
          frame = 3;
        }
      } else if (p.attackKind === 'beam') {
        // Pink Star Beam: crisp overhead charge (Frame 1) -> blasting release (Frame 2) -> follow-through (Frame 3)
        if (prog < 0.24) {
          frame = 1;
          lungeX = -4 * (prog / 0.24);
        } else if (prog < 0.72) {
          frame = 2;
          const p2 = (prog - 0.24) / 0.48;
          // Crisp recoil snap
          lungeX = (1 - p2) * -8 + p2 * 4;
          atkScaleX = 1 + Math.sin(p2 * Math.PI) * 0.07;
          atkScaleY = 1 - Math.sin(p2 * Math.PI) * 0.04;
          ghostAlpha = Math.max(0, 0.34 * (1 - p2));
          ghostOffsetX = 10;
        } else {
          frame = 3;
        }
      } else {
        // Starlight Slash: full 4-frame sequence (ready -> overhead wind-up -> shouting slash -> stride)
        if (prog < 0.1) {
          frame = 0;
        } else if (prog < 0.34) {
          frame = 1;
          const p1 = (prog - 0.1) / 0.24;
          lungeX = -5 * Math.sin(p1 * Math.PI);
          atkScaleY = 1 + 0.04 * p1;
        } else if (prog < 0.76) {
          frame = 2;
          const p2 = (prog - 0.34) / 0.42;
          lungeX = 11 * Math.sin(Math.min(1, p2 * 1.4) * (Math.PI / 2));
          atkScaleX = 1 + Math.sin(p2 * Math.PI) * 0.08;
          atkScaleY = 1 - Math.sin(p2 * Math.PI) * 0.05;
          ghostAlpha = Math.max(0, 0.38 * (1 - p2));
          ghostOffsetX = -14;
        } else {
          frame = 3;
          const p3 = (prog - 0.76) / 0.24;
          lungeX = 11 * (1 - p3);
        }
      }
    } else if (!p.grounded) {
      strip = a.jump;
      // vy: -640 (launch) .. +700 (fall) mapped across the 13 jump frames
      const t = Math.min(1, Math.max(0, (p.vy + 660) / 1360));
      frame = Math.min(strip.frames - 1, Math.floor(t * strip.frames));
    } else if (isMoving) {
      strip = a.walk;
      frame = Math.floor(p.walkPhase) % strip.frames;
    } else {
      strip = a.idle;
      frame = Math.floor(time * 4.5) % strip.frames;
    }

    const drawH = JOY_H * (strip.heightScale ?? 1);
    const drawW = frameAspectW(strip, drawH);

    // Landing squash-and-stretch
    let scaleY = atkScaleY;
    let scaleX = atkScaleX;
    if (p.landSquash > 0 && !isAttacking) {
      const q = p.landSquash / 0.18;
      scaleY = 1 - 0.22 * q;
      scaleX = 1 + 0.18 * q;
    }

    // Grounded magic circle aura during Cash Flex Nova wind-up
    if (isAttacking && p.attackKind === 'nova') {
      const dur = Math.max(0.08, p.attackDuration || 0.56);
      const prog = Math.min(1, Math.max(0, 1 - p.attackTimer / dur));
      const auraAlpha = prog < 0.7 ? Math.sin((prog / 0.7) * Math.PI) : 0;
      if (auraAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = auraAlpha * 0.85;
        const r = 44 + prog * 42;
        const grad = ctx.createRadialGradient(p.x, p.y - 6, 4, p.x, p.y - 6, r);
        grad.addColorStop(0, 'rgba(255, 240, 252, 0.85)');
        grad.addColorStop(0.55, 'rgba(255, 110, 190, 0.5)');
        grad.addColorStop(1, 'rgba(255, 110, 190, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - 4, r, r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff94d2';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - 4, r * 0.85, r * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Pink motion afterimage behind Joy during peak attack frame
    if (ghostAlpha > 0.02) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = ghostAlpha;
      ctx.filter = 'brightness(1.35) hue-rotate(-8deg) saturate(1.8)';
      ctx.translate(p.x + (lungeX + ghostOffsetX) * p.facing, p.y + hoverY);
      ctx.scale(p.facing * scaleX, scaleY);
      drawFrame(ctx, strip, frame, -drawW / 2, -drawH, drawW, drawH);
      ctx.filter = 'none';
      ctx.restore();
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (p.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    ctx.translate(p.x + lungeX * p.facing, p.y + hoverY);
    ctx.scale(p.facing * scaleX, scaleY);
    drawFrame(ctx, strip, frame, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();

    // Orbiting mini wands + pixel-art LEVEL UP! winged crest
    if (p.levelUpTimer > 0) {
      if (assets?.vfx?.wandMini) {
        const wm = assets.vfx.wandMini;
        const wH = 44;
        const wW = (wH * wm.sw) / wm.sh;
        const alpha = Math.min(1, p.levelUpTimer * 1.2);
        for (let i = 0; i < 2; i++) {
          const ang = time * 5.2 + i * Math.PI;
          const ox = p.x + Math.cos(ang) * 58;
          const oy = p.y - 76 + Math.sin(ang * 1.5) * 14;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = alpha * 0.9;
          ctx.translate(ox, oy);
          ctx.rotate(Math.sin(ang) * 0.32);
          drawSprite(ctx, wm, -wW / 2, -wH / 2, wW, wH);
          ctx.restore();
        }
      }

      if (assets?.levelUp) {
        const lu = assets.levelUp;
        const prog = Math.min(1, Math.max(0, 1 - p.levelUpTimer / 1.6));
        const popScale =
          prog < 0.16
            ? 0.55 + (prog / 0.16) * 0.55
            : prog < 0.28
              ? 1.1 - ((prog - 0.16) / 0.12) * 0.1
              : 1.0;
        const fade = p.levelUpTimer < 0.35 ? p.levelUpTimer / 0.35 : 1;
        const riseY = p.y - 178 - prog * 26;
        const drawW = 216;
        const drawH = (drawW * lu.sh) / lu.sw;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = Math.max(0, Math.min(1, fade));
        ctx.translate(p.x, riseY);
        ctx.scale(popScale, popScale);
        drawSprite(ctx, lu, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }
    }
  } else {
    drawJoyVectorFallback(ctx, p, time, isMoving, isAttacking);
  }

  drawJoyNameTag(ctx, p, time);
}

// ---------------------------------------------------------------------------
// Pixel-art Attack VFX & Wand-Beam Projectile Rendering
// ---------------------------------------------------------------------------

export function drawAttackVfx(ctx: CanvasRenderingContext2D, vfx: AttackVfx) {
  if (vfx.delay && vfx.delay > 0) return;
  const va = assets?.vfx;
  const prog = Math.min(1, Math.max(0, 1 - vfx.life / vfx.maxLife));

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (vfx.kind === 'slash_wave') {
    if (va?.slashArc) {
      const s = va.slashArc;
      // Snappy ease-out pop + forward sweep in Joy's facing direction
      const easeOut = 1 - Math.pow(1 - prog, 3);
      const fade = prog < 0.25 ? prog / 0.25 : Math.max(0, 1 - (prog - 0.25) / 0.75);
      const baseH = 148 * vfx.scale;
      const scalePop = 0.68 + easeOut * 0.56;
      const dh = baseH * scalePop;
      const dw = (dh * s.sw) / s.sh;
      const travelX = vfx.facing * (28 + easeOut * 66);
      const rot = -0.42 + easeOut * 0.68 + vfx.rotation;

      ctx.translate(vfx.x + travelX, vfx.y);
      // Native slash-arc curves convex-left; flipping by -facing points the leading edge forward!
      ctx.scale(-vfx.facing, 1);
      ctx.rotate(-rot);

      // Soft radiant pink underglow
      ctx.save();
      ctx.globalAlpha = fade * 0.45;
      const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, dh * 0.62);
      glow.addColorStop(0, vfx.crit ? 'rgba(255, 232, 130, 0.9)' : 'rgba(255, 130, 210, 0.85)');
      glow.addColorStop(1, 'rgba(255, 110, 185, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, dh * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Primary crisp pixel crescent
      ctx.globalAlpha = fade;
      if (vfx.crit) {
        ctx.filter = 'brightness(1.22) saturate(1.25)';
      }
      drawSprite(ctx, s, -dw / 2, -dh / 2, dw, dh);

      // Additive highlight pass for magical luminance
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade * 0.55;
      drawSprite(ctx, s, -dw / 2, -dh / 2, dw, dh);
      ctx.filter = 'none';
    } else {
      ctx.globalAlpha = Math.max(0, 1 - prog);
      ctx.strokeStyle = '#ff7ec4';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(vfx.x + vfx.facing * 18, vfx.y, 58, -1.1, 0.9, vfx.facing < 0);
      ctx.stroke();
    }
  } else if (vfx.kind === 'starburst') {
    if (va?.starburst) {
      const s = va.starburst;
      const easeOut = 1 - Math.pow(1 - prog, 3);
      const fade = prog < 0.16 ? prog / 0.16 : Math.max(0, 1 - (prog - 0.16) / 0.84);
      const scalePop = 0.35 + easeOut * 1.05;
      const dh = 112 * vfx.scale * scalePop;
      const dw = (dh * s.sw) / s.sh;

      ctx.translate(vfx.x, vfx.y);
      ctx.rotate(vfx.rotation + easeOut * 0.32);

      // Luminous core flash
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade * 0.6;
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, dh * 0.55);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, vfx.crit ? 'rgba(255, 224, 110, 0.85)' : 'rgba(255, 120, 200, 0.8)');
      g.addColorStop(1, 'rgba(255, 110, 190, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, dh * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.globalAlpha = fade;
      drawSprite(ctx, s, -dw / 2, -dh / 2, dw, dh);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade * 0.5;
      drawSprite(ctx, s, -dw / 2, -dh / 2, dw, dh);
    }
  } else if (vfx.kind === 'wand_charge') {
    // Flaring vertical crystal wand burst above Joy's raised wand during Nova / Beam charge
    if (va?.wandBurst) {
      const s = va.wandBurst;
      const fade = prog < 0.25 ? prog / 0.25 : Math.max(0, 1 - (prog - 0.25) / 0.75);
      const pulse = 0.85 + Math.sin(prog * Math.PI) * 0.35;
      const dh = 118 * vfx.scale * pulse;
      const dw = (dh * s.sw) / s.sh;
      ctx.translate(vfx.x, vfx.y);
      ctx.globalAlpha = fade * 0.95;
      drawSprite(ctx, s, -dw / 2, -dh / 2, dw, dh);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade * 0.5;
      drawSprite(ctx, s, -dw / 2, -dh / 2, dw, dh);
    }
  } else if (vfx.kind === 'nova_burst' && va) {
    // Ultimate AoE Cash Flex Nova:
    // Expanding starburst core + twin crescent shockwaves + 8-way radial glowing beam wands!
    const easeOut = 1 - Math.pow(1 - prog, 3);
    const fade = prog < 0.14 ? prog / 0.14 : Math.max(0, 1 - (prog - 0.14) / 0.86);

    ctx.translate(vfx.x, vfx.y);

    // 1. Expanding radial pink-gold shockwave ring
    const ringR = 32 + easeOut * 235;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fade * 0.5;
    const radGrad = ctx.createRadialGradient(0, 0, ringR * 0.2, 0, 0, ringR);
    radGrad.addColorStop(0, 'rgba(255, 240, 252, 0.85)');
    radGrad.addColorStop(0.55, 'rgba(255, 110, 195, 0.55)');
    radGrad.addColorStop(0.85, 'rgba(255, 214, 102, 0.3)');
    radGrad.addColorStop(1, 'rgba(255, 110, 195, 0)');
    ctx.fillStyle = radGrad;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 224, 246, ${fade * 0.85})`;
    ctx.lineWidth = 4 * (1 - prog * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, ringR * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. Giant central pixel starburst
    const sb = va.starburst;
    const sbScale = 0.45 + easeOut * 1.95;
    const sbH = 128 * sbScale;
    const sbW = (sbH * sb.sw) / sb.sh;
    ctx.save();
    ctx.rotate(easeOut * 0.55);
    ctx.globalAlpha = fade * 0.92;
    drawSprite(ctx, sb, -sbW / 2, -sbH / 2, sbW, sbH);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fade * 0.55;
    drawSprite(ctx, sb, -sbW / 2, -sbH / 2, sbW, sbH);
    ctx.restore();

    // 3. Twin mirrored crescent slash shockwaves bursting left & right
    const arc = va.slashArc;
    const arcDist = 36 + easeOut * 135;
    const arcH = 135 * (0.75 + easeOut * 0.65);
    const arcW = (arcH * arc.sw) / arc.sh;
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * arcDist, 0);
      ctx.scale(-dir, 1);
      ctx.rotate(-0.18 + easeOut * 0.35);
      ctx.globalAlpha = fade * 0.88;
      drawSprite(ctx, arc, -arcW / 2, -arcH / 2, arcW, arcH);
      ctx.restore();
    }

    // 4. 8-way radial pixel-art glowing beam wands shooting outward!
    const dist = 54 + easeOut * 172;
    const wandScale = 0.72 + Math.sin(Math.min(1, prog * 1.4) * (Math.PI / 2)) * 0.35;
    const rays: Array<{
      asset: SpriteAsset;
      dx: number;
      dy: number;
      flipX: number;
      h: number;
    }> = [
      // Up
      { asset: va.wandBurst, dx: 0, dy: -dist * 0.95, flipX: 1, h: 122 },
      // Up-Right & Up-Left
      { asset: va.wandBeamDU, dx: dist * 0.72, dy: -dist * 0.72, flipX: 1, h: 112 },
      { asset: va.wandBeamDU, dx: -dist * 0.72, dy: -dist * 0.72, flipX: -1, h: 112 },
      // Right & Left
      { asset: va.wandBeamH, dx: dist, dy: 0, flipX: 1, h: 40 },
      { asset: va.wandBeamH, dx: -dist, dy: 0, flipX: -1, h: 40 },
      // Down-Right & Down-Left
      { asset: va.wandBeamDD, dx: dist * 0.72, dy: dist * 0.56, flipX: 1, h: 112 },
      { asset: va.wandBeamDD, dx: -dist * 0.72, dy: dist * 0.56, flipX: -1, h: 112 },
      // Down
      { asset: va.wandBeamV, dx: 0, dy: dist * 0.62, flipX: 1, h: 126 },
    ];

    for (const r of rays) {
      const rh = r.h * wandScale;
      const rw = (rh * r.asset.sw) / r.asset.sh;
      ctx.save();
      ctx.translate(r.dx, r.dy);
      ctx.scale(r.flipX, 1);
      ctx.globalAlpha = fade;
      drawSprite(ctx, r.asset, -rw / 2, -rh / 2, rw, rh);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade * 0.45;
      drawSprite(ctx, r.asset, -rw / 2, -rh / 2, rw, rh);
      ctx.restore();
    }
  }

  ctx.restore();
}

export function drawBeamProjectile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  radius: number,
  fromPlayer: boolean,
  color: string,
  time: number
) {
  const beamSprite = fromPlayer ? assets?.vfx?.wandBeamH : null;

  if (beamSprite) {
    const dir = vx >= 0 ? 1 : -1;
    const drawH = 44;
    const drawW = (drawH * beamSprite.sw) / beamSprite.sh;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Luminous streaking beam wake behind the wand-lance
    const trailLen = 96;
    const trailGrad = ctx.createLinearGradient(x, y, x - dir * trailLen, y);
    trailGrad.addColorStop(0, 'rgba(255, 224, 246, 0.85)');
    trailGrad.addColorStop(0.35, 'rgba(255, 110, 196, 0.55)');
    trailGrad.addColorStop(1, 'rgba(255, 110, 196, 0)');
    ctx.fillStyle = trailGrad;
    ctx.beginPath();
    ctx.ellipse(x - dir * (trailLen * 0.45), y, trailLen * 0.55, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Two translucent afterimage echoes
    for (let i = 2; i >= 1; i--) {
      ctx.save();
      ctx.translate(x - dir * i * 24, y);
      ctx.scale(dir, 1);
      ctx.globalAlpha = 0.28 / i;
      ctx.globalCompositeOperation = 'lighter';
      drawSprite(ctx, beamSprite, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    // Crisp main glowing horizontal beam wand
    ctx.translate(x, y + Math.sin(time * 28) * 1.5);
    ctx.scale(dir, 1);
    drawSprite(ctx, beamSprite, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.42;
    drawSprite(ctx, beamSprite, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
    return;
  }

  // Fallback / Boss dark orb projectile
  ctx.save();
  const grad = ctx.createRadialGradient(x, y, 2, x, y, radius * 1.6);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Damage Skin Numbers (size + color scale with damage!)
// ---------------------------------------------------------------------------

interface DamageTierStyle {
  stops: [number, string][];
  stroke: string;
  innerRim: string;
  glow: string;
  badgeBg: string;
  badgeText: string;
  tier: number;
}

function getDamageTierStyle(amount: number, crit: boolean): DamageTierStyle {
  if (amount >= 440) {
    // Tier 5: Ultra / Nova Overkill — Prismatic Gold-Magenta-Cyan
    return {
      stops: [
        [0, '#ffffff'],
        [0.28, '#ffe766'],
        [0.65, '#ff52b8'],
        [1, '#5ce6ff'],
      ],
      stroke: '#250738',
      innerRim: '#fff9db',
      glow: 'rgba(255, 110, 210, 0.72)',
      badgeBg: '#ff3b9a',
      badgeText: '#fff6a8',
      tier: 5,
    };
  }
  if (amount >= 355) {
    // Tier 4: Mega Hit / Heavy Crit — Radiant Starlight Pink
    return {
      stops: [
        [0, '#ffffff'],
        [0.32, '#ffb8ec'],
        [0.72, '#ff47a3'],
        [1, '#c4126b'],
      ],
      stroke: '#380624',
      innerRim: '#ffe6f7',
      glow: 'rgba(255, 92, 180, 0.62)',
      badgeBg: '#ff4785',
      badgeText: '#fff5b8',
      tier: 4,
    };
  }
  if (amount >= 265 || crit) {
    // Tier 3: Crit / Big Hit — Blazing Crimson-Gold
    return {
      stops: [
        [0, '#fffce0'],
        [0.35, '#ffd447'],
        [0.75, '#ff5938'],
        [1, '#c9183c'],
      ],
      stroke: '#3d0914',
      innerRim: '#fff4c2',
      glow: 'rgba(255, 184, 56, 0.55)',
      badgeBg: '#e82942',
      badgeText: '#ffea75',
      tier: 3,
    };
  }
  if (amount >= 185) {
    // Tier 2: Strong Hit — Sunset Tangerine-Coral
    return {
      stops: [
        [0, '#fff2b2'],
        [0.45, '#ff9a3c'],
        [1, '#de4624'],
      ],
      stroke: '#3b1109',
      innerRim: '#ffe4a8',
      glow: 'rgba(255, 132, 54, 0.35)',
      badgeBg: '#e85d22',
      badgeText: '#fff5c4',
      tier: 2,
    };
  }
  // Tier 1: Standard Hit — Classic Warm Amber
  return {
    stops: [
      [0, '#fff7c2'],
      [0.5, '#ffbe3d'],
      [1, '#d96b14'],
    ],
    stroke: '#361605',
    innerRim: '#fff0b8',
    glow: 'rgba(255, 186, 66, 0.22)',
    badgeBg: '#d96b14',
    badgeText: '#fff7cc',
    tier: 1,
  };
}

function drawCritStarburstEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  fill: string,
  stroke: string
) {
  const points = 8;
  const innerR = outerR * 0.46;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / points - Math.PI / 2;
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke;
  ctx.stroke();

  // Crisp bright center core
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, innerR * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

export function drawFloatingNumber(ctx: CanvasRenderingContext2D, ft: DamageNumberVisual) {
  const prog = Math.min(1, Math.max(0, 1 - ft.life / ft.maxLife));

  if (ft.kind !== 'damage' || ft.amount === undefined) {
    // Non-damage labels (+HP, +MP, +Jesos, -playerDmg, LEVEL UP!)
    const alpha = prog < 0.7 ? 1 : Math.max(0, 1 - (prog - 0.7) / 0.3);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${ft.size}px "Pixelify Sans", "Azeret Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#24122e';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
    return;
  }

  const amount = ft.amount;
  const crit = !!ft.crit;
  const style = getDamageTierStyle(amount, crit);

  // Smooth damage-proportional font size (scales from ~22px on light hits up to ~48px on mega crits!)
  const scaledFont = Math.round(
    Math.max(22, Math.min(48, 21 + Math.max(0, amount - 130) * 0.062 + (crit ? 5 : 0)))
  );

  // Elastic pop-in -> crisp hold -> smooth fade-out
  let popScale = 1;
  if (prog < 0.14) {
    const t = prog / 0.14;
    popScale = 0.45 + Math.sin(t * Math.PI * 0.5) * 0.85; // overshoots to 1.30x
  } else if (prog < 0.28) {
    const t = (prog - 0.14) / 0.14;
    popScale = 1.3 - t * 0.3; // settles to 1.0x
  }
  const alpha = prog < 0.62 ? 1 : Math.max(0, 1 - (prog - 0.62) / 0.38);

  const digits = amount.toLocaleString();

  ctx.save();
  ctx.translate(ft.x, ft.y);
  ctx.scale(popScale, popScale);
  ctx.globalAlpha = alpha;

  // Soft starburst flare behind Tier 4-5 / Crit numbers
  if (crit || style.tier >= 4) {
    const sb = assets?.vfx?.starburst;
    if (sb && prog < 0.55) {
      const sbFade = 1 - prog / 0.55;
      const sbSize = scaledFont * (style.tier >= 5 ? 2.4 : 1.75);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * sbFade * 0.45;
      ctx.rotate(prog * 0.6);
      drawSprite(ctx, sb, -sbSize / 2, -sbSize / 2, sbSize, sbSize);
      ctx.restore();
    }
  }

  ctx.font = `800 ${scaledFont}px "Pixelify Sans", "Azeret Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  // Measure individual characters so we can apply classic alternating digit bounce!
  const chars = digits.split('');
  const advance = chars.map((ch) => Math.max(ctx.measureText(ch).width * 0.92, scaledFont * 0.42));
  const totalW = advance.reduce((a, b) => a + b, 0);

  // Build vertical gradient across the digits
  const grad = ctx.createLinearGradient(0, -scaledFont * 0.52, 0, scaledFont * 0.48);
  for (const [stop, col] of style.stops) {
    grad.addColorStop(stop, col);
  }

  // Outer ambient bloom on Tier 3+
  if (style.tier >= 3) {
    ctx.shadowColor = style.glow;
    ctx.shadowBlur = style.tier >= 5 ? 16 : style.tier === 4 ? 11 : 7;
  }

  // Draw digits with crisp dark drop-shadow + thick outline + gradient fill + top rim glint
  let cursorX = -totalW / 2;
  const strokeW = Math.max(4.5, scaledFont * 0.17);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const cw = advance[i];
    const cx = cursorX + cw / 2;
    const bounceY = ch === ',' ? scaledFont * 0.08 : (i % 2 === 0 ? -1.8 : 1.8) * (scaledFont / 32);

    // 1. Hard bottom pixel drop shadow
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.fillStyle = style.stroke;
    ctx.lineWidth = strokeW;
    ctx.strokeStyle = style.stroke;
    ctx.strokeText(ch, cx, bounceY + 2.5);
    ctx.restore();

    // 2. Thick outline + vibrant vertical gradient fill
    ctx.lineWidth = strokeW;
    ctx.strokeStyle = style.stroke;
    ctx.strokeText(ch, cx, bounceY);
    ctx.fillStyle = grad;
    ctx.fillText(ch, cx, bounceY);

    // 3. Subtle upper highlight for glossy arcade pop
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = alpha * 0.32;
    ctx.fillStyle = style.innerRim;
    ctx.fillText(ch, cx, bounceY - 1.2);
    ctx.restore();

    cursorX += cw;
  }

  ctx.shadowBlur = 0;

  // Redesigned CRIT emblem + tilted badge perched at top-left of the digits!
  if (crit) {
    const badgeScale = Math.max(0.85, Math.min(1.4, scaledFont / 30));
    const starX = -totalW / 2 - 4 * badgeScale;
    const starY = -scaledFont * 0.44;
    drawCritStarburstEmblem(
      ctx,
      starX,
      starY,
      10 * badgeScale,
      style.badgeText,
      style.stroke
    );

    ctx.save();
    ctx.translate(-totalW * 0.18, -scaledFont * 0.66);
    ctx.rotate(-0.08);
    const critFont = Math.round(12 * badgeScale);
    ctx.font = `800 ${critFont}px "Pixelify Sans", "Azeret Mono", monospace`;
    const label = style.tier >= 5 ? 'MAX CRIT!' : 'CRIT!';
    const tw = ctx.measureText(label).width;
    const pw = tw + 12 * badgeScale;
    const ph = critFont + 5 * badgeScale;

    roundRect(ctx, -pw / 2, -ph / 2, pw, ph, 4);
    ctx.fillStyle = style.badgeBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = style.stroke;
    ctx.stroke();

    ctx.fillStyle = style.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0.5);
    ctx.restore();
  }

  ctx.restore();
}

function drawPixelSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number
) {
  if (alpha <= 0.04 || size <= 0.5) return;
  const s = Math.max(1, Math.round(size));
  const px = Math.round(x);
  const py = Math.round(y);
  ctx.save();
  ctx.globalAlpha = alpha;
  // Colored outer 4-point cross arms
  ctx.fillStyle = color;
  ctx.fillRect(px - s, py - 0.5, s * 2 + 1, 1.5);
  ctx.fillRect(px - 0.5, py - s, 1.5, s * 2 + 1);
  // Crisp white gleaming core
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px - 1, py - 1, 2.5, 2.5);
  ctx.restore();
}

function drawJoyNameTag(ctx: CanvasRenderingContext2D, p: PlayerVisual, time: number) {
  ctx.save();
  const tagAsset = assets?.nameTag;

  if (tagAsset) {
    // Glossy blue-slime jeweled rectangular Label Ring sprite with pixel sparkles
    const drawW = 122;
    const drawH = (drawW * tagAsset.sh) / tagAsset.sw;
    const dx = Math.round(p.x - drawW / 2);
    const dy = Math.round(p.y + 1);

    ctx.imageSmoothingEnabled = false;
    drawSprite(ctx, tagAsset, dx, dy, drawW, drawH);

    // Center "JoyChen" crisply inside the glossy sapphire-azure window
    const textX = dx + drawW * 0.498;
    const textY = dy + drawH * 0.437;

    ctx.font = '700 13px "Pixelify Sans", "Azeret Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Crisp dark-navy pixel outline + pure luminous white text for maximum legibility
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#061844';
    ctx.strokeText('JoyChen', textX, textY + 1);

    ctx.fillStyle = '#ffffff';
    ctx.fillText('JoyChen', textX, textY + 0.5);

    // Subtle animated twinkling 4-point sparkles shimmering around the corners & rims
    const twinkles: Array<[number, number, number, string, number]> = [
      [0.14, 0.08, 3.6, '#ffe066', 0.0],
      [0.86, 0.10, 3.8, '#5ee8ff', 1.4],
      [0.04, 0.44, 3.2, '#5ee8ff', 2.6],
      [0.96, 0.50, 3.2, '#ffe066', 3.9],
      [0.24, 0.84, 3.4, '#ffe066', 5.1],
      [0.80, 0.82, 3.4, '#5ee8ff', 0.8],
    ];
    for (const [nx, ny, maxS, col, phase] of twinkles) {
      const wave = 0.5 + 0.5 * Math.sin(time * 4.4 + phase);
      const pulse = Math.pow(wave, 2.2);
      if (pulse > 0.12) {
        drawPixelSparkle(ctx, dx + drawW * nx, dy + drawH * ny, 1.4 + pulse * maxS, col, 0.35 + pulse * 0.65);
      }
    }

    ctx.restore();
    return;
  }

  // Crisp rectangular blue-slime vector fallback if sprite hasn't loaded
  const tagW = 92;
  const tagH = 21;
  const tagY = 8;
  const tagGrad = ctx.createLinearGradient(0, p.y + tagY, 0, p.y + tagY + tagH);
  tagGrad.addColorStop(0, '#c8f6ff');
  tagGrad.addColorStop(1, '#7ce6ff');
  ctx.fillStyle = tagGrad;
  ctx.fillRect(p.x - tagW / 2, p.y + tagY, tagW, tagH);
  ctx.strokeStyle = '#0b1d4d';
  ctx.lineWidth = 2;
  ctx.strokeRect(p.x - tagW / 2, p.y + tagY, tagW, tagH);

  ctx.fillStyle = '#092363';
  ctx.font = '700 11px "Pixelify Sans", "Azeret Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('JoyChen', p.x, p.y + tagY + 14.5);
  ctx.restore();
}

function drawJoyVectorFallback(
  ctx: CanvasRenderingContext2D,
  p: PlayerVisual,
  time: number,
  isMoving: boolean,
  isAttacking: boolean
) {
  ctx.save();
  ctx.translate(p.x, p.y);

  if (p.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  ctx.save();
  const auraGlow = ctx.createRadialGradient(0, -2, 6, 0, -2, 36);
  auraGlow.addColorStop(0, 'rgba(255, 134, 202, 0.52)');
  auraGlow.addColorStop(0.6, 'rgba(255, 214, 102, 0.24)');
  auraGlow.addColorStop(1, 'rgba(255, 214, 102, 0)');
  ctx.fillStyle = auraGlow;
  ctx.beginPath();
  ctx.ellipse(0, -2, 36, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.scale(p.facing, 1);

  const wingFlap = Math.sin(time * 6.5) * 0.14;
  ctx.save();
  ctx.translate(-8, -32);
  ctx.rotate(-0.2 + wingFlap);
  const wingGrad = ctx.createLinearGradient(-34, -22, 0, 12);
  wingGrad.addColorStop(0, '#fff7fb');
  wingGrad.addColorStop(0.55, '#ffc2e2');
  wingGrad.addColorStop(1, '#ffe28a');
  ctx.fillStyle = wingGrad;
  ctx.strokeStyle = '#d96ba2';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-18, -26, -38, -14, -26, 2);
  ctx.bezierCurveTo(-34, 8, -20, 18, -4, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const legSwing = isMoving ? Math.sin(p.walkPhase * 2) * 5 : 0;
  ctx.fillStyle = '#251a30';
  roundRect(ctx, -10 - legSwing * 0.4, -14, 8, 12, 3);
  ctx.fill();
  roundRect(ctx, 2 + legSwing * 0.4, -14, 8, 12, 3);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, -11 - legSwing * 0.4, -6, 10, 6, 2);
  ctx.fill();
  roundRect(ctx, 2 + legSwing * 0.4, -6, 10, 6, 2);
  ctx.fill();
  ctx.fillStyle = '#ff6eb4';
  ctx.fillRect(-11 - legSwing * 0.4, -2, 10, 2);
  ctx.fillRect(2 + legSwing * 0.4, -2, 10, 2);

  ctx.fillStyle = '#23192d';
  roundRect(ctx, -13, -34, 26, 22, 7);
  ctx.fill();
  ctx.strokeStyle = '#ff85c0';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = '#ffd452';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -31, 6.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = '#fff1a8';
  ctx.beginPath();
  ctx.arc(0, -24, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f25ca2';
  ctx.beginPath();
  ctx.ellipse(-3, -44, 22, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9e2663';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffe4d1';
  ctx.beginPath();
  ctx.arc(1, -48, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5c3342';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 110, 160, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-6, -42, 3.5, 2, 0, 0, Math.PI * 2);
  ctx.ellipse(10, -42, 3.5, 2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#5c3342';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(3, -41, 3.2, 0.1 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();

  const hairGrad = ctx.createLinearGradient(0, -70, 0, -40);
  hairGrad.addColorStop(0, '#ff9bd0');
  hairGrad.addColorStop(0.55, '#ff64b0');
  hairGrad.addColorStop(1, '#e63d91');
  ctx.fillStyle = hairGrad;
  ctx.beginPath();
  ctx.arc(0, -52, 20, Math.PI * 0.96, Math.PI * 2.08);
  ctx.lineTo(19, -43);
  ctx.lineTo(12, -50);
  ctx.lineTo(6, -44);
  ctx.lineTo(0, -51);
  ctx.lineTo(-7, -44);
  ctx.lineTo(-14, -50);
  ctx.lineTo(-20, -40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#9e2663';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 240, 250, 0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -55, 13, Math.PI * 1.18, Math.PI * 1.72);
  ctx.stroke();

  ctx.save();
  ctx.translate(-2, -71);
  ctx.rotate(-0.08);
  ctx.fillStyle = '#ffd552';
  ctx.strokeStyle = '#996012';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-9, 4);
  ctx.lineTo(-11, -5);
  ctx.lineTo(-4, 0);
  ctx.lineTo(0, -8);
  ctx.lineTo(4, 0);
  ctx.lineTo(11, -5);
  ctx.lineTo(9, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff4da6';
  ctx.beginPath();
  ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#14101f';
  ctx.strokeStyle = '#ffd452';
  ctx.lineWidth = 1.8;
  roundRect(ctx, -9, -51, 11, 8, 3);
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, 5, -51, 11, 8, 3);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(2, -48);
  ctx.lineTo(5, -48);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, -45);
  ctx.lineTo(-2, -49);
  ctx.moveTo(8, -45);
  ctx.lineTo(12, -49);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  const swingAngle = isAttacking
    ? -1.4 + (1 - p.attackTimer / 0.24) * 2.8
    : 0.35 + Math.sin(time * 3) * 0.08;
  ctx.translate(12, -26);
  ctx.rotate(swingAngle);
  ctx.fillStyle = '#ffd15c';
  ctx.fillRect(-3, -4, 6, 10);
  const bladeGrad = ctx.createLinearGradient(0, -34, 0, -2);
  bladeGrad.addColorStop(0, '#ffffff');
  bladeGrad.addColorStop(0.45, '#ff94ca');
  bladeGrad.addColorStop(1, '#5ce1ff');
  ctx.fillStyle = bladeGrad;
  ctx.beginPath();
  ctx.moveTo(-4, -4);
  ctx.lineTo(0, -36);
  ctx.lineTo(4, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7a2559';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  if (isAttacking && p.attackKind === 'slash') {
    const prog = 1 - p.attackTimer / 0.24;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - prog);
    ctx.strokeStyle = '#ff7ec4';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(14, -28, 42, -1.1, 0.9);
    ctx.stroke();
    ctx.strokeStyle = '#fff5b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(14, -28, 46, -0.95, 0.75);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Boss
// ---------------------------------------------------------------------------

interface BossVisualTheme {
  drawH: number;
  auraRgb: string;
  slamOuterRgb: string;
  slamInnerRgb: string;
  orbCoreRgba: string;
  orbEdgeRgba: string;
  chargeFilter: string;
  breathSpeed: number;
  squashMult: number;
  starPrimary: string;
  starSecondary: string;
}

const BOSS_THEMES: Record<BossKind, BossVisualTheme> = {
  mushmom: {
    drawH: BOSS_H,
    auraRgb: '255, 72, 118',
    slamOuterRgb: '255, 118, 152',
    slamInnerRgb: '255, 224, 120',
    orbCoreRgba: 'rgba(216, 108, 255, 0.92)',
    orbEdgeRgba: 'rgba(168, 85, 247, 0)',
    chargeFilter: 'brightness(1.3) saturate(1.8) hue-rotate(-14deg)',
    breathSpeed: 4.6,
    squashMult: 1.0,
    starPrimary: '#ffe766',
    starSecondary: '#ff8ec8',
  },
  slime: {
    drawH: 186,
    auraRgb: '64, 232, 118',
    slamOuterRgb: '88, 244, 134',
    slamInnerRgb: '226, 255, 148',
    orbCoreRgba: 'rgba(128, 255, 142, 0.94)',
    orbEdgeRgba: 'rgba(34, 197, 94, 0)',
    chargeFilter: 'brightness(1.32) saturate(1.65) hue-rotate(8deg)',
    breathSpeed: 5.5,
    squashMult: 1.32,
    starPrimary: '#ffe766',
    starSecondary: '#7cff96',
  },
  tree: {
    drawH: 202,
    auraRgb: '124, 214, 92',
    slamOuterRgb: '255, 186, 78',
    slamInnerRgb: '134, 239, 122',
    orbCoreRgba: 'rgba(255, 198, 72, 0.94)',
    orbEdgeRgba: 'rgba(74, 222, 128, 0)',
    chargeFilter: 'brightness(1.26) saturate(1.6) hue-rotate(-8deg)',
    breathSpeed: 3.5,
    squashMult: 0.86,
    starPrimary: '#ffd866',
    starSecondary: '#90f27e',
  },
  pig: {
    drawH: 188,
    auraRgb: '255, 108, 48',
    slamOuterRgb: '255, 124, 52',
    slamInnerRgb: '255, 224, 102',
    orbCoreRgba: 'rgba(255, 124, 48, 0.95)',
    orbEdgeRgba: 'rgba(220, 38, 38, 0)',
    chargeFilter: 'brightness(1.35) saturate(1.9) hue-rotate(-10deg)',
    breathSpeed: 5.0,
    squashMult: 1.08,
    starPrimary: '#ffe766',
    starSecondary: '#ff7b47',
  },
};

export function drawBossMonster(
  ctx: CanvasRenderingContext2D,
  boss: BossEntity,
  time: number,
  groundY = 585
) {
  const isDead = boss.state === 'dead';
  const deathTime = boss.deathTime ?? 0;
  const deathDur = 1.05;
  if (isDead && deathTime >= deathDur) return;

  const theme = BOSS_THEMES[boss.kind] ?? BOSS_THEMES.mushmom;
  const pair = assets?.bosses?.[boss.kind];
  const baseSprite = pair?.base ?? assets?.boss;
  const hurtSprite = pair?.hurt ?? assets?.bossHurt ?? baseSprite;

  // Ground-slam shockwave ring (drawn flat on the dungeon floor)
  const slamTimer = boss.slamRingTimer ?? 0;
  if (slamTimer > 0) {
    const p = 1 - Math.min(1, slamTimer / 0.42);
    const rx = 52 + p * 155;
    const ry = 10 + p * 22;
    const ringAlpha = (1 - p) * 0.82;
    ctx.save();
    ctx.strokeStyle = `rgba(${theme.slamOuterRgb}, ${ringAlpha})`;
    ctx.lineWidth = Math.max(1.5, 6 * (1 - p));
    ctx.beginPath();
    ctx.ellipse(boss.x, groundY + 2, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${theme.slamInnerRgb}, ${ringAlpha * 0.75})`;
    ctx.lineWidth = Math.max(1, 3 * (1 - p));
    ctx.beginPath();
    ctx.ellipse(boss.x, groundY + 2, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Grounded shadow stays anchored on the floor and shrinks smoothly while jumping
  const alt = Math.max(0, groundY - boss.y);
  const shadowScale = Math.max(0.45, 1 - alt / 260);
  const deadAlpha = isDead
    ? Math.max(0, deathTime < 0.52 ? 1 : 1 - (deathTime - 0.52) / (deathDur - 0.52))
    : 1;

  ctx.save();
  ctx.globalAlpha = deadAlpha;
  ctx.fillStyle = `rgba(0, 0, 0, ${0.38 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(boss.x, groundY + 4, 62 * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(boss.x, boss.y);

  if (baseSprite) {
    const isHurt = !isDead && (boss.hurtTimer ?? 0) > 0;
    const activeSprite = isDead || isHurt ? hurtSprite! : baseSprite;
    const drawH = theme.drawH;
    const drawW = (drawH * activeSprite.sw) / activeSprite.sh;

    const windup = !isDead ? boss.windup ?? null : null;
    const windupProg =
      windup && (boss.windupMax ?? 0) > 0
        ? Math.min(1, Math.max(0, 1 - (boss.windupTimer ?? 0) / (boss.windupMax ?? 1)))
        : 0;
    const sqM = theme.squashMult;

    // Base expressive animation transform (scale, rotation, offset)
    let scaleX = 1;
    let scaleY = 1;
    let rot = 0;
    let offsetX = 0;
    let offsetY = 0;
    let bodyAlpha = deadAlpha;

    if (isDead) {
      // Dramatic KO tumble -> squash flatten -> sparkle dissolve
      const tumble = Math.min(1, deathTime / 0.36);
      const easeOut = 1 - Math.pow(1 - tumble, 3);
      rot = -boss.facing * (0.48 * easeOut);
      if (boss.grounded && deathTime > 0.24) {
        scaleX = 1 + 0.14 * sqM;
        scaleY = 1 - 0.18 * sqM;
        offsetY = 8;
      } else {
        scaleX = 0.96;
        scaleY = 1.04;
      }
      if (deathTime > 0.45 && Math.floor(deathTime * 22) % 2 === 0) {
        bodyAlpha *= 0.62;
      }
    } else if (isHurt) {
      // Snappy hurt/flinch recoil jitter
      const hp = Math.min(1, (boss.hurtTimer ?? 0) / 0.24);
      const jitter = Math.sin(time * 55) * 4.5 * hp;
      offsetX = -boss.facing * 7 * hp + jitter;
      offsetY = -4 * hp;
      rot = -boss.facing * 0.13 * hp;
      scaleX = 0.94 + 0.06 * (1 - hp);
      scaleY = 1.07 - 0.07 * (1 - hp);
    } else if (windup === 'hop') {
      // Coiling crouch telegraph before jumping!
      const coil = Math.sin(windupProg * (Math.PI / 2));
      scaleX = 1 + 0.22 * sqM * coil;
      scaleY = 1 - 0.22 * sqM * coil;
      offsetX = Math.sin(time * 48) * 2.5 * coil;
    } else if (windup === 'charge') {
      // Aggressive lean-back wind-up before bull-charge
      const rev = Math.sin(windupProg * (Math.PI / 2));
      rot = -boss.facing * 0.15 * rev;
      scaleX = 1 + 0.1 * sqM * rev;
      scaleY = 1 - 0.08 * sqM * rev;
      offsetX = -boss.facing * 8 * rev + Math.sin(time * 52) * 2 * rev;
    } else if (windup === 'shoot') {
      // Gathering arcane energy before spitting orb
      const gather = Math.sin(windupProg * (Math.PI / 2));
      scaleX = 1 + 0.09 * sqM * gather;
      scaleY = 1 - 0.07 * sqM * gather;
      rot = -boss.facing * 0.06 * gather;
    } else if (boss.state === 'hop' && !boss.grounded) {
      // Velocity-driven airborne stretch & arc tilt
      const vNorm = Math.max(-1, Math.min(1, boss.vy / 460));
      if (vNorm < 0) {
        // Rising leap stretch
        const up = -vNorm;
        scaleX = 1 - 0.12 * sqM * up;
        scaleY = 1 + 0.15 * sqM * up;
      } else {
        // Diving slam stretch
        scaleX = 1 - 0.08 * sqM * vNorm;
        scaleY = 1 + 0.11 * sqM * vNorm;
      }
      rot = boss.facing * (0.09 + vNorm * 0.08);
    } else if (boss.state === 'charge') {
      // Forward bull-charge surge
      const stride = Math.sin(time * 24);
      rot = boss.facing * (0.14 + stride * 0.03);
      scaleX = 1.08 + stride * 0.03 * sqM;
      scaleY = 0.93 - stride * 0.03 * sqM;
      offsetY = -Math.abs(stride) * 6;
    } else if (boss.state === 'shoot') {
      // Brief firing recoil follow-through
      const recoil = Math.min(1, Math.max(0, (boss.stateTimer - 0.4) / 0.3));
      scaleX = 1 + 0.12 * sqM * recoil;
      scaleY = 1 - 0.09 * sqM * recoil;
      rot = boss.facing * 0.08 * recoil;
    } else {
      // Lively idle breathing bounce & subtle rhythmic sway
      const breath = Math.sin(time * theme.breathSpeed);
      const sway = Math.sin(time * (theme.breathSpeed * 0.5));
      scaleX = 1 + breath * 0.04 * sqM;
      scaleY = 1 - breath * 0.045 * sqM;
      rot = sway * 0.03;
    }

    // Heavy landing squash-and-settle override when slamming back down
    const landSq = boss.landSquash ?? 0;
    if (!isDead && landSq > 0) {
      const q = Math.sin(Math.min(1, landSq / 0.28) * (Math.PI / 2));
      scaleX *= 1 + 0.24 * sqM * q;
      scaleY *= 1 - 0.21 * sqM * q;
    }

    // Charge speed-afterimages trailing behind boss
    if (!isDead && boss.state === 'charge') {
      for (let i = 2; i >= 1; i--) {
        ctx.save();
        ctx.globalAlpha = 0.22 / i;
        ctx.filter = theme.chargeFilter;
        ctx.translate(offsetX - boss.facing * i * 24, offsetY);
        ctx.rotate(rot);
        ctx.scale((boss.facing < 0 ? -1 : 1) * scaleX, scaleY);
        drawSprite(ctx, baseSprite, -drawW / 2, -drawH, drawW, drawH);
        ctx.filter = 'none';
        ctx.restore();
      }
    }

    // Telegraph / Charge pulsing themed aura behind boss
    if (!isDead && (boss.state === 'charge' || windup === 'charge')) {
      const auraPulse = 0.28 + Math.sin(time * 22) * 0.08;
      const auraGrad = ctx.createRadialGradient(0, -drawH * 0.52, 14, 0, -drawH * 0.52, drawW * 0.68);
      auraGrad.addColorStop(0, `rgba(${theme.auraRgb}, ${auraPulse})`);
      auraGrad.addColorStop(1, `rgba(${theme.auraRgb}, 0)`);
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, -drawH * 0.52, drawW * 0.68, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main boss sprite
    ctx.save();
    ctx.globalAlpha = bodyAlpha;
    if (boss.hitFlash > 0 && !isDead) {
      ctx.filter = 'brightness(2.05) saturate(0.6)';
    } else if (windup === 'charge') {
      ctx.filter = `brightness(${1 + windupProg * 0.25}) saturate(${1 + windupProg * 0.35})`;
    }
    ctx.translate(offsetX, offsetY);
    ctx.rotate(rot);
    ctx.scale((boss.facing < 0 ? -1 : 1) * scaleX, scaleY);
    drawSprite(ctx, activeSprite, -drawW / 2, -drawH, drawW, drawH);
    ctx.filter = 'none';
    ctx.restore();

    // Telegraph cues in front/above boss so attacks are super readable!
    if (windup === 'charge') {
      // Crisp danger "!" telegraph above brow
      const pop = 0.7 + Math.sin(windupProg * Math.PI) * 0.45;
      ctx.save();
      ctx.translate(0, -drawH - 18);
      ctx.scale(pop, pop);
      ctx.font = '800 28px "Pixelify Sans", "Azeret Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#2d0618';
      ctx.strokeText('!', 0, 0);
      ctx.fillStyle = '#ffe066';
      ctx.fillText('!', 0, 0);
      ctx.restore();
    } else if (windup === 'shoot') {
      // Swirling themed gathering orb in front of mouth
      const ox = boss.facing * 44;
      const oy = -58;
      const orbR = 6 + windupProg * 14;
      ctx.save();
      const grad = ctx.createRadialGradient(ox, oy, 2, ox, oy, orbR * 1.9);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, theme.orbCoreRgba);
      grad.addColorStop(1, theme.orbEdgeRgba);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, orbR * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (isDead && bodyAlpha > 0.1) {
      // Orbiting comical golden KO dizzy stars above boss as it collapses!
      ctx.save();
      ctx.globalAlpha = bodyAlpha;
      for (let i = 0; i < 3; i++) {
        const ang = time * 6.5 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(ang) * 38;
        const sy = -drawH * 0.78 + Math.sin(ang) * 11;
        ctx.fillStyle = i % 2 === 0 ? theme.starPrimary : theme.starSecondary;
        ctx.strokeStyle = '#331428';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  // Vector fallback
  const breath = Math.sin(time * 4.5) * 0.04;
  const isCharging = boss.state === 'charge';
  ctx.scale(boss.facing * (1 + breath), 1 - breath);

  const capColor = boss.tier % 3 === 1 ? '#d9386b' : boss.tier % 3 === 2 ? '#7b4dff' : '#ff6eb4';
  const capDark = boss.tier % 3 === 1 ? '#7d163b' : boss.tier % 3 === 2 ? '#3f1e99' : '#b8286f';

  if (isCharging) {
    ctx.fillStyle = 'rgba(255, 64, 110, 0.25)';
    ctx.beginPath();
    ctx.arc(0, -48, 70, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = boss.hitFlash > 0 ? '#ffffff' : '#f7e5cf';
  ctx.strokeStyle = '#331c2e';
  ctx.lineWidth = 3;
  roundRect(ctx, -38, -54, 76, 54, 22);
  ctx.fill();
  ctx.stroke();

  const capGrad = ctx.createLinearGradient(0, -118, 0, -46);
  capGrad.addColorStop(0, boss.hitFlash > 0 ? '#ffffff' : capColor);
  capGrad.addColorStop(1, boss.hitFlash > 0 ? '#ffe6f0' : capDark);
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.moveTo(-64, -46);
  ctx.bezierCurveTo(-68, -112, -26, -124, 0, -124);
  ctx.bezierCurveTo(26, -124, 68, -112, 64, -46);
  ctx.quadraticCurveTo(0, -34, -64, -46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (boss.hitFlash <= 0) {
    ctx.fillStyle = '#ffe48f';
    ctx.beginPath();
    ctx.ellipse(-28, -86, 11, 8, -0.3, 0, Math.PI * 2);
    ctx.ellipse(24, -90, 13, 9, 0.25, 0, Math.PI * 2);
    ctx.ellipse(0, -68, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#fff0cc';
  ctx.strokeStyle = '#331c2e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-36, -104);
  ctx.quadraticCurveTo(-56, -134, -26, -140);
  ctx.quadraticCurveTo(-34, -120, -22, -112);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(36, -104);
  ctx.quadraticCurveTo(56, -134, 26, -140);
  ctx.quadraticCurveTo(34, -120, 22, -112);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#230d1d';
  ctx.beginPath();
  ctx.ellipse(-14, -32, 7, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(14, -32, 7, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isCharging ? '#ff3b5c' : '#ffdf5e';
  ctx.beginPath();
  ctx.arc(-13, -32, 3.5, 0, Math.PI * 2);
  ctx.arc(15, -32, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#230d1d';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-24, -44);
  ctx.lineTo(-6, -38);
  ctx.moveTo(24, -44);
  ctx.lineTo(6, -38);
  ctx.stroke();

  ctx.fillStyle = '#3d1022';
  ctx.beginPath();
  ctx.arc(0, -18, 12, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-8, -18);
  ctx.lineTo(-5, -12);
  ctx.lineTo(-2, -18);
  ctx.moveTo(2, -18);
  ctx.lineTo(5, -12);
  ctx.lineTo(8, -18);
  ctx.fill();

  ctx.restore();
}
