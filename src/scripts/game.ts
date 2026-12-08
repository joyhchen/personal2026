import { sound } from './audio';
import {
  drawAmbientAtmosphere,
  drawAttackVfx,
  drawBeamProjectile,
  drawBossMonster,
  drawDungeonBackground,
  drawFloatingNumber,
  drawFreeMarketBackground,
  drawJoyCharacter,
  drawMerchantStand,
  drawPortal,
  drawSlime,
  getMerchantRect,
  loadGameAssets,
  setGameAssets,
  type AttackVfx,
  type BossEntity,
  type BossKind,
  type DamageNumberVisual,
  type MerchantStand,
  type Platform,
  type PlayerVisual,
  type PortalEntity,
  type SlimeEntity,
} from './sprites';

type SceneName = 'free_market' | 'dungeon';

type PotionId = 'red' | 'blue' | 'ginger' | 'elixir';

interface PotionDef {
  id: PotionId;
  name: string;
  sprite: string;
  price: number;
  hp: number;
  mp: number;
  full?: boolean;
  effectLabel: string;
  desc: string;
}

const MAX_POTIONS = 10;
const REGEN_INTERVAL = 10;
const REGEN_AMOUNT = 20;

const POTION_LIST: PotionDef[] = [
  {
    id: 'red',
    name: 'Red Potion',
    sprite: 'assets/img/potion-red.png',
    price: 30000,
    hp: 400,
    mp: 0,
    effectLabel: '+400 HP',
    desc: 'Restores 400 HP · Hotkey [1]',
  },
  {
    id: 'blue',
    name: 'Blue Potion',
    sprite: 'assets/img/potion-blue.png',
    price: 30000,
    hp: 0,
    mp: 250,
    effectLabel: '+250 MP',
    desc: 'Restores 250 MP · Hotkey [2]',
  },
  {
    id: 'ginger',
    name: 'Ginger Ale',
    sprite: 'assets/img/potion-ginger.png',
    price: 88888,
    hp: 650,
    mp: 350,
    effectLabel: '+650 HP · +350 MP',
    desc: 'Restores 650 HP & 350 MP · Hotkey [3]',
  },
  {
    id: 'elixir',
    name: 'Power Elixir',
    sprite: 'assets/img/potion-elixir.png',
    price: 100000,
    hp: 99999,
    mp: 99999,
    full: true,
    effectLabel: 'FULL HP & MP',
    desc: 'Fully restores HP & MP · Hotkey [3]',
  },
];

const POTION_BY_ID: Record<PotionId, PotionDef> = {
  red: POTION_LIST[0],
  blue: POTION_LIST[1],
  ginger: POTION_LIST[2],
  elixir: POTION_LIST[3],
};

type FloatingText = DamageNumberVisual;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  fromPlayer: boolean;
  damage: number;
  color: string;
  life: number;
  boopedSlimes?: Set<string>;
}

interface CoinDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  life: number;
}

interface ClickRipple {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export async function initGame() {
  // Load the pixel-art sprite assets; fall back to vector art
  // if any image fails to load.
  try {
    setGameAssets(await loadGameAssets());
  } catch (err) {
    console.warn('Sprite assets unavailable, using vector fallback', err);
  }

  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // DOM HUD elements
  const joyBubble = document.getElementById('joy-bubble') as HTMLElement | null;
  const mapDot = document.getElementById('map-dot') as HTMLElement | null;
  const mapTitle = document.getElementById('map-title') as HTMLElement | null;
  const mapSub = document.getElementById('map-sub') as HTMLElement | null;
  const bossHud = document.getElementById('boss-hud') as HTMLElement | null;
  const bossPrevBtn = document.getElementById('boss-prev-btn') as HTMLButtonElement | null;
  const bossNextBtn = document.getElementById('boss-next-btn') as HTMLButtonElement | null;
  const bossNameEl = document.getElementById('boss-name') as HTMLElement | null;
  const bossHpText = document.getElementById('boss-hp-text') as HTMLElement | null;
  const bossBarFill = document.getElementById('boss-bar-fill') as HTMLElement | null;
  const comboHud = document.getElementById('combo-hud') as HTMLElement | null;
  const comboStage = document.getElementById('combo-stage') as HTMLElement | null;
  const comboNum = document.getElementById('combo-num') as HTMLElement | null;
  const comboNumStroke = document.getElementById('combo-num-stroke') as HTMLElement | null;
  const comboRank = document.getElementById('combo-rank') as HTMLElement | null;
  const comboTimerFill = document.getElementById('combo-timer-fill') as HTMLElement | null;
  const dungeonBanner = document.getElementById('dungeon-banner') as HTMLElement | null;
  const bannerTitle = document.getElementById('banner-title') as HTMLElement | null;
  const bannerBody = document.getElementById('banner-body') as HTMLElement | null;
  const bannerPrimaryBtn = document.getElementById('banner-primary-btn') as HTMLButtonElement | null;
  const bannerReturnBtn = document.getElementById('banner-return-btn') as HTMLButtonElement | null;
  const toastEl = document.getElementById('game-toast') as HTMLElement | null;
  const debugPill = document.getElementById('debug-pill') as HTMLElement | null;

  const lvEl = document.getElementById('hud-lv') as HTMLElement | null;
  const hpFill = document.getElementById('hp-fill') as HTMLElement | null;
  const hpVal = document.getElementById('hp-val') as HTMLElement | null;
  const mpFill = document.getElementById('mp-fill') as HTMLElement | null;
  const mpVal = document.getElementById('mp-val') as HTMLElement | null;
  const expFill = document.getElementById('exp-fill') as HTMLElement | null;
  const expVal = document.getElementById('exp-val') as HTMLElement | null;
  const jesosEl = document.getElementById('hud-jesos') as HTMLElement | null;
  const muteBtn = document.getElementById('mute-btn') as HTMLButtonElement | null;
  const slimeToggleBtn = document.getElementById('slime-toggle-btn') as HTMLButtonElement | null;
  const quickPortalBtn = document.getElementById('quick-portal-btn') as HTMLButtonElement | null;
  const btnSlash = document.getElementById('btn-slash') as HTMLButtonElement | null;
  const btnBeam = document.getElementById('btn-beam') as HTMLButtonElement | null;
  const btnNova = document.getElementById('btn-nova') as HTMLButtonElement | null;
  const btnHp = document.getElementById('btn-hp') as HTMLButtonElement | null;
  const btnMp = document.getElementById('btn-mp') as HTMLButtonElement | null;
  const btnElixir = document.getElementById('btn-elixir') as HTMLButtonElement | null;
  const btnBag = document.getElementById('btn-bag') as HTMLButtonElement | null;

  const slotHpImg = document.getElementById('slot-hp-img') as HTMLElement | null;
  const slotHpCount = document.getElementById('slot-hp-count') as HTMLElement | null;
  const slotMpImg = document.getElementById('slot-mp-img') as HTMLElement | null;
  const slotMpCount = document.getElementById('slot-mp-count') as HTMLElement | null;
  const slotElixirImg = document.getElementById('slot-elixir-img') as HTMLElement | null;
  const slotElixirCount = document.getElementById('slot-elixir-count') as HTMLElement | null;
  const hudBagCount = document.getElementById('hud-bag-count') as HTMLElement | null;

  // Potion Shop & Inventory DOM
  const shopBackdrop = document.getElementById('potion-shop-backdrop') as HTMLElement | null;
  const shopCloseBtn = document.getElementById('shop-close-btn') as HTMLButtonElement | null;
  const shopNpcLine = document.getElementById('shop-npc-line') as HTMLElement | null;
  const shopJesosPill = document.getElementById('shop-jesos-pill') as HTMLElement | null;
  const shopBagPill = document.getElementById('shop-bag-pill') as HTMLElement | null;
  const shopItemsList = document.getElementById('shop-items-list') as HTMLElement | null;

  const inventoryPanel = document.getElementById('inventory-panel') as HTMLElement | null;
  const invCloseBtn = document.getElementById('inv-close-btn') as HTMLButtonElement | null;
  const invCapBadge = document.getElementById('inv-cap-badge') as HTMLElement | null;
  const invGrid = document.getElementById('inv-grid') as HTMLElement | null;
  const invHint = document.getElementById('inv-hint') as HTMLElement | null;
  const invSummary = document.getElementById('inv-summary') as HTMLElement | null;

  const skillFlashTimers = new Map<HTMLElement, number>();
  function flashSkillButton(btn: HTMLElement | null) {
    if (!btn) return;
    btn.classList.add('is-pressed');
    const prev = skillFlashTimers.get(btn);
    if (prev !== undefined) window.clearTimeout(prev);
    skillFlashTimers.set(
      btn,
      window.setTimeout(() => {
        btn.classList.remove('is-pressed');
        skillFlashTimers.delete(btn);
      }, 150)
    );
  }

  function shakeSlotButton(btn: HTMLElement | null) {
    if (!btn) return;
    btn.classList.remove('shake');
    void btn.offsetWidth;
    btn.classList.add('shake');
  }

  // Logical World Coordinates
  const WORLD_W = 1280;
  const WORLD_H = 720;
  const GROUND_Y = 585;

  const fmPlatforms: Platform[] = [
    { x: 96, y: 414, w: 195, h: 16, style: 'wood' },
    { x: 868, y: 414, w: 175, h: 16, style: 'wood' },
  ];

  const dungeonPlatforms: Platform[] = [
    { x: 220, y: 462, w: 210, h: 16, style: 'stone' },
    { x: 535, y: 392, w: 210, h: 16, style: 'stone' },
    { x: 850, y: 462, w: 210, h: 16, style: 'stone' },
  ];

  const merchants: MerchantStand[] = [
    {
      id: 'merchant-1',
      x: 116,
      y: 312,
      w: 118,
      h: 102,
      awningColor: '#ff7096',
      stripeColor: '#fff4e6',
      title: 'S> Ilbi & Steely',
      subline: 'C/O 12m A/W 15m',
      lines: [
        'Merchant: "Camped Ch.1 right after server check for this spot. Prices are firm!"',
        'Merchant: "Ilbi is 15m A/W. Take it or go farm Wolf Spiders yourself."',
        'Merchant: "No, I\'m not playing drop game with you. Jesos only."',
      ],
      hairColor: '#4c7ef3',
      outfitColor: '#3b4a78',
    },
    {
      id: 'merchant-2',
      x: 896,
      y: 312,
      w: 118,
      h: 102,
      awningColor: '#56b4e9',
      stripeColor: '#fff9eb',
      title: 'S> 10 ATT WG @@',
      subline: 'GFA 60% & PAC!',
      lines: [
        'Merchant: "10 ATT Work Gloves & GFA 60%, pure Jesos only! No equip trades."',
        'Merchant: "Landed five 60%s in a row on these gloves. My luck is gone for the year."',
        'Merchant: "Browsing is fine, just please don\'t hit me with \'Jesos pls\'!"',
      ],
      hairColor: '#f5a623',
      outfitColor: '#5c3c6e',
    },
    {
      id: 'merchant-3',
      x: 255,
      y: GROUND_Y - 102,
      w: 112,
      h: 102,
      awningColor: '#9b6ef3',
      stripeColor: '#fff4fa',
      title: 'S> Power Elixirs',
      subline: 'Click to Shop!',
      lines: [
        'Merchant: "Going through the portal? Grab potions before Mushmom flattens you."',
        'Merchant: "Power Elixirs, Ginger Ales, Red & Blue Potions. Everything you need for the dungeon."',
        'Merchant: "Fair warning: that Horned Mushmom gets stronger every time it respawns."',
      ],
      hairColor: '#58c472',
      outfitColor: '#345e52',
      isShop: true,
    },
  ];
  const merchantLineIdx: Record<string, number> = {};
  const potionShopStand = merchants.find((m) => m.isShop) ?? null;

