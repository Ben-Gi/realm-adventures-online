const fs = require('fs');
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

// ================= 1. FIVE CLASSES & TALENT TREES (BASIC / CORE / TACTICAL / ULTIMATE / PASSIVES) =================
const CLASSES = {
  assassin: {
    id: 'assassin', name: 'Assassin', icon: '🗡️', color: 0xef4444, range: 6.5,
    threatMultiplier: 1.0,
    baseLv1: { hp: 650, def: 28, atk: 85, pen: 22, crit: 30, hit: 45, eva: 25, critRes: 15, wound_control: 15, rapid_strike: 10, fierce_assault: 5, bastion: 0, tenacity: 0, taming: 5 },
    growth:  { hp: 310, def: 13, atk: 56, pen: 18, crit: 24, hit: 16, eva: 9,  critRes: 6,  wound_control: 7.5, rapid_strike: 4.5, fierce_assault: 2 },
    skills: [
      { id: 'basic',    tier: 'Basic Skills',    name: 'Bleed',       icon: '🩸', cdMs: 1100, baseCoeff: 1.35, perLvl: 0.08, type: 'damage' },
      { id: 'core',     tier: 'Core Skills',     name: 'Venomdance',  icon: '🔥', cdMs: 3800, baseCoeff: 2.15, perLvl: 0.14, type: 'damage' },
      { id: 'tactical', tier: 'Tactical Skills', name: 'Toxic Mist',  icon: '☠️', cdMs: 7200, baseCoeff: 2.75, perLvl: 0.18, aoe: true, type: 'damage' },
      { id: 'ultimate', tier: 'Ultimate Skills', name: 'Venom Waltz', icon: '🐍', cdMs: 12000, baseCoeff: 4.10, perLvl: 0.28, aoe: true, type: 'damage' }
    ],
    buffName: 'Shadow Instinct'
  },
  archer: {
    id: 'archer', name: 'Archer', icon: '🏹', color: 0x22c55e, range: 14.5,
    threatMultiplier: 1.0,
    baseLv1: { hp: 610, def: 25, atk: 82, pen: 25, crit: 35, hit: 50, eva: 22, critRes: 14, wound_control: 10, rapid_strike: 15, fierce_assault: 5, bastion: 0, tenacity: 0, taming: 5 },
    growth:  { hp: 290, def: 12, atk: 54, pen: 20, crit: 27, hit: 18, eva: 8,  critRes: 6,  wound_control: 4.5, rapid_strike: 7.5, fierce_assault: 2.5 },
    skills: [
      { id: 'basic',    tier: 'Basic Skills',    name: 'Piercing Arrow', icon: '🏹', cdMs: 1050, baseCoeff: 1.30, perLvl: 0.08, bonusPenPct: 0.2, type: 'damage' },
      { id: 'core',     tier: 'Core Skills',     name: 'Dual Warhawks',  icon: '🦅', cdMs: 4000, baseCoeff: 2.20, perLvl: 0.14, aoe: true, type: 'damage' },
      { id: 'tactical', tier: 'Tactical Skills', name: 'Stunning Hunt',  icon: '🎯', cdMs: 7500, baseCoeff: 2.85, perLvl: 0.18, guaranteedCrit: true, type: 'damage' },
      { id: 'ultimate', tier: 'Ultimate Skills', name: 'Starfall Volley',icon: '🌠', cdMs: 12500, baseCoeff: 4.20, perLvl: 0.28, aoe: true, type: 'damage' }
    ],
    buffName: 'Wind Focus'
  },
  mage: {
    id: 'mage', name: 'Mage', icon: '🔮', color: 0xa855f7, range: 14.0,
    threatMultiplier: 1.0,
    baseLv1: { hp: 580, def: 24, atk: 90, pen: 28, crit: 24, hit: 46, eva: 18, critRes: 15, wound_control: 5, rapid_strike: 10, fierce_assault: 16, bastion: 0, tenacity: 0, taming: 5 },
    growth:  { hp: 275, def: 11, atk: 60, pen: 22, crit: 19, hit: 16, eva: 7,  critRes: 6,  wound_control: 3,   rapid_strike: 4,   fierce_assault: 8 },
    skills: [
      { id: 'basic',    tier: 'Basic Skills',    name: 'Arcane Bolt',      icon: '🔮', cdMs: 1150, baseCoeff: 1.38, perLvl: 0.08, type: 'damage' },
      { id: 'core',     tier: 'Core Skills',     name: 'Flame Surge',      icon: '🔥', cdMs: 4100, baseCoeff: 2.25, perLvl: 0.15, aoe: true, type: 'damage' },
      { id: 'tactical', tier: 'Tactical Skills', name: 'Gravity Collapse', icon: '🪐', cdMs: 7800, baseCoeff: 2.95, perLvl: 0.19, aoe: true, type: 'damage' },
      { id: 'ultimate', tier: 'Ultimate Skills', name: 'Astral Cataclysm', icon: '☄️', cdMs: 13000, baseCoeff: 4.50, perLvl: 0.30, aoe: true, type: 'damage' }
    ],
    buffName: 'Arcane Surge'
  },
  priest: {
    id: 'priest', name: 'Priest', icon: '✨', color: 0xfacc15, range: 13.5,
    threatMultiplier: 0.7,
    baseLv1: { hp: 740, def: 34, atk: 70, pen: 16, crit: 22, hit: 45, eva: 20, critRes: 22, wound_control: 5, rapid_strike: 10, fierce_assault: 5, bastion: 8, tenacity: 8, taming: 15 },
    growth:  { hp: 365, def: 17, atk: 45, pen: 12, crit: 17, hit: 15, eva: 8,  critRes: 10, taming: 7, tenacity: 4, bastion: 3.5, rapid_strike: 3.5 },
    skills: [
      { id: 'basic',    tier: 'Basic Skills',    name: 'Radiant Smite',    icon: '☀️', cdMs: 1150, baseCoeff: 1.32, perLvl: 0.08, type: 'damage' },
      { id: 'core',     tier: 'Core Skills',     name: 'Holy Mend',        icon: '💚', cdMs: 4400, baseCoeff: 2.10, perLvl: 0.14, type: 'heal' },
      { id: 'tactical', tier: 'Tactical Skills', name: 'Judgment Halo',    icon: '✨', cdMs: 7200, baseCoeff: 2.55, perLvl: 0.16, aoe: true, type: 'damage' },
      { id: 'ultimate', tier: 'Ultimate Skills', name: 'Divine Sanctuary', icon: '👼', cdMs: 12000, baseCoeff: 3.40, perLvl: 0.22, aoe: true, type: 'damage_heal' }
    ],
    buffName: 'Sacred Grace'
  },
  tank: {
    id: 'tank', name: 'Warrior', icon: '🛡️', color: 0x38bdf8, range: 6.5,
    threatMultiplier: 4.0,
    baseLv1: { hp: 980, def: 48, atk: 64, pen: 15, crit: 18, hit: 44, eva: 18, critRes: 28, wound_control: 5, rapid_strike: 5, fierce_assault: 5, bastion: 14, tenacity: 14, taming: 5 },
    growth:  { hp: 510, def: 26, atk: 40, pen: 11, crit: 13, hit: 15, eva: 7,  critRes: 13, bastion: 7, tenacity: 7, wound_control: 2.5 },
    skills: [
      { id: 'basic',    tier: 'Basic Skills',    name: 'Shield Cleave', icon: '⚔️', cdMs: 1200, baseCoeff: 1.32, perLvl: 0.08, threatBonus: 1500, type: 'damage' },
      { id: 'core',     tier: 'Core Skills',     name: 'Iron Bastion',  icon: '🛡️', cdMs: 6000, baseCoeff: 0.24, perLvl: 0.02, type: 'shield' },
      { id: 'tactical', tier: 'Tactical Skills', name: 'Warbreaker',    icon: '⚡', cdMs: 7500, baseCoeff: 2.55, perLvl: 0.17, aoe: true, type: 'damage' },
      { id: 'ultimate', tier: 'Ultimate Skills', name: 'Earth Shatter', icon: '🌋', cdMs: 12500, baseCoeff: 3.90, perLvl: 0.25, aoe: true, type: 'damage' }
    ],
    buffName: 'Titan Aegis'
  }
};

// 10 PAPERDOLL GEAR SLOTS (5 Left + 5 Right around Chibi Hero, matching 00:10 in video!)
const GEAR_SLOTS = [
  'weapon', 'helmet', 'armor', 'cloak', 'bracer',
  'offhand', 'necklace', 'ring', 'belt', 'boots'
];

const SLOT_ICONS = {
  weapon: '🗡️', helmet: '🪖', armor: '🥋', cloak: '🧣', bracer: '🧤',
  offhand: '🛡️', necklace: '📿', ring: '💍', belt: '🎗️', boots: '🥾'
};

// TIERED OPEN-WORLD ZONES (Lv.1 -> Lv.90 Progression)
const ZONES = [
  { id: 'z1', name: 'Emerald Plains I',  minLv: 1,  maxLv: 15, cx: 0,   cz: 52,  color: 0x3f6a34 },
  { id: 'z2', name: 'Canyon Ruins II',   minLv: 15, maxLv: 35, cx: -48, cz: 10,  color: 0x7c5836 },
  { id: 'z3', name: 'Lygoscape III',     minLv: 35, maxLv: 60, cx: 48,  cz: 8,   color: 0x6b4c35 },
  { id: 'z4', name: 'Doomcape IV',       minLv: 60, maxLv: 90, cx: 0,   cz: -52, color: 0x4d3427 }
];

// LEVEL-GATED DUNGEONS (SOLO, 3-MAN, 5-MAN ABYSS)
const DUNGEON_TIERS = [
  { id: 'd_lv1',  minLv: 1,  bossLv: 5,  name: 'Goblin Burrow',       icon: '👺' },
  { id: 'd_lv15', minLv: 12, bossLv: 18, name: 'Sunken Catacombs',    icon: '💀' },
  { id: 'd_lv30', minLv: 28, bossLv: 35, name: 'Serpent Altar',       icon: '🐍' },
  { id: 'd_lv50', minLv: 48, bossLv: 55, name: 'Lygoscape Fortress',  icon: '🤖' },
  { id: 'd_lv70', minLv: 68, bossLv: 74, name: 'Abyss (Lv.70 T2)',    icon: '🐉' },
  { id: 'd_lv85', minLv: 80, bossLv: 88, name: 'Dragon Nest Citadel', icon: '👑' }
];

// ================= 2. PROGRESSION & MULTI-LAYER COMBAT MATH =================
function expNeededForLevel(lv) {
  return Math.round(90 * Math.pow(lv, 1.55));
}

function getMasteryBuckets(points) {
  return Math.floor(Math.max(0, Number(points) || 0) / 30);
}

function computePlayerStats(p) {
  const cls = CLASSES[p.classId] || CLASSES.assassin;
  const lv = Math.max(1, p.level);
  const st = { threatMultiplier: cls.threatMultiplier };

  for (const [k, baseVal] of Object.entries(cls.baseLv1)) {
    const gr = cls.growth[k] || 0;
    st[k] = Number((baseVal + (lv - 1) * gr).toFixed(1));
  }

  // Passive Talents (+4% ATK/HP per passive rank)
  const pAtkRank = (p.talents?.passive1 || 0) + (p.talents?.passive2 || 0);
  const passiveMult = 1 + pAtkRank * 0.04;

  // Add Equipped 10-Slot Gear + Enchantment Levels
  for (const [slot, item] of Object.entries(p.equipped || {})) {
    if (!item) continue;
    const enchMult = 1 + ((p.enchants?.[slot] || 0) * 0.05);
    for (const [k, v] of Object.entries(item.baseStats || {})) {
      st[k] = (st[k] || 0) + Math.round(v * enchMult);
    }
    for (const line of item.rolledLines || []) {
      st[line.stat] = Number(((st[line.stat] || 0) + line.total).toFixed(1));
    }
  }

  st.atk = Math.round(st.atk * passiveMult * (p.buffUntil && Date.now() < p.buffUntil ? 1.18 : 1));
  st.hp = Math.round(st.hp * passiveMult);
  st.def = Math.round(st.def);
  st.pen = Math.round(st.pen);
  st.crit = Math.round(st.crit);
  return st;
}

function computeCombatPower(st) {
  return Math.round(
    st.atk * 18 + st.pen * 12 + st.crit * 12 + st.hp * 1.3 + st.def * 9 +
    ((st.wound_control || 0) + (st.rapid_strike || 0) + (st.fierce_assault || 0)) * 95
  );
}

function calculateHit(attackerStats, defender, skillCoeff, bonusPenPct = 0, guaranteedCrit = false) {
  const effectivePen = (attackerStats.pen || 0) * (1 + bonusPenPct);
  const residualDef = Math.max(0, (defender.def || 0) - effectivePen);
  const scaleK = 400 + (defender.level || 1) * 75;
  const armorFactor = scaleK / (scaleK + residualDef);

  const netHit = Math.max(0, (attackerStats.hit || 50) - (defender.eva || 0) * 0.5);
  const hitChance = Math.min(1.0, 0.82 + netHit / (netHit + 800));
  if (!defender.isNonAttackingBoss && Math.random() > hitChance) {
    return { amount: 0, isCrit: false, isMiss: true };
  }

  const netCrit = Math.max(0, (attackerStats.crit || 0) - (defender.critRes || 0) * 0.45);
  const critChance = guaranteedCrit ? 1.0 : Math.min(0.95, 0.10 + netCrit / (netCrit + 450 + (defender.level || 1) * 38));
  const isCrit = Math.random() < critChance;
  const critMult = isCrit ? 1.75 : 1.0;

  const offBuckets =
    getMasteryBuckets(attackerStats.wound_control) +
    getMasteryBuckets(attackerStats.rapid_strike) +
    getMasteryBuckets(attackerStats.fierce_assault);
  const masteryLayer = 1 + offBuckets * 0.01;

  // Scales smoothly from ~180 dmg at Lv.1 up to 4,073,734+ crits at Lv.85!
  const lvScale = 1 + Math.pow(Math.max(1, attackerStats._lv || 1), 1.45) * 0.12;
  const raw = attackerStats.atk * armorFactor * critMult * masteryLayer * skillCoeff * lvScale;
  return { amount: Math.max(1, Math.round(raw)), isCrit, isMiss: false };
}