  const fmPortal: PortalEntity = {
    x: 1098,
    y: GROUND_Y - 108,
    w: 76,
    h: 108,
    label: 'DUNGEON PORTAL',
    sublabel: '[↑ / CLICK]',
    targetScene: 'dungeon',
  };

  const dungeonReturnPortal: PortalEntity = {
    x: 78,
    y: GROUND_Y - 108,
    w: 76,
    h: 108,
    label: 'FREE MARKET',
    sublabel: '[↑ / CLICK]',
    targetScene: 'free_market',
  };

  // Game State
  let scene: SceneName = 'free_market';
  let time = 0;
  let warpFlash = 0;
  let novaFlash = 0;
  let toastTimer = 0;
  let screenShake = 0;
  let regenTimer = 0;
  let shopOpen = false;
  let inventoryOpen = false;
  let shopStatusMessage: string | null = null;

  // Potion Inventory (max 10 potions total)
  const potionInventory: PotionId[] = ['red', 'red', 'blue', 'blue'];

  // Dungeon Hit Combo State (X HIT COMBO!)
  const HIT_COMBO_WINDOW = 4.0;
  let hitCombo = 0;
  let hitComboTimer = 0;
  let hitComboMax = 0;

  // Camera (maps logical WORLD_W x WORLD_H onto responsive canvas)
  let viewScale = 1;
  let camX = 0;
  let camY = 0;
  let cssW = window.innerWidth;
  let cssH = window.innerHeight;

  // Player state
  const player: PlayerVisual & {
    hp: number;
    maxHp: number;
    mp: number;
    maxMp: number;
    exp: number;
    maxExp: number;
    level: number;
    jesos: number;
    kills: number;
    attackCooldown: number;
    attackCooldownMax: number;
    comboResetTimer: number;
    moveTargetX: number | null;
    autoPortal: boolean;
    autoAttackBoss: boolean;
    deathTime: number;
    tombstoneLanded: boolean;
  } = {
    x: 610,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    onPlatform: false,
    walkPhase: 0,
    attackTimer: 0,
    attackDuration: 0.34,
    attackKind: 'slash',
    attackCombo: 0,
    invulnTimer: 0,
    dead: false,
    deathTime: 0,
    tombstoneLanded: false,
    levelUpTimer: 0,
    landSquash: 0,
    dropTimer: 0,
    hp: 1000,
    maxHp: 1000,
    mp: 500,
    maxMp: 500,
    exp: 0,
    maxExp: 100,
    level: 200,
    jesos: 0,
    kills: 0,
    attackCooldown: 0,
    attackCooldownMax: 0.25,
    comboResetTimer: 0,
    moveTargetX: null,
    autoPortal: false,
    autoAttackBoss: false,
  };

  // 4 Bouncing Slimes in Green, Blue, Orange, Pink around Joy!
  const SLIME_AUTO_OFF_SECONDS = 3;
  let slimeMovementEnabled = true;
  let slimeAutoOffTimer: number | null = SLIME_AUTO_OFF_SECONDS;
  const slimes: SlimeEntity[] = [
    {
      id: 'slime-green',
      color: 'green',
      x: 455,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      baseX: 455,
      hopTimer: 0.7,
      squash: 0,
      facing: 1,
      heartTimer: 0,
      blinkTimer: 0,
    },
    {
      id: 'slime-blue',
      color: 'blue',
      x: 525,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      baseX: 525,
      hopTimer: 1.4,
      squash: 0,
      facing: 1,
      heartTimer: 0,
      blinkTimer: 0,
    },
    {
      id: 'slime-orange',
      color: 'orange',
      x: 715,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      baseX: 715,
      hopTimer: 1.0,
      squash: 0,
      facing: -1,
      heartTimer: 0,
      blinkTimer: 0,
    },
    {
      id: 'slime-pink',
      color: 'pink',
      x: 795,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      baseX: 795,
      hopTimer: 1.8,
      squash: 0,
      facing: -1,
      heartTimer: 0,
      blinkTimer: 0,
    },
  ];

  // Dungeon Boss Roster (all share full expressive squash/windup/hurt/KO animations!)
  interface BossSpec {
    kind: BossKind;
    name: string;
    orbColor: string;
    hopVy: number;
    hopSpeed: number;
    chargeSpeed: number;
    hopChance: number;
    chargeChance: number;
    dustColors: string[];
    chargeColors: string[];
    slamColors: string[];
    deathColors: string[];
  }

  const BOSS_ROSTER: BossSpec[] = [
    {
      kind: 'mushmom',
      name: 'CRIMSON HORNED MUSHMOM',
      orbColor: '#a855f7',
      hopVy: -465,
      hopSpeed: 175,
      chargeSpeed: 275,
      hopChance: 0.45,
      chargeChance: 0.33,
      dustColors: ['#9c8cc2', '#d8cfe8', '#ffffff'],
      chargeColors: ['#ff4f7b', '#ffd15c', '#ffffff'],
      slamColors: ['#9c8cc2', '#ff6e96', '#ffd15c', '#ffffff'],
      deathColors: ['#ffd15c', '#ff6eb4', '#ffffff', '#b894ff'],
    },
    {
      kind: 'slime',
      name: 'ROYAL KING SLIME',
      orbColor: '#4ade80',
      hopVy: -520,
      hopSpeed: 195,
      chargeSpeed: 260,
      hopChance: 0.58,
      chargeChance: 0.22,
      dustColors: ['#4ade80', '#bbf7d0', '#ffffff'],
      chargeColors: ['#22c55e', '#fde047', '#ffffff'],
      slamColors: ['#22c55e', '#86efac', '#fde047', '#ffffff'],
      deathColors: ['#4ade80', '#fde047', '#ffffff', '#86efac'],
    },
    {
      kind: 'tree',
      name: 'ANCIENT CURSED STUMPY',
      orbColor: '#f59e0b',
      hopVy: -430,
      hopSpeed: 155,
      chargeSpeed: 255,
      hopChance: 0.4,
      chargeChance: 0.28,
      dustColors: ['#86efac', '#d97706', '#fef08a'],
      chargeColors: ['#f59e0b', '#4ade80', '#fef08a'],
      slamColors: ['#d97706', '#4ade80', '#fde047', '#a16207'],
      deathColors: ['#4ade80', '#f59e0b', '#fef08a', '#ffffff'],
    },
    {
      kind: 'pig',
      name: 'EVIL RIBBON BOAR KING',
      orbColor: '#ff5733',
      hopVy: -460,
      hopSpeed: 185,
      chargeSpeed: 320,
      hopChance: 0.3,
      chargeChance: 0.48,
      dustColors: ['#fb923c', '#fde047', '#ffffff'],
      chargeColors: ['#ef4444', '#fb923c', '#fde047', '#ffffff'],
      slamColors: ['#ef4444', '#fb923c', '#fde047', '#ffffff'],
      deathColors: ['#fb923c', '#ef4444', '#fde047', '#ffffff'],
    },
  ];

  function getBossSpec(kind: BossKind): BossSpec {
    return BOSS_ROSTER.find((b) => b.kind === kind) ?? BOSS_ROSTER[0];
  }

  let bossTier = 1;
  let bossRosterIndex = 0;
  const boss: BossEntity = {
    kind: BOSS_ROSTER[0].kind,
    name: `${BOSS_ROSTER[0].name} LV.200`,
    tier: 1,
    x: 920,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    w: 118,
    h: 120,
    hp: 1200,
    maxHp: 1200,
    facing: -1,
    state: 'idle',
    stateTimer: 1.2,
    hitFlash: 0,
    hurtTimer: 0,
    windup: null,
    windupTimer: 0,
    windupMax: 0,
    landSquash: 0,
    slamRingTimer: 0,
    deathTime: 0,
    grounded: true,
  };

  // VFX arrays
  const floatingTexts: FloatingText[] = [];
  const particles: Particle[] = [];
  const projectiles: Projectile[] = [];
  const coins: CoinDrop[] = [];
  const ripples: ClickRipple[] = [];
  const attackVfxs: AttackVfx[] = [];

  // Input State
  const keys: Record<string, boolean> = {};
  const touchKeys: Record<string, boolean> = {};

  function showToast(msg: string, duration = 3.0) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('visible');
    toastTimer = duration;
  }

  function spawnFloatingText(x: number, y: number, text: string, color: string, size = 20) {
    floatingTexts.push({
      x,
      y,
      vy: -72,
      text,
      color,
      size,
      life: 0.95,
      maxLife: 0.95,
      kind: 'label',
    });
  }

  function spawnDamageNumber(x: number, y: number, amount: number, crit: boolean) {
    const maxLife = crit ? 1.15 : 0.98;
    floatingTexts.push({
      x,
      y,
      vy: crit ? -62 : -54,
      text: amount.toLocaleString(),
      color: '#ffbe3d',
      size: 24,
      life: maxLife,
      maxLife,
      kind: 'damage',
      amount,
      crit,
    });
  }

  function emitParticles(x: number, y: number, count: number, colors: string[], speed = 170) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 3 + Math.random() * 4,
        color: colors[i % colors.length],
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  function getComboTier(count: number): { tier: number; label: string } {
    if (count >= 30) return { tier: 5, label: 'LEGENDARY!' };
    if (count >= 20) return { tier: 4, label: 'SUPERSTAR!' };
    if (count >= 10) return { tier: 3, label: 'STYLISH!' };
    if (count >= 5) return { tier: 2, label: 'GREAT!' };
    return { tier: 1, label: '' };
  }

  function isComboMilestone(count: number): boolean {
    return (
      count === 5 ||
      count === 10 ||
      count === 15 ||
      count === 20 ||
      count === 30 ||
      (count >= 40 && count % 10 === 0)
    );
  }

  function syncComboHud(triggerAnim?: 'pop' | 'milestone') {
    if (!comboHud) return;
    if (scene !== 'dungeon' || hitCombo <= 0) {
      comboHud.classList.remove('visible', 'urgent');
      return;
    }
    const { tier, label } = getComboTier(hitCombo);
    comboHud.dataset.tier = String(tier);
    const numText = String(hitCombo);
    if (comboNum) comboNum.textContent = numText;
    if (comboNumStroke) comboNumStroke.textContent = numText;
    if (comboRank) {
      comboRank.textContent = label;
      comboRank.classList.toggle('visible', label.length > 0);
    }
    comboHud.classList.add('visible');
    comboHud.classList.toggle('urgent', hitComboTimer > 0 && hitComboTimer <= 1.15 && boss.state !== 'dead');
    if (comboTimerFill) {
      const frac = Math.max(0, Math.min(1, hitComboTimer / HIT_COMBO_WINDOW));
      comboTimerFill.style.transform = `scaleX(${frac.toFixed(3)})`;
    }
    if (triggerAnim && comboStage) {
      comboStage.classList.remove('pop', 'milestone');
      void comboStage.offsetWidth;
      comboStage.classList.add(triggerAnim);
    }
  }

  function resetHitCombo(clearMax = false) {
    hitCombo = 0;
    hitComboTimer = 0;
    if (clearMax) hitComboMax = 0;
    syncComboHud();
  }