// ================= 3. LEVEL-SCALED GEAR GENERATOR (LV.1 WORN -> LV.90 MYTHIC) =================
const RARITIES = [
  { id: 'common',    name: 'Common',    color: '#94a3b8', bg: '#475569', stars: 1, mult: 0.75, lines: 0 },
  { id: 'rare',      name: 'Rare',      color: '#38bdf8', bg: '#0284c7', stars: 2, mult: 1.00, lines: 1 },
  { id: 'epic',      name: 'Epic',      color: '#a855f7', bg: '#7e22ce', stars: 3, mult: 1.32, lines: 1 },
  { id: 'legendary', name: 'Legendary', color: '#f59e0b', bg: '#d97706', stars: 4, mult: 1.72, lines: 2 },
  { id: 'mythic',    name: 'Mythic',    color: '#ef4444', bg: '#dc2626', stars: 5, mult: 2.25, lines: 2 }
];
const MASTERY_POOL = ['wound_control', 'rapid_strike', 'fierce_assault', 'tenacity', 'bastion', 'taming'];

function rollGearItem(itemLv, sourceType = 'mob', forceSlot = null, forceRarityId = null) {
  const lv = Math.max(1, Math.round(itemLv));
  let rarity = RARITIES[0];

  if (forceRarityId) {
    rarity = RARITIES.find(r => r.id === forceRarityId) || RARITIES[0];
  } else {
    const r = Math.random() * 100;
    if (sourceType === 'chief') {
      rarity = r < 24 ? RARITIES[4] : r < 62 ? RARITIES[3] : RARITIES[2];
    } else if (sourceType === 'elite') {
      rarity = r < 10 ? RARITIES[4] : r < 36 ? RARITIES[3] : r < 75 ? RARITIES[2] : RARITIES[1];
    } else {
      // Field mob grind
      rarity = r < 2 ? RARITIES[3] : r < 15 ? RARITIES[2] : r < 52 ? RARITIES[1] : RARITIES[0];
    }
  }

  const slot = forceSlot || GEAR_SLOTS[Math.floor(Math.random() * GEAR_SLOTS.length)];
  const scale = (14 + Math.pow(lv, 1.32) * 8.5) * rarity.mult;
  const baseStats = {};

  if (slot === 'weapon' || slot === 'offhand') {
    baseStats.atk = Math.round(scale * (slot === 'weapon' ? 1.35 : 0.85));
    baseStats.crit = Math.round(scale * 0.48);
    baseStats.pen = Math.round(scale * 0.42);
  } else if (slot === 'ring' || slot === 'necklace' || slot === 'bracer') {
    baseStats.atk = Math.round(scale * 0.72);
    baseStats.crit = Math.round(scale * 0.55);
    baseStats.hit = Math.round(scale * 0.40);
  } else {
    baseStats.hp = Math.round(scale * 6.8);
    baseStats.def = Math.round(scale * 0.58);
    baseStats.atk = Math.round(scale * 0.30);
  }

  const rolledLines = [];
  for (let i = 0; i < rarity.lines; i++) {
    const stat = MASTERY_POOL[Math.floor(Math.random() * MASTERY_POOL.length)];
    const base = Math.max(4, Math.round((4 + lv * 1.15) * (rarity.mult / 1.4)));
    const bonus = Number((base * 0.7).toFixed(1));
    rolledLines.push({ stat, base, bonus, total: Number((base + bonus).toFixed(1)) });
  }

  const prefixes = { common: 'Worn', rare: ' Vanguard', epic: 'Shadow', legendary: 'Draconic', mythic: 'Polydrake' };
  return {
    id: 'g_' + Math.random().toString(36).slice(2, 10),
    slot,
    icon: SLOT_ICONS[slot] || '⚔️',
    level: lv,
    rarity: rarity.id,
    rarityName: rarity.name,
    color: rarity.color,
    bg: rarity.bg,
    stars: rarity.stars,
    name: `${prefixes[rarity.id]} ${slot.charAt(0).toUpperCase() + slot.slice(1)}`,
    baseStats,
    rolledLines
  };
}

function rerollGearLines(item) {
  const rarity = RARITIES.find(r => r.id === item.rarity) || RARITIES[2];
  const count = Math.max(1, rarity.lines);
  item.rolledLines = [];
  for (let i = 0; i < count; i++) {
    const stat = MASTERY_POOL[Math.floor(Math.random() * MASTERY_POOL.length)];
    const base = Math.max(5, Math.round((4 + item.level * 1.15) * (rarity.mult / 1.4)));
    const bonus = Number((base * 0.7).toFixed(1));
    item.rolledLines.push({ stat, base, bonus, total: Number((base + bonus).toFixed(1)) });
  }
}

// ================= 4. WORLD MOBS & NAMED BOSSES (TRACKABLE LIKE VIDEO 00:02 & 00:18) =================
const BOSS_TEMPLATES = [
  { id: 'b_slimeking',  kind: 'chief', name: 'Emerald Slime Chief',      level: 8,  bars: 12, x: 14,  z: 42,  dropsText: 'Lv.5 to 10: Weapon, Boots',     respawnSec: 25 },
  { id: 'b_brood',      kind: 'elite', name: 'Broodmother',              level: 22, bars: 18, x: -45, z: 22,  dropsText: 'Lv.18 to 26: Helmet, Armor',    respawnSec: 30 },
  { id: 'b_spellbound', kind: 'elite', name: 'Spellbound',               level: 42, bars: 25, x: 46,  z: 20,  dropsText: 'Lv.38 to 48: Ring, Necklace',   respawnSec: 35 },
  { id: 'b_feimech',    kind: 'elite', name: 'Fei Mech',                 level: 62, bars: 32, x: 35,  z: -28, dropsText: 'Lv.58 to 68: Weapon, Cloak',    respawnSec: 40 },
  { id: 'b_polydrake',  kind: 'chief', name: 'Darkside Polydrake Chief', level: 80, bars: 42, x: 0,   z: -56, dropsText: 'Lv.75 to 88: Mythic Polydrake', respawnSec: 45 }
];

const worldBosses = new Map();
const fieldMobs = new Map();
const redTelegraphs = [];

function createBossFromTpl(tpl) {
  const maxHp = Math.round(1800 * Math.pow(tpl.level, 2.18) * (tpl.kind === 'chief' ? 2.1 : 1.0));
  return {
    ...tpl,
    homeX: tpl.x, homeZ: tpl.z, rotY: 0,
    hp: maxHp, maxHp,
    def: Math.round(25 + tpl.level * 26),
    atk: Math.round(35 + Math.pow(tpl.level, 1.36) * 6.5),
    alive: true, respawnAt: 0,
    nextAoeAt: Date.now() + 4500,
    startedAt: 0,
    damageTable: new Map()
  };
}

for (const tpl of BOSS_TEMPLATES) {
  worldBosses.set(tpl.id, createBossFromTpl(tpl));
}

// Spawn 28 level-tiered Field Mobs across the 4 zones for Lv.1 -> Lv.85 grinding!
const MOB_NAMES = [
  ['Forest Sprout', 'Wild Boarling'],
  ['Canyon Scorpion', 'Ruin Skeleton'],
  ['Windsoul', 'Ice Bear'],
  ['Flesh Golem', 'Infernal Imp']
];

let mobCounter = 1;
ZONES.forEach((z, zIdx) => {
  for (let i = 0; i < 7; i++) {
    const id = 'mob_' + (mobCounter++);
    const lv = Math.round(z.minLv + ((z.maxLv - z.minLv) * (i / 6)));
    const ang = (i / 7) * Math.PI * 2;
    const rad = 10 + (i % 3) * 6;
    const mx = Math.max(-82, Math.min(82, z.cx + Math.cos(ang) * rad));
    const mz = Math.max(-82, Math.min(82, z.cz + Math.sin(ang) * rad));
    const maxHp = Math.round(340 * Math.pow(lv, 1.82));
    fieldMobs.set(id, {
      id,
      name: MOB_NAMES[zIdx][i % 2],
      level: lv,
      x: mx, z: mz, homeX: mx, homeZ: mz, rotY: 0,
      hp: maxHp, maxHp,
      def: Math.round(12 + lv * 16),
      atk: Math.round(16 + Math.pow(lv, 1.28) * 3.8),
      alive: true,
      respawnAt: 0,
      nextHitAt: 0
    });
  }
});

// ================= 5. EXPRESS + SOCKET.IO AUTHORITATIVE SERVER =================
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const PORT = process.env.PORT || 3000;
const rootDir = path.join(__dirname, '..');

app.use(express.static(path.join(rootDir, 'public')));
app.use(express.static(rootDir));
app.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));
app.get('*', (_req, res) => {
  const candidates = [path.join(rootDir, 'public', 'index.html'), path.join(rootDir, 'index.html')];
  for (const c of candidates) if (fs.existsSync(c)) return res.sendFile(c);
  return res.status(404).send('index.html missing');
});

const players = new Map();
const leagues = new Map();
const activeInstances = new Map();
const chatHistory = [
  { channel: 'SYSTEM', sender: 'System', tag: '', text: 'Welcome! You start at Lv.1 in Emerald Plains I with basic starter gear. Farm mobs & bosses to level up and loot gear!', ts: Date.now() }
];

leagues.set('lg_nemesis', { id: 'lg_nemesis', name: 'Nemesis', tag: 'NS', members: new Set(), bossDamage: new Map(), warScore: 0 });
leagues.set('lg_freedom', { id: 'lg_freedom', name: 'Freedom', tag: 'FRD', members: new Set(), bossDamage: new Map(), warScore: 0 });

function pushChat(msg) {
  chatHistory.push(msg);
  if (chatHistory.length > 50) chatHistory.shift();
  io.emit('chat:message', msg);
}

function grantExpAndDrops(player, expGain, goldGain, dropSourceLvl, dropType) {
  player.exp += expGain;
  player.gold += goldGain;
  let leveledUp = false;

  while (player.level < 100 && player.exp >= expNeededForLevel(player.level)) {
    player.exp -= expNeededForLevel(player.level);
    player.level += 1;
    player.talentPoints += 2;
    leveledUp = true;
  }

  let droppedItem = null;
  const dropChance = dropType === 'chief' ? 1.0 : dropType === 'elite' ? 0.90 : 0.42;
  if (Math.random() < dropChance && player.inventory.length < 300) {
    droppedItem = rollGearItem(dropSourceLvl, dropType);
    player.inventory.unshift(droppedItem);
  }

  if (leveledUp) {
    const st = computePlayerStats(player);
    player.curHp = st.hp;
    player.maxHp = st.hp;
  }
  return { leveledUp, droppedItem };
}

function serializePlayer(p) {
  const stats = computePlayerStats(p);
  stats._lv = p.level;
  const lg = leagues.get(p.leagueId);
  return {
    id: p.id,
    nickname: p.nickname,
    classId: p.classId,
    className: CLASSES[p.classId].name,
    icon: CLASSES[p.classId].icon,
    buffName: CLASSES[p.classId].buffName,
    skills: CLASSES[p.classId].skills,
    level: p.level,
    exp: p.exp,
    expMax: expNeededForLevel(p.level),
    gold: p.gold,
    rerollStones: p.rerollStones,
    enhanceDust: p.enhanceDust,
    talentPoints: p.talentPoints,
    talents: p.talents,
    enchants: p.enchants,
    leagueId: p.leagueId,
    leagueName: lg ? lg.name : 'None',
    leagueTag: lg ? lg.tag : '',
    elo: p.elo,
    x: p.x,
    z: p.z,
    curHp: p.curHp,
    maxHp: stats.hp,
    cp: computeCombatPower(stats),
    stats,
    buckets: {
      wc: getMasteryBuckets(stats.wound_control),
      rs: getMasteryBuckets(stats.rapid_strike),
      fa: getMasteryBuckets(stats.fierce_assault)
    },
    equipped: p.equipped,
    inventory: p.inventory
  };
}