  function registerDungeonHit(impactX: number, impactY: number) {
    hitCombo++;
    hitComboTimer = HIT_COMBO_WINDOW;
    if (hitCombo > hitComboMax) hitComboMax = hitCombo;
    const milestone = isComboMilestone(hitCombo);
    if (milestone) {
      sound.comboMilestone(hitCombo);
      emitParticles(impactX, impactY - 12, 16, ['#ffe766', '#ff6eb4', '#5ce6ff', '#ffffff'], 240);
      spawnFloatingText(boss.x, boss.y - 148, `${hitCombo} HIT COMBO!`, '#ffe766', 22);
    }
    syncComboHud(milestone ? 'milestone' : 'pop');
  }

  function spawnBoss(tier: number, rosterIndex?: number) {
    bossTier = tier;
    bossRosterIndex =
      rosterIndex !== undefined
        ? ((rosterIndex % BOSS_ROSTER.length) + BOSS_ROSTER.length) % BOSS_ROSTER.length
        : (tier - 1) % BOSS_ROSTER.length;
    const spec = BOSS_ROSTER[bossRosterIndex];
    boss.kind = spec.kind;
    boss.tier = tier;
    boss.name = `${spec.name} LV.${180 + tier * 20}`;
    boss.maxHp = 850 + tier * 350;
    boss.hp = boss.maxHp;
    boss.x = 930;
    boss.y = GROUND_Y;
    boss.vx = 0;
    boss.vy = 0;
    boss.facing = -1;
    boss.state = 'idle';
    boss.stateTimer = 1.0;
    boss.hitFlash = 0;
    boss.hurtTimer = 0;
    boss.windup = null;
    boss.windupTimer = 0;
    boss.windupMax = 0;
    boss.landSquash = 0;
    boss.slamRingTimer = 0;
    boss.deathTime = 0;
    boss.grounded = true;
    projectiles.length = 0;
    resetHitCombo(true);
    if (dungeonBanner) dungeonBanner.classList.remove('visible');
    updateHudDom();
  }

  function cycleBossMonster(delta: number) {
    if (scene !== 'dungeon') return;
    sound.unlock();
    spawnBoss(bossTier, bossRosterIndex + delta);
    const spec = getBossSpec(boss.kind);
    boss.landSquash = 0.24;
    boss.slamRingTimer = 0.36;
    emitParticles(boss.x, boss.y - 70, 22, spec.deathColors, 210);
    showToast(`Summoned ${boss.name}!`, 2.4);
  }

  function enterScene(target: SceneName) {
    sound.portal();
    scene = target;
    sound.setScene(target);
    warpFlash = 1.0;
    novaFlash = 0;
    projectiles.length = 0;
    coins.length = 0;
    attackVfxs.length = 0;
    resetHitCombo(true);
    player.moveTargetX = null;
    player.autoPortal = false;
    player.autoAttackBoss = false;
    player.vx = 0;
    player.vy = 0;
    player.grounded = true;

    if (target === 'dungeon') {
      closePotionShop();
      player.x = 220;
      player.y = GROUND_Y;
      player.facing = 1;
      if (boss.state === 'dead') {
        spawnBoss(bossTier);
      } else {
        boss.x = 930;
        boss.y = GROUND_Y;
      }
      showToast('Entered the Dungeon! Press Z / X / C or click the boss to attack!', 3.6);
    } else {
      player.x = 610;
      player.y = GROUND_Y;
      player.facing = 1;
      const wasDead = player.dead;
      if (wasDead) {
        player.dead = false;
        player.deathTime = 0;
        player.tombstoneLanded = false;
        player.hp = Math.min(player.maxHp, 100);
      }
      if (dungeonBanner) dungeonBanner.classList.remove('visible');
      showToast(
        wasDead
          ? 'Returned to Free Market with 100 HP. Drink a potion or rest (+20 HP/MP every 10s)!'
          : 'Welcome back to Free Market Ch. 1!',
        3.2
      );
    }

    updateSceneDom();
    updateHudDom();
  }

  function countPotion(id: PotionId): number {
    let n = 0;
    for (const item of potionInventory) {
      if (item === id) n++;
    }
    return n;
  }

  function getDefaultShopLine(): string {
    if (potionInventory.length >= MAX_POTIONS) {
      return 'Your Potion Bag is full (10/10)! Drink a potion before buying more.';
    }
    if (player.jesos < POTION_LIST[0].price) {
      return 'Short on Jesos? Hop through the Dungeon Portal and defeat the boss to earn Jesos!';
    }
    return 'Stock up before facing Mushmom! Press [1], [2], or [3] anytime to drink a potion.';
  }

  function renderShopDom() {
    if (!shopItemsList) return;
    if (shopNpcLine) {
      shopNpcLine.textContent = shopStatusMessage ?? getDefaultShopLine();
    }
    if (shopJesosPill) {
      shopJesosPill.textContent = `${player.jesos.toLocaleString()} Jesos`;
    }
    if (shopBagPill) {
      shopBagPill.textContent = `Bag: ${potionInventory.length} / ${MAX_POTIONS}`;
      shopBagPill.classList.toggle('full', potionInventory.length >= MAX_POTIONS);
    }

    const bagFull = potionInventory.length >= MAX_POTIONS;
    shopItemsList.innerHTML = '';
    for (const p of POTION_LIST) {
      const owned = countPotion(p.id);
      const canAfford = player.jesos >= p.price;
      const disabled = bagFull || !canAfford;

      const row = document.createElement('div');
      row.className = 'shop-item-row';
      row.setAttribute('role', 'listitem');
      row.dataset.potionId = p.id;

      const iconBox = document.createElement('div');
      iconBox.className = 'shop-item-icon-box';
      const img = document.createElement('img');
      img.src = p.sprite;
      img.alt = p.name;
      iconBox.appendChild(img);

      const info = document.createElement('div');
      info.className = 'shop-item-info';

      const top = document.createElement('div');
      top.className = 'shop-item-top';
      const nameEl = document.createElement('span');
      nameEl.className = 'shop-item-name';
      nameEl.textContent = p.name;
      const ownedEl = document.createElement('span');
      ownedEl.className = 'shop-item-owned';
      ownedEl.textContent = `Owned: ${owned}`;
      top.appendChild(nameEl);
      top.appendChild(ownedEl);

      const descEl = document.createElement('div');
      descEl.className = 'shop-item-desc';
      descEl.textContent = p.desc;

      const priceEl = document.createElement('div');
      priceEl.className = 'shop-item-price';
      priceEl.textContent = `${p.price.toLocaleString()} Jesos`;

      info.appendChild(top);
      info.appendChild(descEl);
      info.appendChild(priceEl);

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'shop-buy-btn';
      buyBtn.disabled = disabled;
      buyBtn.textContent = bagFull ? 'Full' : canAfford ? 'Buy' : 'Need Jesos';
      buyBtn.addEventListener('click', () => buyPotion(p.id));

      row.appendChild(iconBox);
      row.appendChild(info);
      row.appendChild(buyBtn);
      shopItemsList.appendChild(row);
    }
  }

  function renderInventoryDom() {
    if (!invGrid) return;
    if (invCapBadge) {
      invCapBadge.textContent = `${potionInventory.length} / ${MAX_POTIONS}`;
      invCapBadge.classList.toggle('full', potionInventory.length >= MAX_POTIONS);
    }

    invGrid.innerHTML = '';
    for (let i = 0; i < MAX_POTIONS; i++) {
      const potionId = potionInventory[i];
      if (potionId) {
        const def = POTION_BY_ID[potionId];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'inv-slot filled';
        btn.setAttribute('role', 'listitem');
        btn.title = `${def.name} (${def.effectLabel}) — Click to drink`;
        btn.setAttribute('aria-label', `Drink ${def.name} (${def.effectLabel})`);

        const img = document.createElement('img');
        img.src = def.sprite;
        img.alt = def.name;
        btn.appendChild(img);

        btn.addEventListener('mouseenter', () => {
          if (invHint) invHint.textContent = `${def.name}: ${def.effectLabel} (click to drink)`;
        });
        btn.addEventListener('mouseleave', () => {
          if (invHint) invHint.textContent = 'Click a potion to drink · Keys [1] HP · [2] MP · [3] Elixir';
        });
        btn.addEventListener('click', () => drinkInventorySlot(i));
        invGrid.appendChild(btn);
      } else {
        const empty = document.createElement('div');
        empty.className = 'inv-slot empty';
        empty.setAttribute('role', 'listitem');
        empty.setAttribute('aria-label', 'Empty potion slot');
        invGrid.appendChild(empty);
      }
    }

    if (invSummary) {
      invSummary.innerHTML = '';
      const countsWrap = document.createElement('div');
      countsWrap.className = 'inv-summary-counts';
      for (const p of POTION_LIST) {
        const mini = document.createElement('span');
        mini.className = 'inv-mini';
        mini.title = `${p.name}: ${countPotion(p.id)}`;
        const img = document.createElement('img');
        img.src = p.sprite;
        img.alt = p.name;
        const txt = document.createElement('span');
        txt.textContent = `${countPotion(p.id)}`;
        mini.appendChild(img);
        mini.appendChild(txt);
        countsWrap.appendChild(mini);
      }
      const jesosSpan = document.createElement('span');
      jesosSpan.className = 'inv-summary-jesos';
      jesosSpan.textContent = `${player.jesos.toLocaleString()} J`;
      invSummary.appendChild(countsWrap);
      invSummary.appendChild(jesosSpan);
    }
  }

  function openPotionShop() {
    if (scene !== 'free_market') return;
    sound.unlock();
    sound.shopOpen();
    shopOpen = true;
    shopStatusMessage = null;
    player.moveTargetX = null;
    player.autoPortal = false;
    renderShopDom();
    if (shopBackdrop) {
      shopBackdrop.classList.add('visible');
      shopBackdrop.setAttribute('aria-hidden', 'false');
    }
  }

  function closePotionShop() {
    if (!shopOpen) return;
    shopOpen = false;
    shopStatusMessage = null;
    if (shopBackdrop) {
      shopBackdrop.classList.remove('visible');
      shopBackdrop.setAttribute('aria-hidden', 'true');
    }
  }

  function setInventoryOpen(open: boolean) {
    inventoryOpen = open;
    if (inventoryPanel) {
      inventoryPanel.classList.toggle('visible', open);
      inventoryPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    }
    if (btnBag) {
      btnBag.classList.toggle('active', open);
    }
    if (open) {
      renderInventoryDom();
    }
  }

  function toggleInventory() {
    sound.unlock();
    setInventoryOpen(!inventoryOpen);
  }

  function buyPotion(id: PotionId) {
    const def = POTION_BY_ID[id];
    sound.unlock();
    if (potionInventory.length >= MAX_POTIONS) {
      sound.denied();
      shopStatusMessage = `Your Potion Bag is full (${MAX_POTIONS}/${MAX_POTIONS})! Use a potion first.`;
      renderShopDom();
      showToast(`Potion Bag is full (${MAX_POTIONS}/${MAX_POTIONS})!`, 2.2);
      return;
    }
    if (player.jesos < def.price) {
      sound.denied();
      shopStatusMessage = `Need ${def.price.toLocaleString()} Jesos for ${def.name}. Defeat the dungeon boss to earn Jesos!`;
      renderShopDom();
      showToast('Not enough Jesos! Defeat the dungeon boss to earn more.', 2.4);
      return;
    }
    player.jesos -= def.price;
    potionInventory.push(def.id);
    sound.buyItem();
    shopStatusMessage = `Purchased 1× ${def.name}! (${potionInventory.length}/${MAX_POTIONS} in bag)`;
    updateHudDom();
    showToast(`Bought ${def.name}! (${potionInventory.length}/${MAX_POTIONS} potions)`, 2.2);
  }