// ================= 10Hz 3D WORLD & MOB/BOSS AI LOOP =================
setInterval(() => {
  const now = Date.now();

  // 1. Player Regen & Revive
  for (const p of players.values()) {
    const st = computePlayerStats(p);
    p.maxHp = st.hp;
    if (p.deadUntil && now >= p.deadUntil) {
      p.deadUntil = 0;
      p.curHp = st.hp;
      p.x = 0; p.z = 54; // Respawn safely at Lv.1 Emerald Camp
      io.to(p.id).emit('player:revived', { x: p.x, z: p.z });
    } else if (!p.deadUntil && p.curHp < st.hp) {
      p.curHp = Math.min(st.hp, p.curHp + Math.max(5, Math.round(st.hp * 0.015)));
    }
  }

  // 2. Red Ground AoE Detonations
  for (let i = redTelegraphs.length - 1; i >= 0; i--) {
    const tg = redTelegraphs[i];
    if (now >= tg.explodeAt) {
      io.emit('world:aoeExplode', { id: tg.id, x: tg.x, z: tg.z });
      for (const p of players.values()) {
        if (p.deadUntil || p.currentBattleId) continue;
        if (Math.hypot(p.x - tg.x, p.z - tg.z) <= tg.radius) {
          const st = computePlayerStats(p);
          let dmg = Math.round(tg.damage * (600 / (600 + st.def)));
          if (p.shield > 0) {
            const abs = Math.min(p.shield, dmg);
            p.shield -= abs; dmg -= abs;
          }
          p.curHp = Math.max(0, p.curHp - dmg);
          io.emit('world:hitFX', { targetType: 'player', x: p.x, z: p.z, amount: dmg, isCrit: true });
          if (p.curHp <= 0) {
            p.deadUntil = now + 8000;
            io.to(p.id).emit('player:died', { killer: tg.bossName, sec: 8 });
          }
        }
      }
      redTelegraphs.splice(i, 1);
    }
  }

  // 3. Field Mobs Respawn & Melee Counter-Attacks
  for (const mob of fieldMobs.values()) {
    if (!mob.alive) {
      if (now >= mob.respawnAt) {
        mob.alive = true;
        mob.hp = mob.maxHp;
        mob.x = mob.homeX; mob.z = mob.homeZ;
      }
      continue;
    }
    if (mob.hp < mob.maxHp && now >= mob.nextHitAt) {
      // Attack closest attacker within 7m
      for (const p of players.values()) {
        if (p.deadUntil || p.currentBattleId) continue;
        if (Math.hypot(p.x - mob.x, p.z - mob.z) <= 7.5) {
          mob.nextHitAt = now + 2200;
          const st = computePlayerStats(p);
          const dmg = Math.max(1, Math.round(mob.atk * (450 / (450 + st.def))));
          p.curHp = Math.max(0, p.curHp - dmg);
          if (p.curHp <= 0) {
            p.deadUntil = now + 8000;
            io.to(p.id).emit('player:died', { killer: `Lv.${mob.level} ${mob.name}`, sec: 8 });
          }
          break;
        }
      }
    }
  }

  // 4. World Bosses & Rare Elites AI + Respawn Countdown
  for (const wb of worldBosses.values()) {
    if (!wb.alive) {
      if (now >= wb.respawnAt) {
        const tpl = BOSS_TEMPLATES.find(t => t.id === wb.id);
        worldBosses.set(wb.id, createBossFromTpl(tpl));
        pushChat({ channel: 'SYSTEM', sender: 'System', tag: 'BOSS', text: `🔥 [Lv.${tpl.level} ${tpl.name}] has refreshed! Tap it on the top-left tracker to hunt!`, ts: now });
      }
      continue;
    }

    let nearest = null;
    let bestD = Infinity;
    for (const p of players.values()) {
      if (p.deadUntil || p.currentBattleId) continue;
      const d = Math.hypot(p.x - wb.x, p.z - wb.z);
      if (d < 22 && d < bestD) { nearest = p; bestD = d; }
    }

    if (nearest) {
      if (!wb.startedAt) wb.startedAt = now;
      const dx = nearest.x - wb.x;
      const dz = nearest.z - wb.z;
      wb.rotY = Math.atan2(dx, dz);
      if (bestD > 5 && Math.hypot(wb.x - wb.homeX, wb.z - wb.homeZ) < 24) {
        wb.x += (dx / bestD) * 0.32;
        wb.z += (dz / bestD) * 0.32;
      }
      if (now >= wb.nextAoeAt) {
        wb.nextAoeAt = now + 4800;
        const tg = {
          id: 'aoe_' + Math.random().toString(36).slice(2, 8),
          bossName: wb.name, x: nearest.x, z: nearest.z,
          radius: wb.kind === 'chief' ? 9.5 : 7.0,
          durationMs: 2100, explodeAt: now + 2100,
          damage: wb.atk * 2.4
        };
        redTelegraphs.push(tg);
        io.emit('world:aoeTelegraph', tg);
      }
    }
  }

  // 5. Broadcast World Snapshot
  const snapPlayers = [];
  for (const p of players.values()) {
    const lg = leagues.get(p.leagueId);
    snapPlayers.push({
      id: p.id, nickname: p.nickname, level: p.level, classId: p.classId,
      leagueName: lg ? lg.name : '', tag: lg ? lg.tag : '',
      x: Number(p.x.toFixed(2)), z: Number(p.z.toFixed(2)), rotY: Number((p.rotY || 0).toFixed(2)),
      curHp: p.curHp, maxHp: p.maxHp || 650, dead: Boolean(p.deadUntil && now < p.deadUntil)
    });
  }

  const snapBosses = [];
  for (const wb of worldBosses.values()) {
    const dur = wb.startedAt ? Math.max(1, (now - wb.startedAt) / 1000) : 1;
    const dpsBoard = Array.from(wb.damageTable.values())
      .sort((a, b) => b.damage - a.damage)
      .slice(0, 4)
      .map(r => ({ nickname: r.nickname, dps: Math.round(r.damage / dur) }));
    snapBosses.push({
      id: wb.id, kind: wb.kind, name: wb.name, level: wb.level,
      x: Number(wb.x.toFixed(2)), z: Number(wb.z.toFixed(2)), rotY: Number((wb.rotY || 0).toFixed(2)),
      hp: wb.hp, maxHp: wb.maxHp, bars: wb.bars, dropsText: wb.dropsText,
      alive: wb.alive, respawnLeft: wb.alive ? 0 : Math.max(0, Math.ceil((wb.respawnAt - now) / 1000)),
      durationSec: wb.startedAt ? Math.floor((now - wb.startedAt) / 1000) : 0,
      dpsBoard
    });
  }

  const snapMobs = [];
  for (const m of fieldMobs.values()) {
    if (!m.alive) continue;
    snapMobs.push({
      id: m.id, name: m.name, level: m.level,
      x: Number(m.x.toFixed(1)), z: Number(m.z.toFixed(1)),
      hp: m.hp, maxHp: m.maxHp
    });
  }

  io.emit('world:snapshot', { players: snapPlayers, bosses: snapBosses, mobs: snapMobs });
}, 110);