  function updateSceneDom() {
    if (scene === 'free_market') {
      if (mapTitle) mapTitle.textContent = 'FREE MARKET — CH. 1';
      if (mapSub) mapSub.textContent = 'Move: ←→ / WASD · Jump: Space · Potion Shop: Click · Bag: I';
      if (mapDot) mapDot.classList.remove('dungeon');
      if (bossHud) bossHud.classList.remove('visible');
      if (joyBubble) joyBubble.classList.remove('hidden');
      if (quickPortalBtn) quickPortalBtn.textContent = 'Enter Dungeon →';
    } else {
      if (mapTitle) mapTitle.textContent = 'HENESYS DUNGEON — BOSS LAIR';
      if (mapSub) mapSub.textContent = 'Attack: Z / X / C · Potions: 1 / 2 / 3 · Switch Boss: [ / ]';
      if (mapDot) mapDot.classList.add('dungeon');
      if (bossHud) bossHud.classList.add('visible');
      if (joyBubble) joyBubble.classList.add('hidden');
      if (quickPortalBtn) quickPortalBtn.textContent = '← Free Market';
    }
  }

  function updateHudDom() {
    if (lvEl) lvEl.textContent = `LV.${player.level}`;
    if (hpFill) hpFill.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    if (hpVal) hpVal.textContent = `${Math.ceil(player.hp)}/${player.maxHp}`;
    if (mpFill) mpFill.style.width = `${Math.max(0, (player.mp / player.maxMp) * 100)}%`;
    if (mpVal) mpVal.textContent = `${Math.ceil(player.mp)}/${player.maxMp}`;
    if (expFill) expFill.style.width = `${Math.min(100, (player.exp / player.maxExp) * 100)}%`;
    if (expVal) expVal.textContent = `${Math.floor((player.exp / player.maxExp) * 100)}%`;
    if (jesosEl) jesosEl.textContent = `${player.jesos.toLocaleString()} Jesos`;
    if (btnBeam) btnBeam.classList.toggle('insufficient-mp', player.mp < 25);
    if (btnNova) btnNova.classList.toggle('insufficient-mp', player.mp < 60);

    // Sync Potion Quickslots & Bag counter
    const redCount = countPotion('red');
    const blueCount = countPotion('blue');
    const gingerCount = countPotion('ginger');
    const elixirCount = countPotion('elixir');
    const totalElixirs = gingerCount + elixirCount;

    // [1] HP slot: shows Red Potion if owned, otherwise Ginger Ale / Power Elixir fallback
    const hpDef =
      redCount > 0
        ? POTION_BY_ID.red
        : gingerCount > 0
          ? POTION_BY_ID.ginger
          : elixirCount > 0
            ? POTION_BY_ID.elixir
            : POTION_BY_ID.red;
    const hpSlotTotal = redCount > 0 ? redCount : totalElixirs;
    if (slotHpImg) slotHpImg.style.backgroundImage = `url('${hpDef.sprite}')`;
    if (slotHpCount) slotHpCount.textContent = `${hpSlotTotal}`;
    if (btnHp) {
      btnHp.classList.toggle('empty', hpSlotTotal === 0);
      btnHp.title =
        hpSlotTotal > 0
          ? `${hpDef.name} (1 · ${hpDef.effectLabel}) — ${hpSlotTotal} left`
          : 'No HP potions left! Visit the Potion Shop in Free Market.';
    }

    // [2] MP slot: shows Blue Potion if owned, otherwise Ginger Ale / Power Elixir fallback
    const mpDef =
      blueCount > 0
        ? POTION_BY_ID.blue
        : gingerCount > 0
          ? POTION_BY_ID.ginger
          : elixirCount > 0
            ? POTION_BY_ID.elixir
            : POTION_BY_ID.blue;
    const mpSlotTotal = blueCount > 0 ? blueCount : totalElixirs;
    if (slotMpImg) slotMpImg.style.backgroundImage = `url('${mpDef.sprite}')`;
    if (slotMpCount) slotMpCount.textContent = `${mpSlotTotal}`;
    if (btnMp) {
      btnMp.classList.toggle('empty', mpSlotTotal === 0);
      btnMp.title =
        mpSlotTotal > 0
          ? `${mpDef.name} (2 · ${mpDef.effectLabel}) — ${mpSlotTotal} left`
          : 'No MP potions left! Visit the Potion Shop in Free Market.';
    }

    // [3] Elixir slot: shows Ginger Ale / Power Elixir
    const elxDef = gingerCount > 0 ? POTION_BY_ID.ginger : POTION_BY_ID.elixir;
    if (slotElixirImg) slotElixirImg.style.backgroundImage = `url('${elxDef.sprite}')`;
    if (slotElixirCount) slotElixirCount.textContent = `${totalElixirs}`;
    if (btnElixir) {
      btnElixir.classList.toggle('empty', totalElixirs === 0);
      btnElixir.title =
        totalElixirs > 0
          ? `${elxDef.name} (3 · ${elxDef.effectLabel}) — ${totalElixirs} left`
          : 'No elixirs left! Visit the Potion Shop in Free Market.';
    }

    if (hudBagCount) {
      hudBagCount.textContent = `${potionInventory.length}/${MAX_POTIONS}`;
    }
    if (inventoryOpen) renderInventoryDom();
    if (shopOpen) renderShopDom();

    if (scene === 'dungeon') {
      if (bossNameEl) bossNameEl.textContent = boss.name;
      if (bossHpText) bossHpText.textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
      if (bossBarFill) {
        bossBarFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      }
    }
  }

  function triggerJump() {
    if (player.dead) return;
    if (player.grounded) {
      // Platform drop-through: hold Down + jump to drop through a platform
      const holdingDown = keys['ArrowDown'] || keys['KeyS'] || touchKeys['down'];
      if (holdingDown && player.onPlatform) {
        player.dropTimer = 0.26;
        player.grounded = false;
        player.vy = 60;
        sound.jump();
        return;
      }
      player.vy = -640;
      player.grounded = false;
      player.onPlatform = false;
      sound.jump();
      emitParticles(player.x, player.y, 6, ['#ffe585', '#ff94ca', '#ffffff'], 90);
    }
  }

  function spawnAttackVfx(v: Omit<AttackVfx, 'life'>) {
    attackVfxs.push({ ...v, life: v.maxLife });
  }

  function boopSlime(s: SlimeEntity, pushDir: number, strength = 1, playSound = true) {
    const dir = pushDir === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(pushDir);
    if (slimeMovementEnabled) {
      s.vy = -250 - Math.random() * 85 * strength;
      s.vx = dir * (95 + Math.random() * 75) * strength;
      s.facing = dir;
      s.squash = -0.48;
      s.hopTimer = 1.1 + Math.random() * 0.8;
    }
    s.heartTimer = 0.95;
    if (playSound) sound.slimeSquish();
    emitParticles(s.x, s.y - 24, Math.round(8 * strength), ['#ff85c0', '#ffe585', '#ffffff'], 135);
    spawnAttackVfx({
      kind: 'starburst',
      x: s.x,
      y: s.y - 30,
      facing: dir,
      maxLife: 0.2,
      scale: 0.42 * Math.min(1.3, strength),
      rotation: (Math.random() - 0.5) * 0.8,
    });
  }

  function damageBoss(amount: number, crit: boolean, hitX?: number, hitY?: number) {
    if (scene !== 'dungeon' || boss.state === 'dead') return;
    boss.hp = Math.max(0, boss.hp - amount);
    boss.hitFlash = 0.14;
    boss.hurtTimer = crit ? 0.28 : 0.22;
    boss.vx += player.facing * 120;
    screenShake = Math.max(screenShake, crit ? 7 : 4);
    sound.hit(crit);
    const impactX = hitX ?? boss.x - player.facing * 18;
    const impactY = hitY ?? boss.y - 84;
    registerDungeonHit(impactX, impactY);
    spawnAttackVfx({
      kind: 'starburst',
      x: impactX,
      y: impactY,
      facing: player.facing,
      maxLife: crit ? 0.34 : 0.26,
      scale: crit ? 1.35 : 0.95,
      rotation: (Math.random() - 0.5) * 0.6,
      crit,
    });
    spawnDamageNumber(
      boss.x + (Math.random() - 0.5) * 48,
      boss.y - 112 - (crit ? 10 : 0),
      amount,
      crit
    );
    emitParticles(
      impactX,
      impactY,
      crit ? 20 : 12,
      ['#ff6eb4', '#ffd15c', '#ffffff', '#5ce1ff'],
      230
    );

    if (boss.hp <= 0) {
      boss.state = 'dead';
      boss.deathTime = 0;
      boss.windup = null;
      boss.windupTimer = 0;
      boss.vy = -240;
      boss.vx = player.facing * 140;
      boss.grounded = false;
      player.kills++;
      player.exp += 65;
      if (player.exp >= player.maxExp) {
        player.exp -= player.maxExp;
        player.level++;
        player.maxHp += 100;
        player.hp = player.maxHp;
        player.maxMp += 50;
        player.mp = player.maxMp;
        player.levelUpTimer = 1.6;
        spawnFloatingText(player.x, player.y - 108, `LV.${player.level}!`, '#ffe066', 24);
      }
      sound.victory();
      emitParticles(boss.x, boss.y - 55, 36, getBossSpec(boss.kind).deathColors, 280);
      // Drop bouncing golden jesos coins
      for (let i = 0; i < 8; i++) {
        coins.push({
          x: boss.x + (Math.random() - 0.5) * 40,
          y: boss.y - 40,
          vx: (Math.random() - 0.5) * 240,
          vy: -240 - Math.random() * 170,
          value: 25000 + bossTier * 10000,
          life: 14,
        });
      }
      if (dungeonBanner && bannerTitle && bannerBody && bannerPrimaryBtn) {
        bannerTitle.textContent = 'BOSS DEFEATED!';
        const comboNote = hitComboMax >= 2 ? ` (Peak Combo: ${hitComboMax} HIT!)` : '';
        bannerBody.textContent = `You defeated ${boss.name}!${comboNote} Grab the Jesos and summon the next boss, or head back to the Free Market.`;
        bannerPrimaryBtn.textContent = `Summon Boss Tier ${bossTier + 1} [R]`;
        dungeonBanner.classList.add('visible');
      }
    }
    updateHudDom();
  }