// ================= 6. INSTANCED DUNGEONS (SOLO/3/5), ARENAS (1v1/3v3/5v5) & LEAGUES =================
setInterval(() => {
  const now = Date.now();
  for (const [id, inst] of activeInstances.entries()) {
    const host = players.get(inst.hostId);
    if (!host) { activeInstances.delete(id); continue; }

    const elapsed = now - inst.startedAt;
    const st = computePlayerStats(host);
    st._lv = host.level;

    // Party damage tick
    const partyMult = inst.partySize === 5 ? 3.6 : inst.partySize === 3 ? 2.2 : 1.0;
    const hit = calculateHit(st, inst.enemy, 2.2 * partyMult);
    inst.enemy.hp = Math.max(0, inst.enemy.hp - hit.amount);
    inst.totalDamage += hit.amount;
    inst.logs.unshift(`${CLASSES[host.classId].icon} Party dealt ${hit.amount.toLocaleString()}${hit.isCrit ? ' 💥CRIT!' : ''} to ${inst.enemy.name}`);
    inst.logs = inst.logs.slice(0, 7);

    // Boss counter-hit unless Non-Attacking League Boss
    if (!inst.isLeagueBoss && inst.enemy.hp > 0) {
      const incoming = Math.max(1, Math.round(inst.enemy.atk * (500 / (500 + st.def))));
      inst.partyHp = Math.max(0, inst.partyHp - incoming);
    }

    if (inst.enemy.hp <= 0 || inst.partyHp <= 0 || elapsed >= inst.maxMs) {
      host.currentBattleId = null;
      const won = inst.partyHp > 0 && (inst.enemy.hp <= 0 || inst.isLeagueBoss);
      let msg = '';
      if (inst.isLeagueBoss) {
        const lg = leagues.get(host.leagueId);
        if (lg) {
          const prev = lg.bossDamage.get(host.nickname) || 0;
          if (inst.totalDamage > prev) lg.bossDamage.set(host.nickname, inst.totalDamage);
        }
        host.rerollStones += 3;
        msg = `League Boss Parse: ${inst.totalDamage.toLocaleString()} DMG (+3 Stones)`;
      } else if (won) {
        if (inst.isArena) {
          host.elo[inst.arenaKey] += 25;
          host.gold += 250 * Math.max(1, Math.floor(host.level / 5));
          msg = `Won ${inst.title}! +25 ELO!`;
        } else if (inst.isLeagueWar) {
          const lg = leagues.get(host.leagueId);
          if (lg) lg.warScore += 100;
          const drop = rollGearItem(host.level + 2, 'chief');
          host.inventory.unshift(drop);
          msg = `League War Victory! +100 War Score & [${drop.name} Lv.${drop.level}]!`;
        } else {
          const expGain = Math.round(expNeededForLevel(inst.reqBossLv) * (inst.partySize === 5 ? 0.85 : 0.55));
          const res = grantExpAndDrops(host, expGain, inst.reqBossLv * 45, inst.reqBossLv, inst.partySize >= 3 ? 'chief' : 'elite');
          host.rerollStones += 2;
          msg = `Cleared ${inst.title}! +${expGain} EXP${res.droppedItem ? ` & Looted [${res.droppedItem.name} Lv.${res.droppedItem.level}]` : ''}!`;
        }
      } else {
        msg = `Defeated in ${inst.title}! Farm lower-level mobs/gear & upgrade Talents first!`;
      }
      io.to(host.id).emit('instance:end', { won, msg, player: serializePlayer(host) });
      broadcastDirectory();
      activeInstances.delete(id);
      continue;
    }

    io.to(host.id).emit('instance:tick', {
      title: inst.title,
      partyPct: Math.round((inst.partyHp / inst.partyMaxHp) * 100),
      enemyName: inst.enemy.name,
      enemyPct: Math.round((inst.enemy.hp / inst.enemy.maxHp) * 100),
      timeLeft: Math.ceil((inst.maxMs - elapsed) / 1000),
      logs: inst.logs
    });
  }
}, 600);

function broadcastDirectory() {
  const leagueList = Array.from(leagues.values()).map(l => ({
    id: l.id, name: l.name, tag: l.tag, memberCount: l.members.size, warScore: l.warScore,
    bossBoard: Array.from(l.bossDamage.entries()).map(([nickname, damage]) => ({ nickname, damage })).sort((a, b) => b.damage - a.damage).slice(0, 3)
  }));
  io.emit('world:directory', { leagues: leagueList, dungeons: DUNGEON_TIERS });
}