  function performAttack(kind: 'slash' | 'beam' | 'nova') {
    if (player.dead || player.attackCooldown > 0) return;
    sound.unlock();

    if (kind === 'beam') {
      if (player.mp < 25) {
        showToast('Not enough MP! Press [2] to drink an MP potion.', 2.0);
        return;
      }
      player.mp -= 25;
      player.attackCooldown = 0.28;
      player.attackCooldownMax = 0.28;
      player.attackDuration = 0.3;
      player.attackTimer = 0.3;
      player.attackKind = 'beam';
      flashSkillButton(btnBeam);
      sound.starBeam();
      screenShake = Math.max(screenShake, 2.5);

      const muzzleX = player.x + player.facing * 42;
      const muzzleY = player.y - 72;
      spawnAttackVfx({
        kind: 'starburst',
        x: muzzleX,
        y: muzzleY,
        facing: player.facing,
        maxLife: 0.22,
        scale: 0.78,
        rotation: 0.2,
      });
      projectiles.push({
        x: muzzleX + player.facing * 16,
        y: muzzleY,
        vx: player.facing * 720,
        vy: 0,
        radius: 16,
        fromPlayer: true,
        damage: 210 + Math.floor(Math.random() * 75),
        color: '#ff7ec4',
        life: 1.4,
      });
      emitParticles(muzzleX, muzzleY, 12, ['#ff94ca', '#ffd6f0', '#5ce1ff', '#ffffff'], 165);
      updateHudDom();
      return;
    }

    if (kind === 'nova') {
      if (player.mp < 60) {
        showToast('Not enough MP! Press [2] to drink an MP potion.', 2.0);
        return;
      }
      player.mp -= 60;
      player.attackCooldown = 0.54;
      player.attackCooldownMax = 0.54;
      player.attackDuration = 0.56;
      player.attackTimer = 0.56;
      player.attackKind = 'nova';
      flashSkillButton(btnNova);
      sound.flexNova();
      novaFlash = 0.38;
      screenShake = Math.max(screenShake, 9);

      // Overhead flaring crystal charge during wind-up -> 8-way radial beam wand nova on release!
      spawnAttackVfx({
        kind: 'wand_charge',
        x: player.x + player.facing * 16,
        y: player.y - 168,
        facing: player.facing,
        maxLife: 0.24,
        scale: 0.95,
        rotation: 0,
      });
      spawnAttackVfx({
        kind: 'nova_burst',
        x: player.x,
        y: player.y - 84,
        facing: player.facing,
        delay: 0.15,
        maxLife: 0.46,
        scale: 1.0,
        rotation: 0,
      });
      emitParticles(player.x, player.y - 78, 38, ['#ffd15c', '#ff6eb4', '#ffb8e4', '#5ce1ff', '#ffffff'], 310);

      if (scene === 'dungeon' && boss.state !== 'dead') {
        const dist = Math.hypot(boss.x - player.x, boss.y - player.y);
        if (dist < 280) {
          damageBoss(400 + Math.floor(Math.random() * 145), true, boss.x, boss.y - 92);
        }
      } else if (scene === 'free_market') {
        let played = false;
        for (const s of slimes) {
          if (Math.hypot(s.x - player.x, s.y - player.y) < 340) {
            boopSlime(s, s.x >= player.x ? 1 : -1, 1.35, !played);
            played = true;
          }
        }
      }
      updateHudDom();
      return;
    }

    // Starlight Slash (with 3-hit combo escalation & pixel crescent wave!)
    player.attackCombo = player.comboResetTimer > 0 ? player.attackCombo + 1 : 1;
    player.comboResetTimer = 1.1;
    const isFinisher = player.attackCombo % 3 === 0;

    player.attackCooldown = 0.25;
    player.attackCooldownMax = 0.25;
    player.attackDuration = 0.34;
    player.attackTimer = 0.34;
    player.attackKind = 'slash';
    flashSkillButton(btnSlash);
    sound.slash();

    const slashY = player.y - 74;
    const tilt = player.attackCombo % 2 === 0 ? 0.16 : -0.1;

    // Quick sparkle glint on the raised wand tip during wind-up
    spawnAttackVfx({
      kind: 'starburst',
      x: player.x + player.facing * 20,
      y: player.y - 134,
      facing: player.facing,
      delay: 0.03,
      maxLife: 0.13,
      scale: 0.44,
      rotation: 0.2,
    });

    // Primary pixel-art pink crescent slash timed to snap right as Frame 2 swings down!
    spawnAttackVfx({
      kind: 'slash_wave',
      x: player.x + player.facing * 18,
      y: slashY,
      facing: player.facing,
      delay: 0.1,
      maxLife: isFinisher ? 0.28 : 0.23,
      scale: isFinisher ? 1.24 : 1.0,
      rotation: tilt,
      combo: player.attackCombo,
      crit: isFinisher,
    });

    // 3rd-hit combo finisher adds a wide secondary twin crescent + sparkle starburst!
    if (isFinisher) {
      screenShake = Math.max(screenShake, 3.5);
      spawnAttackVfx({
        kind: 'slash_wave',
        x: player.x + player.facing * 36,
        y: slashY - 10,
        facing: player.facing,
        delay: 0.14,
        maxLife: 0.3,
        scale: 1.38,
        rotation: -0.22,
        combo: player.attackCombo,
        crit: true,
      });
      spawnAttackVfx({
        kind: 'starburst',
        x: player.x + player.facing * 92,
        y: slashY,
        facing: player.facing,
        delay: 0.13,
        maxLife: 0.26,
        scale: 0.92,
        rotation: 0.3,
        crit: true,
      });
    }

    emitParticles(
      player.x + player.facing * 52,
      slashY,
      isFinisher ? 16 : 10,
      ['#ff7ec4', '#ffb8e4', '#ffe585', '#ffffff'],
      isFinisher ? 195 : 145
    );

    if (scene === 'dungeon' && boss.state !== 'dead') {
      const dx = (boss.x - player.x) * player.facing;
      const dy = Math.abs(boss.y - player.y);
      if (dx > -55 && dx < 180 && dy < 135) {
        const crit = isFinisher ? Math.random() < 0.65 : Math.random() < 0.32;
        const base = isFinisher ? 175 + Math.random() * 75 : 140 + Math.random() * 65;
        const dmg = Math.floor(base * (crit ? 1.85 : 1));
        damageBoss(dmg, crit, boss.x - player.facing * 24, boss.y - 84);
      }
    } else if (scene === 'free_market') {
      let played = false;
      for (const s of slimes) {
        const dx = (s.x - player.x) * player.facing;
        const dy = Math.abs(s.y - player.y);
        if (dx > -40 && dx < 175 && dy < 120) {
          boopSlime(s, player.facing, isFinisher ? 1.25 : 1.0, !played);
          played = true;
        }
      }
    }
  }

  function applyPotionEffect(def: PotionDef, btn: HTMLElement | null) {
    sound.unlock();
    sound.potion();
    flashSkillButton(btn);
    // Drinking a potion resets the 10-second passive recovery timer
    regenTimer = 0;

    if (def.full) {
      player.hp = player.maxHp;
      player.mp = player.maxMp;
      spawnFloatingText(player.x, player.y - 80, 'FULL HP & MP!', '#f59eff', 20);
      emitParticles(player.x, player.y - 36, 20, ['#d946ef', '#ffd15c', '#5ce1ff', '#ffffff'], 175);
    } else if (def.hp > 0 && def.mp > 0) {
      player.hp = Math.min(player.maxHp, player.hp + def.hp);
      player.mp = Math.min(player.maxMp, player.mp + def.mp);
      spawnFloatingText(player.x, player.y - 84, `+${def.hp} HP`, '#ff6b8b', 17);
      spawnFloatingText(player.x, player.y - 62, `+${def.mp} MP`, '#ffd15c', 17);
      emitParticles(player.x, player.y - 32, 16, ['#ffb84d', '#ff6b8b', '#5ce1ff', '#ffffff'], 150);
    } else if (def.hp > 0) {
      player.hp = Math.min(player.maxHp, player.hp + def.hp);
      spawnFloatingText(player.x, player.y - 75, `+${def.hp} HP`, '#ff6b8b', 18);
      emitParticles(player.x, player.y - 30, 12, ['#ff4769', '#ff94ca', '#ffffff'], 130);
    } else if (def.mp > 0) {
      player.mp = Math.min(player.maxMp, player.mp + def.mp);
      spawnFloatingText(player.x, player.y - 75, `+${def.mp} MP`, '#5ce1ff', 18);
      emitParticles(player.x, player.y - 30, 12, ['#3ea6ff', '#5ce1ff', '#ffffff'], 130);
    }
    updateHudDom();
  }

  function drinkInventorySlot(slotIndex: number) {
    if (player.dead) return;
    const potionId = potionInventory[slotIndex];
    if (!potionId) return;
    potionInventory.splice(slotIndex, 1);
    const def = POTION_BY_ID[potionId];
    const btn =
      potionId === 'red' ? btnHp : potionId === 'blue' ? btnMp : btnElixir;
    applyPotionEffect(def, btn);
  }

  function usePotion(type: 'hp' | 'mp' | 'elixir') {
    if (player.dead) return;
    sound.unlock();
    const order: PotionId[] =
      type === 'hp'
        ? ['red', 'ginger', 'elixir']
        : type === 'mp'
          ? ['blue', 'ginger', 'elixir']
          : ['ginger', 'elixir'];
    const btn = type === 'hp' ? btnHp : type === 'mp' ? btnMp : btnElixir;

    let foundIndex = -1;
    for (const candidate of order) {
      const idx = potionInventory.indexOf(candidate);
      if (idx !== -1) {
        foundIndex = idx;
        break;
      }
    }

    if (foundIndex === -1) {
      sound.denied();
      shakeSlotButton(btn);
      const label = type === 'hp' ? 'HP potions' : type === 'mp' ? 'MP potions' : 'elixirs';
      showToast(
        `Out of ${label}! Defeat the dungeon boss for Jesos and buy more at the Potion Shop.`,
        2.6
      );
      return;
    }

    const [consumedId] = potionInventory.splice(foundIndex, 1);
    applyPotionEffect(POTION_BY_ID[consumedId], btn);
  }

  function isNearPotionShop(): boolean {
    if (scene !== 'free_market' || !potionShopStand) return false;
    const cx = potionShopStand.x + potionShopStand.w / 2;
    return (
      Math.abs(player.x - cx) < 115 &&
      Math.abs(player.y - (potionShopStand.y + potionShopStand.h)) < 54
    );
  }

  function handleRespawnOrNextBoss() {
    if (player.dead) {
      enterScene('free_market');
    } else if (scene === 'dungeon' && boss.state === 'dead') {
      spawnBoss(bossTier + 1, bossRosterIndex + 1);
      showToast(`A stronger boss appeared: ${boss.name}!`, 3.0);
    }
  }

  function getActivePortal(): PortalEntity {
    return scene === 'free_market' ? fmPortal : dungeonReturnPortal;
  }

  function isNearPortal(portal: PortalEntity): boolean {
    const cx = portal.x + portal.w / 2;
    return Math.abs(player.x - cx) < 124 && Math.abs(player.y - (portal.y + portal.h)) < 56;
  }

  function tryEnterPortal(): boolean {
    const portal = getActivePortal();
    if (isNearPortal(portal)) {
      enterScene(portal.targetScene);
      return true;
    }
    return false;
  }

  // Coordinate conversion (screen -> world & world -> screen)
  function resizeCanvas() {
    cssW = window.innerWidth;
    cssH = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // On desktop, fit full 1280px width cleanly so neither portal nor stands ever clip;
    // on narrow/mobile screens, zoom to comfortable height and follow Joy horizontally.
    const scaleY = cssH / WORLD_H;
    const scaleX = cssW / WORLD_W;
    viewScale = cssW >= 900 ? scaleX : Math.max(scaleY * 0.92, 0.72);
  }

  function updateCamera() {
    const visibleW = cssW / viewScale;
    const visibleH = cssH / viewScale;
    const targetCamX = player.x - visibleW / 2;
    const maxCamX = Math.max(0, WORLD_W - visibleW);
    camX = Math.max(0, Math.min(maxCamX, targetCamX));
    // Anchor bottom so ground & HUD align cleanly, allowing wall to extend upward on taller screens
    camY = WORLD_H - visibleH;
  }

  function screenToWorld(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: sx / viewScale + camX,
      y: sy / viewScale + camY,
    };
  }

  function worldToScreen(wx: number, wy: number) {
    return {
      x: (wx - camX) * viewScale,
      y: (wy - camY) * viewScale,
    };
  }

  function positionJoyBubble() {
    if (!joyBubble || scene !== 'free_market') return;
    const pos = worldToScreen(player.x, player.y - 156);
    const bubbleRect = joyBubble.getBoundingClientRect();
    const halfW = (bubbleRect.width || 320) / 2;
    const clampedX = Math.max(halfW + 12, Math.min(cssW - halfW - 12, pos.x));
    const minY = Math.max(150, (bubbleRect.height || 170) + 64);
    const clampedY = Math.max(minY, Math.min(cssH - 130, pos.y));
    joyBubble.style.left = `${clampedX}px`;
    joyBubble.style.top = `${clampedY}px`;
  }

  // Fixed-timestep Physics & Logic Update
  function update(dt: number) {
    time += dt;
    if (warpFlash > 0) warpFlash = Math.max(0, warpFlash - dt * 2.6);
    if (novaFlash > 0) novaFlash = Math.max(0, novaFlash - dt * 2.2);
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 28);
    if (player.attackCooldown > 0) player.attackCooldown = Math.max(0, player.attackCooldown - dt);
    if (player.attackTimer > 0) player.attackTimer = Math.max(0, player.attackTimer - dt);
    if (player.comboResetTimer > 0) {
      player.comboResetTimer = Math.max(0, player.comboResetTimer - dt);
      if (player.comboResetTimer <= 0) player.attackCombo = 0;
    }
    if (scene === 'dungeon' && hitCombo > 0) {
      hitComboTimer = Math.max(0, hitComboTimer - dt);
      if (hitComboTimer <= 0) {
        resetHitCombo(false);
      } else {
        if (comboTimerFill) {
          comboTimerFill.style.transform = `scaleX(${(hitComboTimer / HIT_COMBO_WINDOW).toFixed(3)})`;
        }
        comboHud?.classList.toggle('urgent', hitComboTimer <= 1.15 && boss.state !== 'dead');
      }
    }
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (player.levelUpTimer > 0) player.levelUpTimer = Math.max(0, player.levelUpTimer - dt);
    if (player.landSquash > 0) player.landSquash = Math.max(0, player.landSquash - dt);
    if (player.dropTimer > 0) player.dropTimer = Math.max(0, player.dropTimer - dt);
    if (player.dead) {
      player.deathTime += dt;
      if (!player.tombstoneLanded && player.deathTime >= 0.28) {
        player.tombstoneLanded = true;
        screenShake = Math.max(screenShake, 7);
        emitParticles(player.x, player.y, 12, ['#d8d4e6', '#9a96b3', '#6f6c8a', '#ffffff'], 95);
      }
    }

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0 && toastEl) {
        toastEl.classList.remove('visible');
      }
    }

    if (slimeAutoOffTimer !== null) {
      slimeAutoOffTimer -= dt;
      if (slimeAutoOffTimer <= 0) {
        slimeAutoOffTimer = null;
        if (slimeMovementEnabled) {
          setSlimeMovementEnabled(false);
        }
      }
    }

    // Natural passive recovery: +20 HP and +20 MP every 10 seconds when not using a potion
    if (!player.dead && (player.hp < player.maxHp || player.mp < player.maxMp)) {
      regenTimer += dt;
      if (regenTimer >= REGEN_INTERVAL) {
        regenTimer -= REGEN_INTERVAL;
        const healedHp = Math.min(REGEN_AMOUNT, player.maxHp - player.hp);
        const healedMp = Math.min(REGEN_AMOUNT, player.maxMp - player.mp);
        player.hp += healedHp;
        player.mp += healedMp;
        if (healedHp > 0 && healedMp > 0) {
          spawnFloatingText(
            player.x,
            player.y - 84,
            `+${Math.round(healedHp)} HP  +${Math.round(healedMp)} MP`,
            '#8cf5c4',
            15
          );
        } else if (healedHp > 0) {
          spawnFloatingText(player.x, player.y - 84, `+${Math.round(healedHp)} HP`, '#ff8fa8', 15);
        } else if (healedMp > 0) {
          spawnFloatingText(player.x, player.y - 84, `+${Math.round(healedMp)} MP`, '#7cd4ff', 15);
        }
        updateHudDom();
      }
    } else {
      regenTimer = 0;
    }

    // Live cooldown sweep on skill hotbar slots
    const cdFrac =
      player.attackCooldown > 0 && player.attackCooldownMax > 0
        ? Math.min(1, player.attackCooldown / player.attackCooldownMax)
        : 0;
    const cdStr = cdFrac > 0.01 ? cdFrac.toFixed(3) : '0';
    btnSlash?.style.setProperty('--cd', cdStr);
    btnBeam?.style.setProperty('--cd', cdStr);
    btnNova?.style.setProperty('--cd', cdStr);

    // Player horizontal movement (keyboard, touch, or click-to-move)
    const moveSpeed = 305;
    let moveDir = 0;
    if (!player.dead) {
      const leftHeld = keys['ArrowLeft'] || keys['KeyA'] || touchKeys['left'];
      const rightHeld = keys['ArrowRight'] || keys['KeyD'] || touchKeys['right'];

      if (leftHeld) {
        moveDir -= 1;
        player.moveTargetX = null;
        player.autoPortal = false;
        player.autoAttackBoss = false;
      }
      if (rightHeld) {
        moveDir += 1;
        player.moveTargetX = null;
        player.autoPortal = false;
        player.autoAttackBoss = false;
      }

      if (moveDir === 0 && player.moveTargetX !== null) {
        const diff = player.moveTargetX - player.x;
        if (Math.abs(diff) > 10) {
          moveDir = Math.sign(diff);
        } else {
          player.moveTargetX = null;
          if (player.autoPortal) {
            player.autoPortal = false;
            tryEnterPortal();
          } else if (player.autoAttackBoss) {
            player.autoAttackBoss = false;
            if (scene === 'dungeon' && boss.state !== 'dead') {
              player.facing = boss.x >= player.x ? 1 : -1;
              performAttack('slash');
            }
          }
        }
      }
    }

    player.vx = moveDir * moveSpeed;
    if (moveDir !== 0) {
      player.facing = moveDir;
      player.walkPhase += dt * 12;
    }

    // Side-scroller gravity: floaty rise, hang at the apex, snappy fall
    const prevY = player.y;
    const wasGrounded = player.grounded;
    const fallSpeed = player.vy;
    let gravity = 1500;
    if (!player.grounded) {
      if (player.vy < 0) gravity = Math.abs(player.vy) < 170 ? 1120 : 1420;
      else gravity = 1850;
    }
    player.vy += gravity * dt;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.max(36, Math.min(WORLD_W - 36, player.x));

    const platforms = scene === 'free_market' ? fmPlatforms : dungeonPlatforms;
    player.grounded = false;
    player.onPlatform = false;

    if (player.vy >= 0 && player.dropTimer <= 0) {
      for (const plat of platforms) {
        if (
          player.x >= plat.x - 10 &&
          player.x <= plat.x + plat.w + 10 &&
          prevY <= plat.y + 4 &&
          player.y >= plat.y
        ) {
          player.y = plat.y;
          player.vy = 0;
          player.grounded = true;
          player.onPlatform = true;
          break;
        }
      }
    }

    if (player.y >= GROUND_Y) {
      player.y = GROUND_Y;
      player.vy = 0;
      player.grounded = true;
      player.onPlatform = false;
    }

    // Landing squash + dust puff
    if (!wasGrounded && player.grounded && fallSpeed > 260) {
      player.landSquash = 0.18;
      emitParticles(player.x, player.y, 7, ['#e8d9c2', '#cbb79b', '#ffffff'], 70);
    }

    // Update Free Market Slimes
    if (scene === 'free_market') {
      for (const s of slimes) {
        if (s.heartTimer > 0) s.heartTimer = Math.max(0, s.heartTimer - dt);
        if (s.blinkTimer > 0) {
          s.blinkTimer = Math.max(0, s.blinkTimer - dt);
        } else if (slimeMovementEnabled && Math.random() < 0.008) {
          s.blinkTimer = 0.16;
        }

        if (slimeMovementEnabled) {
          s.hopTimer -= dt;
          if (s.y >= GROUND_Y && s.hopTimer <= 0) {
            const offsetFromBase = s.x - s.baseX;
            const dir =
              offsetFromBase > 46 ? -1 : offsetFromBase < -46 ? 1 : Math.random() < 0.5 ? -1 : 1;
            s.facing = dir;
            s.vx = dir * (45 + Math.random() * 40);
            s.vy = -210 - Math.random() * 65;
            s.hopTimer = 1.2 + Math.random() * 1.4;
            s.squash = -0.35;
          }
        }

        if (slimeMovementEnabled || s.y < GROUND_Y || s.vy !== 0) {
          s.vy += 900 * dt;
          if (slimeMovementEnabled) {
            s.x += s.vx * dt;
            if (s.x < 48) {
              s.x = 48;
              s.vx = Math.abs(s.vx) * 0.65;
              s.facing = 1;
            } else if (s.x > WORLD_W - 48) {
              s.x = WORLD_W - 48;
              s.vx = -Math.abs(s.vx) * 0.65;
              s.facing = -1;
            }
          }
          s.y += s.vy * dt;
          if (s.y >= GROUND_Y) {
            if (slimeMovementEnabled && s.vy > 80) s.squash = 0.42;
            s.y = GROUND_Y;
            s.vy = 0;
            s.vx = slimeMovementEnabled ? s.vx * 0.8 : 0;
          }
        }
        s.squash += (0 - s.squash) * Math.min(1, dt * 10);
        if (Math.abs(s.squash) < 0.002) s.squash = 0;
      }
    }

    // Update Dungeon Boss AI & Animations
    if (scene === 'dungeon') {
      const bossSpec = getBossSpec(boss.kind);
      if ((boss.slamRingTimer ?? 0) > 0) {
        boss.slamRingTimer = Math.max(0, (boss.slamRingTimer ?? 0) - dt);
      }
      if ((boss.landSquash ?? 0) > 0) {
        boss.landSquash = Math.max(0, (boss.landSquash ?? 0) - dt);
      }

      if (boss.state === 'dead') {
        // Play animated KO knockback tumble -> floor thud -> sparkle dissolve
        const prevDt = boss.deathTime ?? 0;
        boss.deathTime = prevDt + dt;
        if (boss.deathTime < 1.15) {
          const wasDeadGrounded = boss.grounded;
          boss.vy += 1250 * dt;
          boss.x += boss.vx * dt;
          boss.y += boss.vy * dt;
          if (boss.grounded) boss.vx *= 0.85;
          boss.x = Math.max(190, Math.min(WORLD_W - 80, boss.x));
          if (boss.y >= GROUND_Y) {
            boss.y = GROUND_Y;
            boss.vy = 0;
            boss.grounded = true;
            if (!wasDeadGrounded) {
              screenShake = Math.max(screenShake, 6);
              emitParticles(boss.x, GROUND_Y, 14, bossSpec.slamColors, 135);
            }
          }
          if (prevDt < 0.72 && boss.deathTime >= 0.72) {
            emitParticles(boss.x, boss.y - 72, 20, bossSpec.deathColors, 170);
          }
        }
      } else {
        if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt);
        if ((boss.hurtTimer ?? 0) > 0) boss.hurtTimer = Math.max(0, (boss.hurtTimer ?? 0) - dt);
        boss.stateTimer -= dt;
        if (boss.state === 'idle' || boss.windup) {
          boss.facing = player.x < boss.x ? -1 : 1;
        }

        if (boss.windup) {
          boss.windupTimer = (boss.windupTimer ?? 0) - dt;
          boss.vx *= 0.84;
          if ((boss.windupTimer ?? 0) <= 0) {
            const action = boss.windup;
            boss.windup = null;
            boss.windupTimer = 0;
            boss.windupMax = 0;

            if (action === 'hop') {
              boss.state = 'hop';
              boss.vy = bossSpec.hopVy;
              boss.vx = boss.facing * (bossSpec.hopSpeed + bossTier * 20);
              boss.grounded = false;
              boss.stateTimer = 1.15;
              emitParticles(boss.x, GROUND_Y, 9, bossSpec.dustColors, 95);
            } else if (action === 'charge') {
              boss.state = 'charge';
              boss.vx = boss.facing * (bossSpec.chargeSpeed + bossTier * 24);
              boss.stateTimer = 0.82;
              emitParticles(boss.x - boss.facing * 24, GROUND_Y - 12, 10, bossSpec.chargeColors, 120);
            } else {
              boss.state = 'shoot';
              boss.vx = -boss.facing * 45;
              boss.stateTimer = 0.7;
              // Launch themed orb toward player
              const angle = Math.atan2(player.y - 34 - (boss.y - 58), player.x - boss.x);
              projectiles.push({
                x: boss.x + boss.facing * 44,
                y: boss.y - 58,
                vx: Math.cos(angle) * 320,
                vy: Math.sin(angle) * 320,
                radius: 11,
                fromPlayer: false,
                damage: 95 + bossTier * 15,
                color: bossSpec.orbColor,
                life: 2.6,
              });
            }
          }
        } else if (boss.state === 'idle' && boss.stateTimer <= 0) {
          const roll = Math.random();
          if (roll < bossSpec.hopChance) {
            boss.windup = 'hop';
            boss.windupMax = 0.3;
            boss.windupTimer = 0.3;
          } else if (roll < bossSpec.hopChance + bossSpec.chargeChance) {
            boss.windup = 'charge';
            boss.windupMax = 0.36;
            boss.windupTimer = 0.36;
          } else {
            boss.windup = 'shoot';
            boss.windupMax = 0.34;
            boss.windupTimer = 0.34;
          }
        } else if (boss.state !== 'idle' && boss.stateTimer <= 0) {
          boss.state = 'idle';
          boss.vx *= 0.3;
          boss.stateTimer = 0.9;
        }

        const wasBossGrounded = boss.grounded;
        boss.vy += 1200 * dt;
        boss.x += boss.vx * dt;
        boss.y += boss.vy * dt;
        if (boss.grounded) boss.vx *= 0.94;
        boss.x = Math.max(190, Math.min(WORLD_W - 80, boss.x));
        if (boss.y >= GROUND_Y) {
          boss.y = GROUND_Y;
          boss.vy = 0;
          boss.grounded = true;
          if (!wasBossGrounded && boss.state === 'hop') {
            boss.landSquash = 0.28;
            boss.slamRingTimer = 0.42;
            screenShake = Math.max(screenShake, 8);
            emitParticles(boss.x, GROUND_Y, 16, bossSpec.slamColors, 165);
          }
        }

        // Boss contact damage on player
        if (
          !player.dead &&
          player.invulnTimer <= 0 &&
          Math.abs(player.x - boss.x) < 72 &&
          Math.abs(player.y - boss.y) < 90
        ) {
          const dmg = 110 + bossTier * 15;
          player.hp = Math.max(0, player.hp - dmg);
          player.invulnTimer = 1.05;
          player.vy = -260;
          player.vx = (player.x < boss.x ? -1 : 1) * 260;
          sound.playerHurt();
          screenShake = 8;
          spawnFloatingText(player.x, player.y - 78, `-${dmg}`, '#ff4769', 22);
          if (player.hp <= 0) {
            player.dead = true;
            player.deathTime = 0;
            player.tombstoneLanded = false;
            player.vy = 0;
            player.vx = 0;
            player.attackTimer = 0;
            resetHitCombo(false);
            if (dungeonBanner && bannerTitle && bannerBody && bannerPrimaryBtn) {
              bannerTitle.textContent = 'YOU WERE DEFEATED';
              bannerBody.textContent = 'A tombstone dropped! Respawn in Free Market and drink a potion or rest to recover.';
              bannerPrimaryBtn.textContent = 'Respawn in Free Market [R]';
              dungeonBanner.classList.add('visible');
            }
          }
          updateHudDom();
        }
      }
    }

    // Update Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      // Twinkling sparkle trail behind Joy's Star Beam wand-lance
      if (pr.fromPlayer && Math.random() < 0.65) {
        particles.push({
          x: pr.x - Math.sign(pr.vx) * (12 + Math.random() * 24),
          y: pr.y + (Math.random() - 0.5) * 18,
          vx: -pr.vx * 0.08 + (Math.random() - 0.5) * 40,
          vy: (Math.random() - 0.5) * 50 - 15,
          size: 2.5 + Math.random() * 3,
          color: Math.random() < 0.5 ? '#ff94d2' : '#ffffff',
          life: 0.24 + Math.random() * 0.16,
          maxLife: 0.4,
        });
      }

      let hit = false;
      if (pr.fromPlayer && scene === 'free_market') {
        // Playfully bounce Free Market slimes as the Pink Star Beam glides past!
        for (const s of slimes) {
          if (pr.boopedSlimes?.has(s.id)) continue;
          if (Math.abs(pr.x - s.x) < 44 && Math.abs(pr.y - (s.y - 36)) < 72) {
            if (!pr.boopedSlimes) pr.boopedSlimes = new Set<string>();
            pr.boopedSlimes.add(s.id);
            boopSlime(s, Math.sign(pr.vx), 1.15, true);
          }
        }
      } else if (pr.fromPlayer && scene === 'dungeon' && boss.state !== 'dead') {
        if (Math.abs(pr.x - boss.x) < 75 && Math.abs(pr.y - (boss.y - 90)) < 95) {
          const beamCrit = Math.random() < 0.34;
          const beamDmg = Math.round(pr.damage * (beamCrit ? 1.55 : 1));
          damageBoss(beamDmg, beamCrit, pr.x, pr.y);
          hit = true;
        }
      } else if (!pr.fromPlayer && !player.dead && player.invulnTimer <= 0) {
        if (Math.abs(pr.x - player.x) < 28 && Math.abs(pr.y - (player.y - 34)) < 36) {
          player.hp = Math.max(0, player.hp - pr.damage);
          player.invulnTimer = 0.9;
          sound.playerHurt();
          spawnFloatingText(player.x, player.y - 78, `-${pr.damage}`, '#ff4769', 20);
          if (player.hp <= 0) {
            player.dead = true;
            player.deathTime = 0;
            player.tombstoneLanded = false;
            player.vy = 0;
            player.vx = 0;
            player.attackTimer = 0;
            resetHitCombo(false);
            if (dungeonBanner && bannerTitle && bannerBody && bannerPrimaryBtn) {
              bannerTitle.textContent = 'YOU WERE DEFEATED';
              bannerBody.textContent = 'A tombstone dropped! Respawn in Free Market and drink a potion or rest to recover.';
              bannerPrimaryBtn.textContent = 'Respawn in Free Market [R]';
              dungeonBanner.classList.add('visible');
            }
          }
          updateHudDom();
          hit = true;
        }
      }

      if (hit || pr.life <= 0 || pr.x < 0 || pr.x > WORLD_W) {
        projectiles.splice(i, 1);
      }
    }

    // Update Jeso Coins
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.life -= dt;
      c.vy += 1100 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.y >= GROUND_Y - 6) {
        c.y = GROUND_Y - 6;
        c.vy = Math.abs(c.vy) > 90 ? -c.vy * 0.42 : 0;
        c.vx *= 0.8;
      }
      if (!player.dead && Math.abs(player.x - c.x) < 42 && Math.abs(player.y - c.y) < 55) {
        player.jesos += c.value;
        sound.coin();
        spawnFloatingText(c.x, c.y - 24, `+${c.value.toLocaleString()} Jesos`, '#ffd15c', 15);
        coins.splice(i, 1);
        updateHudDom();
        continue;
      }
      if (c.life <= 0) coins.splice(i, 1);
    }

    // Update Particles & Floating Texts & Click Ripples
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 320 * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].life -= dt;
      if (ripples[i].life <= 0) ripples.splice(i, 1);
    }

    for (let i = attackVfxs.length - 1; i >= 0; i--) {
      const vfx = attackVfxs[i];
      if (vfx.delay && vfx.delay > 0) {
        vfx.delay = Math.max(0, vfx.delay - dt);
        continue;
      }
      vfx.life -= dt;
      if (vfx.life <= 0) attackVfxs.splice(i, 1);
    }

    updateCamera();
    positionJoyBubble();
  }

  function render() {
    ctx.clearRect(0, 0, cssW, cssH);

    ctx.save();
    const shakeX = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
    const shakeY = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
    ctx.scale(viewScale, viewScale);
    ctx.translate(-camX + shakeX, -camY + shakeY);

    if (scene === 'free_market') {
      drawFreeMarketBackground(ctx, WORLD_W, WORLD_H, GROUND_Y, fmPlatforms, time);
      drawAmbientAtmosphere(ctx, 'free_market', WORLD_W, GROUND_Y, time, 'back');
      for (const m of merchants) {
        drawMerchantStand(ctx, m, time, Boolean(m.isShop && isNearPotionShop()));
      }
      drawPortal(ctx, fmPortal, time, isNearPortal(fmPortal));
      for (const s of slimes) {
        drawSlime(ctx, s, time);
      }
    } else {
      drawDungeonBackground(ctx, WORLD_W, WORLD_H, GROUND_Y, dungeonPlatforms, time);
      drawAmbientAtmosphere(ctx, 'dungeon', WORLD_W, GROUND_Y, time, 'back');
      drawPortal(ctx, dungeonReturnPortal, time, isNearPortal(dungeonReturnPortal));
      drawBossMonster(ctx, boss, time, GROUND_Y);
    }

    // Ground click ripples
    for (const r of ripples) {
      const p = 1 - r.life / r.maxLife;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 209, 92, ${1 - p})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 10 + p * 24, 4 + p * 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Jeso coins
    for (const c of coins) {
      ctx.save();
      ctx.fillStyle = '#ffd15c';
      ctx.strokeStyle = '#996012';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff5c2';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('J', c.x, c.y + 3.5);
      ctx.restore();
    }

    // Joy Character
    drawJoyCharacter(ctx, player, time);

    // Projectiles (pixel-art Pink Star Beam wand-lance for Joy, dark orb for Boss)
    for (const pr of projectiles) {
      drawBeamProjectile(ctx, pr.x, pr.y, pr.vx, pr.radius, pr.fromPlayer, pr.color, time);
    }

    // Pixel-art Attack VFX (crescent slash waves, starburst impacts, Cash Flex Nova bursts)
    for (const vfx of attackVfxs) {
      drawAttackVfx(ctx, vfx);
    }

    // Particles
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }

    // Foreground ambient dust motes / dungeon embers for depth
    drawAmbientAtmosphere(ctx, scene, WORLD_W, GROUND_Y, time, 'front');

    // Floating Damage Skin / Loot Numbers
    for (const ft of floatingTexts) {
      drawFloatingNumber(ctx, ft);
    }

    ctx.restore();

    // Cash Flex Nova pink impact flash
    if (novaFlash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 150, 220, ${novaFlash * 0.34})`;
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.restore();
    }

    // Portal transition flash overlay
    if (warpFlash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 245, 252, ${warpFlash * 0.85})`;
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.restore();
    }
  }

  // Event Listeners — Keyboard
  const onKeyDown = (e: KeyboardEvent) => {
    sound.unlock();
    const code = e.code;
    if (code === 'Escape') {
      if (shopOpen) {
        closePotionShop();
        return;
      }
      if (inventoryOpen) {
        setInventoryOpen(false);
        return;
      }
    }

    if (shopOpen) return;

    if (
      [
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Space',
      ].includes(code)
    ) {
      e.preventDefault();
    }

    if (!keys[code]) {
      if (code === 'ArrowUp' || code === 'KeyW') {
        if (!tryEnterPortal()) {
          triggerJump();
        }
      } else if (code === 'KeyE' || code === 'Enter') {
        if (!tryEnterPortal() && isNearPotionShop()) {
          openPotionShop();
        }
      } else if (code === 'KeyI') {
        toggleInventory();
      } else if (code === 'Space' || code === 'AltLeft' || code === 'AltRight') {
        triggerJump();
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'ControlLeft' || code === 'ControlRight') {
        performAttack('slash');
      } else if (code === 'KeyX' || code === 'KeyK') {
        performAttack('beam');
      } else if (code === 'KeyC' || code === 'KeyL') {
        performAttack('nova');
      } else if (code === 'Digit1' || code === 'KeyH') {
        usePotion('hp');
      } else if (code === 'Digit2' || code === 'KeyM') {
        usePotion('mp');
      } else if (code === 'Digit3') {
        usePotion('elixir');
      } else if (code === 'KeyR') {
        handleRespawnOrNextBoss();
      } else if (code === 'BracketLeft') {
        cycleBossMonster(-1);
      } else if (code === 'BracketRight') {
        cycleBossMonster(1);
      }
    }
    keys[code] = true;
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keys[e.code] = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // Event Listeners — Canvas Click / Tap
  canvas.addEventListener('pointerdown', (e: PointerEvent) => {
    sound.unlock();
    if (player.dead) {
      handleRespawnOrNextBoss();
      return;
    }

    const pt = screenToWorld(e.clientX, e.clientY);
    ripples.push({ x: pt.x, y: Math.min(pt.y, GROUND_Y), life: 0.4, maxLife: 0.4 });

    // 1. Check Portal click
    const portal = getActivePortal();
    if (
      pt.x >= portal.x - 24 &&
      pt.x <= portal.x + portal.w + 24 &&
      pt.y >= portal.y - 36 &&
      pt.y <= portal.y + portal.h + 20
    ) {
      if (isNearPortal(portal)) {
        enterScene(portal.targetScene);
      } else {
        player.moveTargetX = portal.x + portal.w / 2;
        player.autoPortal = true;
        player.autoAttackBoss = false;
      }
      return;
    }

    // 2. Check Free Market Slimes & Merchant Stands
    if (scene === 'free_market') {
      for (const s of slimes) {
        if (Math.hypot(pt.x - s.x, pt.y - (s.y - 28)) < 40) {
          if (slimeMovementEnabled) {
            s.vy = -270;
            s.squash = -0.45;
          }
          s.heartTimer = 0.9;
          sound.slimeSquish();
          emitParticles(s.x, s.y - 16, 8, ['#ff85c0', '#fff5b8', '#ffffff'], 110);
          return;
        }
      }
      for (const m of merchants) {
        const r = getMerchantRect(m);
        if (pt.x >= r.x - 10 && pt.x <= r.x + r.w + 10 && pt.y >= r.y - 54 && pt.y <= r.y + r.h) {
          if (m.isShop) {
            openPotionShop();
            return;
          }
          sound.slimeSquish();
          const idx = merchantLineIdx[m.id] ?? 0;
          const line = m.lines[idx % m.lines.length];
          merchantLineIdx[m.id] = (idx + 1) % m.lines.length;
          showToast(line, 3.8);
          return;
        }
      }
    }

    // 3. Check Dungeon Boss click -> attack!
    if (scene === 'dungeon' && boss.state !== 'dead') {
      if (Math.abs(pt.x - boss.x) < 100 && Math.abs(pt.y - (boss.y - 90)) < 100) {
        player.facing = boss.x >= player.x ? 1 : -1;
        const dist = Math.abs(boss.x - player.x);
        if (dist < 135) {
          performAttack('slash');
        } else {
          // Walk in & slash, or fire Star Beam if far!
          if (player.mp >= 25) {
            performAttack('beam');
          } else {
            player.moveTargetX = boss.x - player.facing * 95;
            player.autoAttackBoss = true;
            player.autoPortal = false;
          }
        }
        return;
      }
    }

    // 4. Otherwise walk (and jump if clicking above ground) to clicked point
    player.moveTargetX = Math.max(40, Math.min(WORLD_W - 40, pt.x));
    player.autoPortal = false;
    player.autoAttackBoss = false;
    if (pt.y < player.y - 75 && player.grounded) {
      triggerJump();
    }
  });

  // Wire HUD Buttons
  document.getElementById('btn-slash')?.addEventListener('click', () => performAttack('slash'));
  document.getElementById('btn-beam')?.addEventListener('click', () => performAttack('beam'));
  document.getElementById('btn-nova')?.addEventListener('click', () => performAttack('nova'));
  document.getElementById('btn-hp')?.addEventListener('click', () => usePotion('hp'));
  document.getElementById('btn-mp')?.addEventListener('click', () => usePotion('mp'));
  btnElixir?.addEventListener('click', () => usePotion('elixir'));
  btnBag?.addEventListener('click', () => toggleInventory());
  shopCloseBtn?.addEventListener('click', () => closePotionShop());
  invCloseBtn?.addEventListener('click', () => setInventoryOpen(false));
  shopBackdrop?.addEventListener('click', (e) => {
    if (e.target === shopBackdrop) closePotionShop();
  });

  if (muteBtn) {
    muteBtn.textContent = sound.muted ? 'SOUND: OFF' : 'SOUND: ON';
    muteBtn.classList.toggle('is-muted', sound.muted);
    muteBtn.setAttribute('aria-pressed', String(!sound.muted));
  }
  muteBtn?.addEventListener('click', () => {
    const muted = sound.toggleMute();
    muteBtn.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
    muteBtn.classList.toggle('is-muted', muted);
    muteBtn.setAttribute('aria-pressed', String(!muted));
  });

  function syncSlimeToggleBtn() {
    if (!slimeToggleBtn) return;
    slimeToggleBtn.textContent = slimeMovementEnabled ? 'SLIMES: ON' : 'SLIMES: OFF';
    slimeToggleBtn.classList.toggle('is-off', !slimeMovementEnabled);
    slimeToggleBtn.setAttribute('aria-pressed', String(slimeMovementEnabled));
  }

  function setSlimeMovementEnabled(enabled: boolean) {
    slimeMovementEnabled = enabled;
    if (!slimeMovementEnabled) {
      for (const s of slimes) {
        s.vx = 0;
        if (s.y >= GROUND_Y) {
          s.y = GROUND_Y;
          s.vy = 0;
        }
      }
    } else {
      for (const s of slimes) {
        s.hopTimer = 0.35 + Math.random() * 0.9;
      }
    }
    syncSlimeToggleBtn();
  }

  syncSlimeToggleBtn();
  slimeToggleBtn?.addEventListener('click', () => {
    slimeAutoOffTimer = null;
    setSlimeMovementEnabled(!slimeMovementEnabled);
  });

  quickPortalBtn?.addEventListener('click', () => {
    sound.unlock();
    enterScene(scene === 'free_market' ? 'dungeon' : 'free_market');
  });

  bannerPrimaryBtn?.addEventListener('click', () => handleRespawnOrNextBoss());
  bannerReturnBtn?.addEventListener('click', () => enterScene('free_market'));
  bossPrevBtn?.addEventListener('click', () => cycleBossMonster(-1));
  bossNextBtn?.addEventListener('click', () => cycleBossMonster(1));

  // Mobile Touch Pad buttons
  const bindHold = (id: string, key: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sound.unlock();
      touchKeys[key] = true;
    });
    const end = () => {
      touchKeys[key] = false;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', end);
  };
  bindHold('pad-left', 'left');
  bindHold('pad-right', 'right');
  document.getElementById('pad-jump')?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.unlock();
    if (!tryEnterPortal()) triggerJump();
  });
  document.getElementById('pad-atk')?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    performAttack('slash');
  });

  // Resize listener
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  updateSceneDom();
  updateHudDom();

  // Fixed-timestep Game Loop + FPS Counter
  const FIXED_DT = 1 / 60;
  let accumulator = 0;
  let lastNow = performance.now();
  let fpsFrames = 0;
  let fpsLast = performance.now();

  function frame(now: number) {
    const delta = Math.min((now - lastNow) / 1000, 0.1);
    lastNow = now;
    accumulator += delta;

    while (accumulator >= FIXED_DT) {
      update(FIXED_DT);
      accumulator -= FIXED_DT;
    }

    render();

    fpsFrames++;
    if (now - fpsLast >= 600) {
      const fps = Math.round((fpsFrames * 1000) / (now - fpsLast));
      if (debugPill) {
        debugPill.textContent = `${fps} FPS · x:${Math.round(player.x)}`;
      }
      fpsFrames = 0;
      fpsLast = now;
    }

    requestAnimationFrame(frame);
  }

  // Deterministic QA Hooks for Playwright
  const w = window as unknown as {
    advanceTime: (ms: number) => void;
    render_game_to_text: () => string;
  };

  w.advanceTime = (ms: number) => {
    const steps = Math.max(1, Math.round(ms / (1000 / 60)));
    for (let i = 0; i < steps; i++) {
      update(FIXED_DT);
    }
    render();
  };

  w.render_game_to_text = () =>
    JSON.stringify({
      coordSystem: 'origin top-left, world 1280x720, ground y=585',
      scene,
      player: {
        x: Math.round(player.x),
        y: Math.round(player.y),
        vx: Math.round(player.vx),
        vy: Math.round(player.vy),
        facing: player.facing,
        grounded: player.grounded,
        hp: Math.ceil(player.hp),
        maxHp: player.maxHp,
        mp: Math.ceil(player.mp),
        level: player.level,
        jesos: player.jesos,
        kills: player.kills,
        dead: player.dead,
      },
      inventory: {
        total: potionInventory.length,
        max: MAX_POTIONS,
        counts: {
          red: countPotion('red'),
          blue: countPotion('blue'),
          ginger: countPotion('ginger'),
          elixir: countPotion('elixir'),
        },
        items: [...potionInventory],
      },
      shopOpen,
      inventoryOpen,
      regenTimer: +regenTimer.toFixed(2),
      slimeMovementEnabled,
      slimes:
        scene === 'free_market'
          ? slimes.map((s) => ({ color: s.color, x: Math.round(s.x), y: Math.round(s.y) }))
          : [],
      portal: {
        x: getActivePortal().x,
        y: getActivePortal().y,
        target: getActivePortal().targetScene,
        playerNear: isNearPortal(getActivePortal()),
      },
      boss:
        scene === 'dungeon'
          ? {
              kind: boss.kind,
              tier: boss.tier,
              name: boss.name,
              x: Math.round(boss.x),
              y: Math.round(boss.y),
              hp: Math.ceil(boss.hp),
              maxHp: boss.maxHp,
              state: boss.state,
            }
          : null,
      combo:
        scene === 'dungeon'
          ? {
              count: hitCombo,
              max: hitComboMax,
              timer: Number(hitComboTimer.toFixed(2)),
            }
          : null,
      bubbleVisible: scene === 'free_market',
    });

  requestAnimationFrame(frame);
}