// ================= 7. SOCKET HANDLERS =================
io.on('connection', (socket) => {
  socket.on('player:join', ({ nickname, classId, savedState }) => {
    const cleanNick = String(nickname || 'Adventurer').trim().slice(0, 16);
    const validClass = CLASSES[classId] ? classId : 'assassin';

    // TRUE LEVEL 1 START WITH ONLY 1 WORN BASIC WEAPON! (Or restore saved browser progress if returning)
    const emptySlots = {};
    for (const s of GEAR_SLOTS) emptySlots[s] = null;
    emptySlots.weapon = rollGearItem(1, 'mob', 'weapon', 'common');

    const player = {
      id: socket.id,
      nickname: cleanNick,
      classId: savedState?.classId && CLASSES[savedState.classId] ? savedState.classId : validClass,
      level: savedState?.level ? Math.min(100, Math.max(1, Number(savedState.level))) : 1,
      exp: savedState?.exp ? Math.max(0, Number(savedState.exp)) : 0,
      gold: savedState?.gold ?? 100,
      rerollStones: savedState?.rerollStones ?? 2,
      enhanceDust: savedState?.enhanceDust ?? 10,
      talentPoints: savedState?.talentPoints ?? 1,
      talents: savedState?.talents || { basic: 1, core: 0, tactical: 0, ultimate: 0, passive1: 0, passive2: 0 },
      enchants: savedState?.enchants || {},
      leagueId: 'lg_nemesis',
      elo: savedState?.elo || { v1: 1000, v3: 1000, v5: 1000 },
      x: 0 + (Math.random() * 6 - 3),
      z: 54 + (Math.random() * 4 - 2), // Start right inside Lv.1 Emerald Plains I!
      rotY: Math.PI,
      curHp: 650, maxHp: 650, shield: 0, buffUntil: 0, deadUntil: 0,
      cooldowns: {},
      equipped: savedState?.equipped || emptySlots,
      inventory: Array.isArray(savedState?.inventory) ? savedState.inventory.slice(0, 300) : [],
      currentBattleId: null
    };

    const st = computePlayerStats(player);
    player.curHp = st.hp;
    player.maxHp = st.hp;

    leagues.get('lg_nemesis').members.add(cleanNick);
    players.set(socket.id, player);

    socket.emit('player:ready', { player: serializePlayer(player), chatHistory, zones: ZONES, dungeons: DUNGEON_TIERS });
    pushChat({ channel: 'WORLD', sender: 'System', tag: '', text: `${CLASSES[player.classId].icon} ${cleanNick} (Lv.${player.level}) entered the realm!`, ts: Date.now() });
    broadcastDirectory();
  });

  socket.on('world:move', ({ x, z, rotY }) => {
    const p = players.get(socket.id);
    if (!p || p.deadUntil) return;
    p.x = Math.max(-86, Math.min(86, Number(x) || 0));
    p.z = Math.max(-86, Math.min(86, Number(z) || 0));
    p.rotY = Number(rotY) || 0;
  });

  // Cast Skill on either a 3D Field Mob or a 3D World Boss
  socket.on('world:castSkill', ({ skillId, targetType, targetId }) => {
    const p = players.get(socket.id);
    if (!p || p.deadUntil || p.currentBattleId) return;
    const now = Date.now();
    const cls = CLASSES[p.classId];

    if (skillId === 'classBuff') {
      if (p.cooldowns.classBuff && now < p.cooldowns.classBuff) return;
      p.cooldowns.classBuff = now + 18000;
      p.buffUntil = now + 9000;
      io.emit('world:skillVFX', { x: p.x, z: p.z, tx: p.x, tz: p.z, color: 0xfacc15, skillName: cls.buffName });
      return;
    }

    const sk = cls.skills.find(s => s.id === skillId) || cls.skills[0];
    const rank = p.talents?.[sk.id] ?? (sk.id === 'basic' ? 1 : 0);
    if (rank <= 0) return; // Must unlock in Talent Tree first!
    if (p.cooldowns[sk.id] && now < p.cooldowns[sk.id]) return;
    p.cooldowns[sk.id] = now + sk.cdMs;

    const st = computePlayerStats(p);
    st._lv = p.level;
    const coeff = sk.baseCoeff + rank * sk.perLvl;

    if (sk.type === 'shield') {
      p.shield = Math.round(st.hp * coeff);
      io.emit('world:skillVFX', { x: p.x, z: p.z, tx: p.x, tz: p.z, color: cls.color, skillName: sk.name });
      return;
    }
    if (sk.type === 'heal') {
      p.curHp = Math.min(st.hp, p.curHp + Math.round(st.atk * coeff * 2.2));
      io.emit('world:skillVFX', { x: p.x, z: p.z, tx: p.x, tz: p.z, color: 0x22c55e, skillName: sk.name });
      return;
    }

    const target = targetType === 'boss' ? worldBosses.get(targetId) : fieldMobs.get(targetId);
    if (!target || !target.alive) return;
    if (Math.hypot(target.x - p.x, target.z - p.z) > cls.range + 6.5) return;

    const hit = calculateHit(st, target, coeff, sk.bonusPenPct || 0, Boolean(sk.guaranteedCrit));
    io.emit('world:skillVFX', { x: p.x, z: p.z, tx: target.x, tz: target.z, color: cls.color, skillName: sk.name });
    io.emit('world:hitFX', { targetType, x: target.x, z: target.z, amount: hit.amount, isCrit: hit.isCrit, isMiss: hit.isMiss });

    if (hit.isMiss) return;
    target.hp = Math.max(0, target.hp - hit.amount);

    if (targetType === 'boss') {
      if (!target.startedAt) target.startedAt = now;
      const rec = target.damageTable.get(p.id) || { nickname: p.nickname, damage: 0 };
      rec.damage += hit.amount;
      target.damageTable.set(p.id, rec);

      if (target.hp <= 0 && target.alive) {
        target.alive = false;
        target.respawnAt = now + target.respawnSec * 1000;
        const ranked = Array.from(target.damageTable.entries()).sort((a, b) => b[1].damage - a[1].damage);
        ranked.forEach(([sid], idx) => {
          const raider = players.get(sid);
          if (!raider) return;
          const expReward = Math.round(expNeededForLevel(target.level) * 0.75);
          const out = grantExpAndDrops(raider, expReward, target.level * 55, target.level, target.kind);
          raider.rerollStones += target.kind === 'chief' ? 4 : 2;
          io.to(sid).emit('player:lootEvent', {
            source: target.name, exp: expReward, leveledUp: out.leveledUp,
            item: out.droppedItem, player: serializePlayer(raider)
          });
        });
        pushChat({ channel: 'SYSTEM', sender: 'System', tag: 'LOOT', text: `🏆 [Lv.${target.level} ${target.name}] slain! Gear & EXP distributed!`, ts: now });
      }
    } else if (target.hp <= 0 && target.alive) {
      // Field Mob Killed -> EXP, Gold & Grinding Gear Drop!
      target.alive = false;
      target.respawnAt = now + 5500;
      const expReward = Math.max(22, Math.round(expNeededForLevel(target.level) * 0.24));
      const out = grantExpAndDrops(p, expReward, target.level * 12, target.level, 'mob');
      socket.emit('player:lootEvent', {
        source: `Lv.${target.level} ${target.name}`, exp: expReward, leveledUp: out.leveledUp,
        item: out.droppedItem, player: serializePlayer(p)
      });
    }
  });

  // Upgrade Talent Node
  socket.on('talent:upgrade', (nodeId) => {
    const p = players.get(socket.id);
    if (!p || p.talentPoints <= 0) return;
    const maxRank = nodeId.startsWith('passive') ? 3 : 10;
    const cur = p.talents[nodeId] || 0;
    if (cur >= maxRank) return;
    p.talents[nodeId] = cur + 1;
    p.talentPoints -= 1;
    socket.emit('player:update', serializePlayer(p));
  });

  socket.on('talent:reset', () => {
    const p = players.get(socket.id);
    if (!p) return;
    const spent = Object.values(p.talents).reduce((a, b) => a + b, 0) - 1;
    p.talents = { basic: 1, core: 0, tactical: 0, ultimate: 0, passive1: 0, passive2: 0 };
    p.talentPoints += Math.max(0, spent);
    socket.emit('player:update', serializePlayer(p));
  });

  // Equip / Auto-Equip / Disassemble / Enchant / Reroll
  socket.on('gear:equip', (itemId) => {
    const p = players.get(socket.id);
    if (!p) return;
    const idx = p.inventory.findIndex(i => i.id === itemId);
    if (idx === -1) return;
    const item = p.inventory[idx];
    if (item.level > p.level + 5) return; // Prevent equipping items way above hero level
    p.inventory.splice(idx, 1);
    if (p.equipped[item.slot]) p.inventory.push(p.equipped[item.slot]);
    p.equipped[item.slot] = item;
    socket.emit('player:update', serializePlayer(p));
  });

  socket.on('gear:autoEquip', () => {
    const p = players.get(socket.id);
    if (!p) return;
    const scoreItem = (it) => !it ? 0 : Object.values(it.baseStats).reduce((a, b) => a + b, 0) + it.stars * 80;
    for (const slot of GEAR_SLOTS) {
      let bestIdx = -1;
      let bestScore = scoreItem(p.equipped[slot]);
      p.inventory.forEach((it, idx) => {
        if (it.slot === slot && it.level <= p.level + 5 && scoreItem(it) > bestScore) {
          bestScore = scoreItem(it);
          bestIdx = idx;
        }
      });
      if (bestIdx !== -1) {
        const chosen = p.inventory.splice(bestIdx, 1)[0];
        if (p.equipped[slot]) p.inventory.push(p.equipped[slot]);
        p.equipped[slot] = chosen;
      }
    }
    socket.emit('player:update', serializePlayer(p));
  });

  socket.on('gear:disassembleLow', () => {
    const p = players.get(socket.id);
    if (!p || p.inventory.length === 0) return;
    let count = 0;
    p.inventory = p.inventory.filter(it => {
      if (it.stars <= 2 || it.level < p.level - 6) {
        count++;
        p.enhanceDust += it.stars * 4;
        p.gold += it.level * 10;
        return false;
      }
      return true;
    });
    if (count > 0) socket.emit('player:update', serializePlayer(p));
  });

  socket.on('gear:enchantSlot', (slot) => {
    const p = players.get(socket.id);
    if (!p || !GEAR_SLOTS.includes(slot)) return;
    const cur = p.enchants[slot] || 0;
    const cost = (cur + 1) * 10;
    if (p.enhanceDust < cost) return;
    p.enhanceDust -= cost;
    p.enchants[slot] = cur + 1;
    socket.emit('player:update', serializePlayer(p));
  });

  socket.on('gear:rerollSlot', (slot) => {
    const p = players.get(socket.id);
    if (!p || p.rerollStones < 1 || !p.equipped[slot]) return;
    p.rerollStones -= 1;
    rerollGearLines(p.equipped[slot]);
    socket.emit('player:update', serializePlayer(p));
  });

  socket.on('player:switchClass', (cls) => {
    const p = players.get(socket.id);
    if (!p || !CLASSES[cls]) return;
    p.classId = cls;
    socket.emit('player:update', serializePlayer(p));
  });

  // Dungeons (Solo/3/5), Arenas (1v1/3v3/5v5), League Boss & League War + Recruitment Chat Invite!
  socket.on('instance:launch', ({ kind, tierId, partySize, recruitChat }) => {
    const p = players.get(socket.id);
    if (!p || p.currentBattleId || p.deadUntil) return;
    const st = computePlayerStats(p);
    const roomId = 'inst_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);

    if (kind === 'DUNGEON') {
      const tier = DUNGEON_TIERS.find(d => d.id === tierId) || DUNGEON_TIERS[0];
      if (p.level < tier.minLv) return;
      if (recruitChat) {
        pushChat({
          channel: 'RECRUIT', sender: p.nickname, tag: `${partySize}P`,
          text: `${tier.name} (Lv.${tier.minLv}+) [${partySize}-Man Party]`,
          joinPayload: { kind: 'DUNGEON', tierId, partySize }, ts: Date.now()
        });
      }
      const mult = partySize === 5 ? 3.2 : partySize === 3 ? 2.0 : 1.0;
      const bossHp = Math.round(1800 * Math.pow(tier.bossLv, 1.95) * mult);
      activeInstances.set(roomId, {
        id: roomId, hostId: p.id, partySize, reqBossLv: tier.bossLv,
        title: `${tier.icon} ${tier.name} (${partySize}P Lv.${tier.bossLv})`,
        partyHp: st.hp * partySize, partyMaxHp: st.hp * partySize,
        enemy: { name: `${tier.name} Boss`, level: tier.bossLv, hp: bossHp, maxHp: bossHp, def: 20 + tier.bossLv * 22, atk: 24 + Math.pow(tier.bossLv, 1.3) * 5 },
        startedAt: Date.now(), maxMs: 25000, totalDamage: 0, logs: []
      });
      p.currentBattleId = roomId;
    } else if (kind.startsWith('ARENA_')) {
      const sz = kind === 'ARENA_5V5' ? 5 : kind === 'ARENA_3V3' ? 3 : 1;
      const arenaKey = sz === 5 ? 'v5' : sz === 3 ? 'v3' : 'v1';
      const eHp = Math.round(st.hp * sz * 0.95);
      activeInstances.set(roomId, {
        id: roomId, hostId: p.id, partySize: sz, isArena: true, arenaKey,
        title: `⚔️ ${sz}v${sz} PvP Arena (Lv.${p.level} Bracket)`,
        partyHp: st.hp * sz, partyMaxHp: st.hp * sz,
        enemy: { name: `Rival ${sz}v${sz} Team`, level: p.level, hp: eHp, maxHp: eHp, def: st.def, atk: Math.round(st.atk * 0.35) },
        startedAt: Date.now(), maxMs: 22000, totalDamage: 0, logs: []
      });
      p.currentBattleId = roomId;
    } else if (kind === 'LEAGUE_BOSS') {
      activeInstances.set(roomId, {
        id: roomId, hostId: p.id, partySize: 1, isLeagueBoss: true,
        title: '🗿 League Boss — Winged God Altar (Non-Attacking)',
        partyHp: st.hp, partyMaxHp: st.hp,
        enemy: { name: 'Winged God Idol', level: p.level, isNonAttackingBoss: true, hp: 999999999, maxHp: 999999999, def: p.level * 12, atk: 0 },
        startedAt: Date.now(), maxMs: 16000, totalDamage: 0, logs: []
      });
      p.currentBattleId = roomId;
    } else if (kind === 'LEAGUE_WAR') {
      const eHp = Math.round(st.hp * 4.5);
      activeInstances.set(roomId, {
        id: roomId, hostId: p.id, partySize: 5, isLeagueWar: true,
        title: '🚩 5v5 League War Conquest',
        partyHp: st.hp * 5, partyMaxHp: st.hp * 5,
        enemy: { name: 'Rival League Garrison', level: p.level, hp: eHp, maxHp: eHp, def: st.def, atk: Math.round(st.atk * 0.35) },
        startedAt: Date.now(), maxMs: 22000, totalDamage: 0, logs: []
      });
      p.currentBattleId = roomId;
    }
  });

  socket.on('league:createOrJoin', ({ name, tag, leagueId }) => {
    const p = players.get(socket.id);
    if (!p) return;
    if (p.leagueId && leagues.get(p.leagueId)) leagues.get(p.leagueId).members.delete(p.nickname);
    if (leagueId && leagues.get(leagueId)) {
      p.leagueId = leagueId;
      leagues.get(leagueId).members.add(p.nickname);
    } else if (name && tag) {
      const id = 'lg_' + Math.random().toString(36).slice(2, 8);
      leagues.set(id, { id, name: String(name).slice(0, 16), tag: String(tag).toUpperCase().slice(0, 4), members: new Set([p.nickname]), bossDamage: new Map(), warScore: 0 });
      p.leagueId = id;
    }
    socket.emit('player:update', serializePlayer(p));
    broadcastDirectory();
  });

  socket.on('chat:send', ({ channel, text }) => {
    const p = players.get(socket.id);
    if (!p) return;
    const clean = String(text || '').trim().slice(0, 140);
    if (!clean) return;
    const lg = leagues.get(p.leagueId);
    pushChat({ channel: channel === 'LEAGUE' ? 'LEAGUE' : 'WORLD', sender: p.nickname, tag: lg ? lg.tag : '', text: clean, ts: Date.now() });
  });

  socket.on('disconnect', () => {
    const p = players.get(socket.id);
    if (p) {
      if (p.leagueId && leagues.get(p.leagueId)) leagues.get(p.leagueId).members.delete(p.nickname);
      players.delete(socket.id);
      broadcastDirectory();
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Whoa 3D Progression RPG Server running on port ${PORT}`);
});
