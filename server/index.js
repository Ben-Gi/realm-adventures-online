const fs = require('fs');
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

// ================= 1. FIVE CLASSES =================
const CLASSES = {
  tank: {
    id: 'tank', name: 'Vanguard Tank', icon: '🛡️', color: 0x38bdf8, range: 6.5, speed: 15,
    threatMultiplier: 4.0,
    base: { hp: 38000, def: 1500, atk: 2600, pen: 550, crit: 500, hit: 950, eva: 320, critRes: 680, bastion: 270, tenacity: 270, wound_control: 90, rapid_strike: 90, fierce_assault: 60, taming: 60 },
    skills: [
      { id: 's1', name: 'Shield Slam', icon: '🛡️', cdMs: 1600, coeff: 1.5, threatBonus: 4500, type: 'damage' },
      { id: 's2', name: 'Iron Bastion', icon: '🧱', cdMs: 7000, shieldPctHp: 0.28, type: 'shield' },
      { id: 's3', name: 'Stunning Hunt', icon: '⚡', cdMs: 9000, coeff: 2.3, aoe: true, type: 'damage' },
      { id: 's4', name: 'Earth Shatter', icon: '🌋', cdMs: 14000, coeff: 3.4, aoe: true, type: 'damage' }
    ]
  },
  assassin: {
    id: 'assassin', name: 'Shadow Assassin', icon: '🗡️', color: 0xef4444, range: 6.5, speed: 18,
    threatMultiplier: 1.0,
    base: { hp: 21000, def: 580, atk: 4500, pen: 1280, crit: 1750, hit: 1150, eva: 580, critRes: 300, wound_control: 480, rapid_strike: 270, fierce_assault: 120, bastion: 30, tenacity: 30, taming: 90 },
    skills: [
      { id: 's1', name: 'Bloodlust', icon: '🩸', cdMs: 1300, coeff: 2.0, type: 'damage' },
      { id: 's2', name: 'Toxic Mist', icon: '☠️', cdMs: 5500, coeff: 2.45, aoe: true, type: 'damage' },
      { id: 's3', name: 'Starflare', icon: '✴️', cdMs: 8500, coeff: 3.1, type: 'damage' },
      { id: 's4', name: 'Reality Collapse', icon: '🌌', cdMs: 12000, coeff: 4.6, aoe: true, type: 'damage' }
    ]
  },
  archer: {
    id: 'archer', name: 'Windrunner Archer', icon: '🏹', color: 0x22c55e, range: 15.0, speed: 17.5,
    threatMultiplier: 1.0,
    base: { hp: 19500, def: 520, atk: 4300, pen: 1420, crit: 1950, hit: 1280, eva: 480, critRes: 260, rapid_strike: 450, wound_control: 300, fierce_assault: 150, bastion: 30, tenacity: 30, taming: 90 },
    skills: [
      { id: 's1', name: 'Piercing Arrow', icon: '🏹', cdMs: 1250, coeff: 1.9, bonusPenPct: 0.25, type: 'damage' },
      { id: 's2', name: 'Dual Warhawks', icon: '🦅', cdMs: 5200, coeff: 2.55, aoe: true, type: 'damage' },
      { id: 's3', name: 'Stunning Hunt', icon: '🎯', cdMs: 8500, coeff: 3.05, guaranteedCrit: true, type: 'damage' },
      { id: 's4', name: 'Deadeye Barrage', icon: '🌠', cdMs: 12500, coeff: 4.4, guaranteedCrit: true, aoe: true, type: 'damage' }
    ]
  },
  mage: {
    id: 'mage', name: 'Arcane Mage', icon: '🔮', color: 0xa855f7, range: 14.0, speed: 16,
    threatMultiplier: 1.0,
    base: { hp: 18800, def: 490, atk: 4700, pen: 1550, crit: 1450, hit: 1180, eva: 380, critRes: 280, fierce_assault: 510, rapid_strike: 240, wound_control: 180, bastion: 30, tenacity: 30, taming: 60 },
    skills: [
      { id: 's1', name: 'Arcane Lance', icon: '🔮', cdMs: 1400, coeff: 1.95, type: 'damage' },
      { id: 's2', name: 'Gravity Collapse', icon: '🪐', cdMs: 6000, coeff: 2.65, aoe: true, type: 'damage' },
      { id: 's3', name: 'Frost Nova', icon: '❄️', cdMs: 9000, coeff: 3.1, aoe: true, type: 'damage' },
      { id: 's4', name: 'Astral Cataclysm', icon: '☄️', cdMs: 13000, coeff: 4.9, aoe: true, type: 'damage' }
    ]
  },
  priest: {
    id: 'priest', name: 'Celestial Priest', icon: '✨', color: 0xfacc15, range: 13.5, speed: 16,
    threatMultiplier: 0.7,
    base: { hp: 25000, def: 840, atk: 3500, pen: 720, crit: 1200, hit: 1100, eva: 400, critRes: 500, taming: 390, tenacity: 210, bastion: 180, rapid_strike: 210, wound_control: 120, fierce_assault: 60 },
    skills: [
      { id: 's1', name: 'Radiant Smite', icon: '☀️', cdMs: 1450, coeff: 1.65, type: 'damage' },
      { id: 's2', name: 'Holy Mend', icon: '💚', cdMs: 4500, healCoeff: 2.4, type: 'heal' },
      { id: 's3', name: 'Sacred Aegis', icon: '🛡️', cdMs: 8500, shieldPctHp: 0.20, type: 'shield' },
      { id: 's4', name: 'Divine Sanctuary', icon: '✨', cdMs: 12000, healCoeff: 2.2, aoeAlly: true, atkBuffPct: 0.15, type: 'party_heal' }
    ]
  }
};

// ================= 2. MULTI-LAYER COMBAT ENGINE =================
function getMasteryBuckets(points) {
  return Math.floor(Math.max(0, Number(points) || 0) / 30);
}

function calculateHit(attacker, defender, skill, rng = Math.random) {
  const atkBonusPct = (attacker.atkBonus || 0) / 100;
  const buffPct = attacker.tempAtkBuffPct || 0;
  const effectiveAtk = attacker.atk * (1 + atkBonusPct + buffPct);

  const skillPenMult = 1 + (skill.bonusPenPct || 0);
  const effectivePen = (attacker.pen || 0) * skillPenMult;
  const residualDef = Math.max(0, (defender.def || 0) - effectivePen);
  const armorFactor = 6000 / (6000 + residualDef);
  const dmgRedFactor = Math.max(0.2, 1 - ((defender.dmgRed || 0) / 100));
  const mitigationLayer = armorFactor * dmgRedFactor;

  const netHit = Math.max(0, (attacker.hit || 500) - (defender.eva || 0) * 0.5);
  const hitChance = Math.min(1.0, 0.80 + netHit / (netHit + 3000));
  if (!defender.isNonAttackingBoss && rng() > hitChance) {
    return { amount: 0, isCrit: false, isMiss: true, threat: 0 };
  }

  const netCrit = Math.max(0, (attacker.crit || 0) - (defender.critRes || 0) * 0.5);
  const critChance = skill.guaranteedCrit ? 1.0 : Math.min(0.95, 0.10 + netCrit / (netCrit + 3200));
  const isCrit = rng() < critChance;
  const critBonusMult = 1.70 + ((attacker.critBonus || 0) / 100);
  const critLayer = isCrit ? critBonusMult : 1.0;

  const offBuckets =
    getMasteryBuckets(attacker.wound_control) +
    getMasteryBuckets(attacker.rapid_strike) +
    getMasteryBuckets(attacker.fierce_assault);

  const defBuckets = defender.isNonAttackingBoss
    ? 0
    : Math.floor((getMasteryBuckets(defender.tenacity) + getMasteryBuckets(defender.bastion)) * 0.5);

  const masteryLayer = Math.max(0.5, 1 + (offBuckets - defBuckets) * 0.01);

  // Scale visual numbers so hits look epic like 265,865 - 1,209,931 in Dragon Nest!
  const rawDamage = effectiveAtk * 14 * mitigationLayer * critLayer * masteryLayer * (skill.coeff || 1.0);
  const finalDamage = Math.max(1, Math.round(rawDamage));
  const threat = Math.round(finalDamage * (attacker.threatMultiplier || 1.0) + (skill.threatBonus || 0));

  return { amount: finalDamage, isCrit, isMiss: false, threat, offBuckets };
}

function calculateHeal(caster, skill, rng = Math.random) {
  const isCrit = rng() < Math.min(0.75, 0.12 + (caster.crit || 0) / 5000);
  const buckets = getMasteryBuckets(caster.taming) + getMasteryBuckets(caster.rapid_strike);
  const amount = Math.round(
    caster.atk * (skill.healCoeff || 1.9) * (1 + buckets * 0.01) * (isCrit ? 1.5 : 1.0)
  );
  return { amount, isCrit };
}

// ================= 3. LOOT & ARTIFACT GENERATOR =================
const SLOTS = ['weapon', 'helm', 'chest', 'boots', 'ring', 'artifact_node'];
const MASTERY_POOL = ['wound_control', 'rapid_strike', 'fierce_assault', 'tenacity', 'bastion', 'taming'];
const RARITIES = [
  { id: 'mythic',    color: '#ff4d6d', weight: 8,  mult: 2.25, lines: 2 },
  { id: 'legendary', color: '#ff9f1c', weight: 20, mult: 1.70, lines: 2 },
  { id: 'epic',      color: '#a855f7', weight: 36, mult: 1.32, lines: 2 },
  { id: 'rare',      color: '#38bdf8', weight: 36, mult: 1.0,  lines: 1 }
];
const ARTIFACT_NAMES = [
  'Hydra Venom - Crippling',
  "Thief's Key - Cruelty",
  '20-Sided Die - Trick',
  'Dragon Nest Core - Fury'
];

function rollRarity(bonus = 0) {
  const total = RARITIES.reduce((s, r) => s + r.weight, 0);
  let r = Math.random() * total - bonus;
  for (const tier of RARITIES) {
    if (r < tier.weight) return tier;
    r -= tier.weight;
  }
  return RARITIES[RARITIES.length - 1];
}

function generateGearDrop(sourceName, rankBonus = 0, forceSlot = null) {
  const rarity = rollRarity(rankBonus);
  const slot = forceSlot || SLOTS[Math.floor(Math.random() * SLOTS.length)];
  const mult = rarity.mult;

  const baseStats = {};
  if (slot === 'weapon') {
    baseStats.atk = Math.round((480 + Math.random() * 260) * mult);
    baseStats.crit = Math.round((190 + Math.random() * 140) * mult);
    baseStats.pen = Math.round((170 + Math.random() * 140) * mult);
  } else if (slot === 'ring') {
    baseStats.atk = Math.round((280 + Math.random() * 160) * mult);
    baseStats.crit = Math.round((230 + Math.random() * 150) * mult);
    baseStats.hit = Math.round((150 + Math.random() * 100) * mult);
  } else if (slot === 'artifact_node') {
    baseStats.atk = Math.round((340 + Math.random() * 180) * mult);
    baseStats.hp = Math.round((2400 + Math.random() * 900) * mult);
  } else {
    baseStats.hp = Math.round((2800 + Math.random() * 1300) * mult);
    baseStats.def = Math.round((150 + Math.random() * 95) * mult);
    baseStats.atk = Math.round((150 + Math.random() * 85) * mult);
  }

  const rolledLines = [];
  for (let i = 0; i < rarity.lines; i++) {
    const stat = MASTERY_POOL[Math.floor(Math.random() * MASTERY_POOL.length)];
    const base = Math.round((58 + Math.random() * 64) * (mult / 1.4));
    const bonus = Number((base * 0.7).toFixed(1));
    rolledLines.push({
      stat,
      base,
      bonus,
      total: Number((base + bonus).toFixed(1))
    });
  }

  const itemName = slot === 'artifact_node'
    ? ARTIFACT_NAMES[Math.floor(Math.random() * ARTIFACT_NAMES.length)]
    : `${rarity.id.toUpperCase()} ${sourceName} ${slot.toUpperCase()}`;

  return {
    id: 'item_' + Math.random().toString(36).slice(2, 10),
    slot,
    name: itemName,
    rarity: rarity.id,
    color: rarity.color,
    baseStats,
    rolledLines
  };
}

function rerollItemLines(item) {
  const tier = RARITIES.find(r => r.id === item.rarity) || RARITIES[2];
  item.rolledLines = [];
  for (let i = 0; i < tier.lines; i++) {
    const stat = MASTERY_POOL[Math.floor(Math.random() * MASTERY_POOL.length)];
    const base = Math.round((58 + Math.random() * 64) * (tier.mult / 1.4));
    const bonus = Number((base * 0.7).toFixed(1));
    item.rolledLines.push({
      stat,
      base,
      bonus,
      total: Number((base + bonus).toFixed(1))
    });
  }
  return item;
}

// ================= 4. EXPRESS + SOCKET.IO 3D OPEN WORLD SERVER =================
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 3000;
const rootDir = path.join(__dirname, '..');
app.use(express.static(path.join(rootDir, 'public')));
app.use(express.static(rootDir));

app.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

app.get('*', (_req, res) => {
  const candidates = [
    path.join(rootDir, 'public', 'index.html'),
    path.join(rootDir, 'index.html'),
    path.join(__dirname, 'public', 'index.html')
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return res.sendFile(p);
  }
  return res.status(404).send('index.html not found — place index.html in public/index.html');
});

const players = new Map();
const leagues = new Map();
const activeBattles = new Map();
const chatHistory = [
  { channel: 'SYSTEM', sender: 'System', tag: 'SYS', text: 'Welcome to Deathshade II (3D Open World)! Run around with the joystick to hunt 3D World Bosses & dodge red AoE circles!', ts: Date.now() }
];

leagues.set('lg_nemesis', {
  id: 'lg_nemesis', name: 'Nemesis', tag: 'NS',
  members: new Set(), bossDamage: new Map(), warScore: 0
});
leagues.set('lg_tyrant', {
  id: 'lg_tyrant', name: 'Tyrant', tag: 'TyM',
  members: new Set(), bossDamage: new Map(), warScore: 0
});

// 3 Roaming 3D Open-World Bosses scattered across the map so players explore & hunt!
const WORLD_BOSS_TEMPLATES = [
  { id: 'wb_trex', kind: 'trex', name: 'Wrath Tyrannosaur Chief', level: 72, homeX: 0, homeZ: -38, bars: 35, maxHp: 42000000, def: 1900, aoeRadius: 10.5 },
  { id: 'wb_hydra', kind: 'hydra', name: 'Venomscale Hydra Monarch', level: 76, homeX: 52, homeZ: 28, bars: 40, maxHp: 56000000, def: 2250, aoeRadius: 11.5 },
  { id: 'wb_golem', kind: 'golem', name: 'Obsidian Ruin Colossus', level: 80, homeX: -52, homeZ: 32, bars: 45, maxHp: 72000000, def: 2700, aoeRadius: 12.0 }
];

const openWorldBosses = new Map();
for (const tpl of WORLD_BOSS_TEMPLATES) {
  openWorldBosses.set(tpl.id, spawnOpenWorldBoss(tpl, 0));
}

// Active Red Telegraphed Ground AoE Warning Circles
const redTelegraphs = []; // { id, bossId, x, z, radius, explodeAt, damage }

function spawnOpenWorldBoss(tpl, tierBoost = 0) {
  const mult = 1 + tierBoost * 0.25;
  const maxHp = Math.round(tpl.maxHp * mult);
  return {
    ...tpl,
    tierBoost,
    x: tpl.homeX,
    z: tpl.homeZ,
    rotY: 0,
    hp: maxHp,
    maxHp,
    alive: true,
    respawnAt: 0,
    nextAoeAt: Date.now() + 4500,
    startedCombatAt: 0,
    damageTable: new Map() // socketId -> { nickname, tag, damage, firstHitAt }
  };
}

function pushChat(msgObj) {
  chatHistory.push(msgObj);
  if (chatHistory.length > 45) chatHistory.shift();
  io.emit('chat:message', msgObj);
}

function computeTotalStats(player) {
  const cls = CLASSES[player.classId];
  const stats = { ...cls.base, threatMultiplier: cls.threatMultiplier };
  for (const item of Object.values(player.equipped)) {
    if (!item) continue;
    for (const [k, v] of Object.entries(item.baseStats || {})) {
      stats[k] = (stats[k] || 0) + v;
    }
    for (const line of item.rolledLines || []) {
      stats[line.stat] = Number(((stats[line.stat] || 0) + line.total).toFixed(1));
    }
  }
  return stats;
}

function serializePlayer(p) {
  const stats = computeTotalStats(p);
  const lg = leagues.get(p.leagueId);
  return {
    id: p.id,
    nickname: p.nickname,
    leagueId: p.leagueId,
    leagueName: lg ? lg.name : 'None',
    leagueTag: lg ? lg.tag : '',
    classId: p.classId,
    className: CLASSES[p.classId].name,
    icon: CLASSES[p.classId].icon,
    skills: CLASSES[p.classId].skills,
    level: p.level,
    gold: p.gold,
    rerollStones: p.rerollStones,
    elo: p.elo,
    x: p.x,
    z: p.z,
    curHp: p.curHp,
    maxHp: stats.hp,
    deadUntil: p.deadUntil,
    stats,
    buckets: {
      wc: getMasteryBuckets(stats.wound_control),
      rs: getMasteryBuckets(stats.rapid_strike),
      fa: getMasteryBuckets(stats.fierce_assault),
      ten: getMasteryBuckets(stats.tenacity),
      bas: getMasteryBuckets(stats.bastion),
      tam: getMasteryBuckets(stats.taming)
    },
    equipped: p.equipped,
    inventory: p.inventory
  };
}

// ================= 10Hz 3D OPEN-WORLD GAME LOOP =================
setInterval(() => {
  const now = Date.now();

  // 1. Auto-Revive players whose 10s heart timer expired
  for (const p of players.values()) {
    const st = computeTotalStats(p);
    p.maxHp = st.hp;
    if (p.deadUntil && now >= p.deadUntil) {
      p.deadUntil = 0;
      p.curHp = st.hp;
      p.x = 0 + (Math.random() * 8 - 4);
      p.z = 8 + (Math.random() * 6 - 3);
      io.to(p.id).emit('player:revived', { x: p.x, z: p.z, curHp: p.curHp, maxHp: p.maxHp });
    } else if (!p.deadUntil && p.curHp < st.hp) {
      // Gentle out-of-combat regen
      p.curHp = Math.min(st.hp, p.curHp + Math.round(st.hp * 0.01));
    }
  }

  // 2. Process Red Ground AoE Telegraphs Detonations
  for (let i = redTelegraphs.length - 1; i >= 0; i--) {
    const tg = redTelegraphs[i];
    if (now >= tg.explodeAt) {
      io.emit('world:aoeExplode', { id: tg.id, x: tg.x, z: tg.z, radius: tg.radius });
      for (const p of players.values()) {
        if (p.deadUntil || p.currentBattleId) continue;
        const dist = Math.hypot(p.x - tg.x, p.z - tg.z);
        if (dist <= tg.radius) {
          let dmg = tg.damage;
          // Tank mitigation & shield reduce AoE hit
          const st = computeTotalStats(p);
          dmg = Math.round(dmg * (3000 / (3000 + st.def)));
          if (p.shield > 0) {
            const abs = Math.min(p.shield, dmg);
            p.shield -= abs;
            dmg -= abs;
          }
          p.curHp = Math.max(0, p.curHp - dmg);
          io.emit('world:hitFX', {
            targetType: 'player', targetId: p.id, x: p.x, z: p.z,
            amount: dmg, isCrit: true, skillName: 'Boss Slam'
          });

          if (p.curHp <= 0) {
            p.deadUntil = now + 10000; // 10-second revive heart countdown!
            io.to(p.id).emit('player:died', { bossName: tg.bossName, reviveSeconds: 10 });
            pushChat({
              channel: 'SYSTEM', sender: 'System', tag: 'SYS',
              text: `💀 ${p.nickname} has fallen to ${tg.bossName}!`, ts: now
            });
          }
        }
      }
      redTelegraphs.splice(i, 1);
    }
  }

  // 3. Update 3D Roaming World Bosses (Patrol, Aggro, Red AoE Casts & Respawns)
  for (const wb of openWorldBosses.values()) {
    if (!wb.alive) {
      if (now >= wb.respawnAt) {
        const tpl = WORLD_BOSS_TEMPLATES.find(t => t.id === wb.id);
        const fresh = spawnOpenWorldBoss(tpl, wb.tierBoost + 1);
        openWorldBosses.set(wb.id, fresh);
        pushChat({
          channel: 'SYSTEM', sender: 'System', tag: 'BOSS',
          text: `🔥 [${fresh.name} Lv.${fresh.level}] spawned in Deathshade II (${fresh.x}, ${fresh.z})! Hunt it for gear!`,
          ts: now
        });
      }
      continue;
    }

    // Find nearest living player within 26m aggro radius
    let nearest = null;
    let nearestDist = Infinity;
    for (const p of players.values()) {
      if (p.deadUntil || p.currentBattleId) continue;
      const d = Math.hypot(p.x - wb.x, p.z - wb.z);
      if (d < 26 && d < nearestDist) {
        nearest = p;
        nearestDist = d;
      }
    }

    if (nearest) {
      if (!wb.startedCombatAt) wb.startedCombatAt = now;
      const dx = nearest.x - wb.x;
      const dz = nearest.z - wb.z;
      wb.rotY = Math.atan2(dx, dz);

      // Move toward aggro target if > 5.5m away (leash max 32m from home)
      const distFromHome = Math.hypot(wb.x - wb.homeX, wb.z - wb.homeZ);
      if (nearestDist > 5.5 && distFromHome < 32) {
        wb.x += (dx / nearestDist) * 0.42;
        wb.z += (dz / nearestDist) * 0.42;
      }

      // Cast Red Ground AoE Warning Circle every ~5.2s onto a nearby player!
      if (now >= wb.nextAoeAt) {
        wb.nextAoeAt = now + 5200;
        const tg = {
          id: 'aoe_' + Math.random().toString(36).slice(2, 8),
          bossId: wb.id,
          bossName: wb.name,
          x: nearest.x,
          z: nearest.z,
          radius: wb.aoeRadius,
          durationMs: 2200,
          explodeAt: now + 2200,
          damage: 14500 + wb.tierBoost * 2500
        };
        redTelegraphs.push(tg);
        io.emit('world:aoeTelegraph', tg);
      }
    } else {
      // Gentle idle patrol around home spawn
      const angle = (now * 0.0004) + wb.level;
      const tx = wb.homeX + Math.cos(angle) * 7;
      const tz = wb.homeZ + Math.sin(angle) * 7;
      wb.rotY = Math.atan2(tx - wb.x, tz - wb.z);
      wb.x += (tx - wb.x) * 0.06;
      wb.z += (tz - wb.z) * 0.06;
    }
  }

  // 4. Broadcast Compact 3D World Snapshot to all connected clients
  const worldPlayers = [];
  for (const p of players.values()) {
    const lg = leagues.get(p.leagueId);
    worldPlayers.push({
      id: p.id,
      nickname: p.nickname,
      tag: lg ? lg.tag : '',
      leagueName: lg ? lg.name : '',
      classId: p.classId,
      x: Number(p.x.toFixed(2)),
      z: Number(p.z.toFixed(2)),
      rotY: Number((p.rotY || 0).toFixed(2)),
      curHp: p.curHp,
      maxHp: p.maxHp || 20000,
      dead: Boolean(p.deadUntil && now < p.deadUntil)
    });
  }

  const worldBossList = [];
  for (const wb of openWorldBosses.values()) {
    const elapsedSec = wb.startedCombatAt ? Math.max(1, (now - wb.startedCombatAt) / 1000) : 1;
    const dpsBoard = Array.from(wb.damageTable.values())
      .sort((a, b) => b.damage - a.damage)
      .slice(0, 5)
      .map(r => ({
        nickname: r.tag ? `${r.tag}·${r.nickname}` : r.nickname,
        damage: r.damage,
        dps: Math.round(r.damage / elapsedSec)
      }));

    worldBossList.push({
      id: wb.id,
      kind: wb.kind,
      name: wb.name,
      level: wb.level,
      x: Number(wb.x.toFixed(2)),
      z: Number(wb.z.toFixed(2)),
      rotY: Number((wb.rotY || 0).toFixed(2)),
      hp: wb.hp,
      maxHp: wb.maxHp,
      bars: wb.bars,
      alive: wb.alive,
      respawnSec: wb.alive ? 0 : Math.max(0, Math.ceil((wb.respawnAt - now) / 1000)),
      durationSec: wb.startedCombatAt ? Math.floor((now - wb.startedCombatAt) / 1000) : 0,
      dpsBoard
    });
  }

  io.emit('world:snapshot', { players: worldPlayers, bosses: worldBossList });
}, 100);

// ================= INSTANCED DUNGEONS, ARENAS & LEAGUE MODES (600ms TICK) =================
function makeBot(roleClassId, idx, scale = 1.0) {
  const cls = CLASSES[roleClassId];
  const st = {};
  for (const [k, v] of Object.entries(cls.base)) st[k] = Math.round(v * scale);
  return {
    id: `bot_${roleClassId}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    isBot: true, nickname: `[AI] ${cls.name.split(' ')[1]} #${idx}`,
    classId: roleClassId, icon: cls.icon, threatMultiplier: cls.threatMultiplier,
    ...st, curHp: st.hp, maxHp: st.hp, shield: 0, cooldowns: {}
  };
}

function createCombatantFromPlayer(p) {
  const st = computeTotalStats(p);
  return {
    id: p.id, socketId: p.id, isBot: false, nickname: p.nickname,
    classId: p.classId, icon: CLASSES[p.classId].icon,
    ...st, curHp: st.hp, maxHp: st.hp, shield: 0, cooldowns: {}
  };
}

function startBattleInstance(hostPlayer, mode) {
  const roomId = `battle_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  let teamA = [createCombatantFromPlayer(hostPlayer)];
  let teamB = [];
  let title = '';
  let isLeagueBoss = false;
  let isLeagueWar = false;

  const availableHumans = Array.from(players.values()).filter(
    other => other.id !== hostPlayer.id && !other.currentBattleId && !other.deadUntil
  );

  const fillTeamA = (targetSize, preferredRoles) => {
    for (const h of availableHumans) {
      if (teamA.length >= targetSize) break;
      teamA.push(createCombatantFromPlayer(h));
    }
    let botIdx = 1;
    while (teamA.length < targetSize) {
      const role = preferredRoles[(teamA.length - 1) % preferredRoles.length];
      teamA.push(makeBot(role, botIdx++, 1.03));
    }
  };

  const fillEnemyPvpTeam = (targetSize) => {
    const roles = ['tank', 'priest', 'assassin', 'archer', 'mage'];
    for (let i = 0; i < targetSize; i++) teamB.push(makeBot(roles[i % roles.length], i + 1, 0.98));
  };

  if (mode === 'SOLO_DUNGEON') {
    title = 'Solo Dungeon — Crypt Sentinel';
    teamB = [{ id: 'b1', nickname: 'Crypt Sentinel', icon: '💀', isBoss: true, hp: 1900000, curHp: 1900000, maxHp: 1900000, atk: 240, def: 1200, crit: 500, hit: 1100, eva: 200, critRes: 250, skills: [{ id: 'c', name: 'Cleave', cdMs: 2500, coeff: 1.2, type: 'damage' }], cooldowns: {} }];
  } else if (mode === 'TRIO_DUNGEON') {
    title = '3-Man Dungeon — Serpent Altar';
    fillTeamA(3, ['tank', 'priest', 'archer']);
    teamB = [{ id: 'b3', nickname: 'Hydra Overlord', icon: '🐍', isBoss: true, hp: 5800000, curHp: 5800000, maxHp: 5800000, atk: 340, def: 1750, crit: 700, hit: 1300, eva: 250, critRes: 350, skills: [{ id: 'c', name: 'Acid Fang', cdMs: 2200, coeff: 1.3, aoe: true, type: 'damage' }], cooldowns: {} }];
  } else if (mode === 'GROUP_DUNGEON') {
    title = '5-Man Raid — Dragon Citadel';
    fillTeamA(5, ['tank', 'priest', 'assassin', 'archer', 'mage']);
    teamB = [{ id: 'b5', nickname: 'Ignis Dreadwyrm', icon: '🐉', isBoss: true, hp: 11500000, curHp: 11500000, maxHp: 11500000, atk: 420, def: 2200, crit: 850, hit: 1500, eva: 300, critRes: 450, skills: [{ id: 'c', name: 'Inferno Breath', cdMs: 2200, coeff: 1.35, aoe: true, type: 'damage' }], cooldowns: {} }];
  } else if (mode === 'ARENA_1V1') {
    title = '1v1 PvP Arena'; fillEnemyPvpTeam(1);
    teamB.forEach(u => { u.hp *= 12; u.curHp = u.hp; u.maxHp = u.hp; u.atk = Math.round(u.atk * 0.14); });
    teamA.forEach(u => { u.hp *= 12; u.curHp = u.hp; u.maxHp = u.hp; u.atk = Math.round(u.atk * 0.14); });
  } else if (mode === 'ARENA_3V3') {
    title = '3v3 PvP Arena'; fillTeamA(3, ['tank', 'priest', 'assassin']); fillEnemyPvpTeam(3);
    teamB.forEach(u => { u.hp *= 12; u.curHp = u.hp; u.maxHp = u.hp; u.atk = Math.round(u.atk * 0.14); });
    teamA.forEach(u => { u.hp *= 12; u.curHp = u.hp; u.maxHp = u.hp; u.atk = Math.round(u.atk * 0.14); });
  } else if (mode === 'ARENA_5V5') {
    title = '5v5 PvP Arena'; fillTeamA(5, ['tank', 'priest', 'assassin', 'archer', 'mage']); fillEnemyPvpTeam(5);
    teamB.forEach(u => { u.hp *= 12; u.curHp = u.hp; u.maxHp = u.hp; u.atk = Math.round(u.atk * 0.14); });
    teamA.forEach(u => { u.hp *= 12; u.curHp = u.hp; u.maxHp = u.hp; u.atk = Math.round(u.atk * 0.14); });
  } else if (mode === 'LEAGUE_BOSS') {
    title = 'League Boss — Winged God Altar (No-Atk)';
    isLeagueBoss = true;
    teamB = [{ id: 'bl', nickname: 'Winged God Idol', icon: '🗿', isBoss: true, isNonAttackingBoss: true, hp: 999000000, curHp: 999000000, maxHp: 999000000, atk: 0, def: 800, crit: 0, hit: 0, eva: 0, critRes: 100, skills: [], cooldowns: {} }];
  } else if (mode === 'LEAGUE_WAR') {
    title = 'League War — 5v5 Crystal Conquest';
    isLeagueWar = true; fillTeamA(5, ['tank', 'priest', 'assassin', 'archer', 'mage']); fillEnemyPvpTeam(5);
    teamB.forEach(u => { u.hp *= 12; u.curHp = u.hp; u.maxHp = u.hp; u.atk = Math.round(u.atk * 0.14); });
    teamA.forEach(u => { u.hp *= 12; u.curHp = u.hp; u.maxHp = u.hp; u.atk = Math.round(u.atk * 0.14); });
  }

  const battle = {
    id: roomId, mode, title, isLeagueBoss, isLeagueWar, teamA, teamB,
    threatTable: {}, totalHostDamage: 0, hostSocketId: hostPlayer.id,
    startedAt: Date.now(), maxDurationMs: isLeagueBoss ? 18000 : 35000, logs: [`⚔️ ${title} started!`]
  };
  hostPlayer.currentBattleId = roomId;
  activeBattles.set(roomId, battle);
}

setInterval(() => {
  const now = Date.now();
  for (const [roomId, b] of activeBattles.entries()) {
    const aliveA = b.teamA.filter(u => u.curHp > 0);
    const aliveB = b.teamB.filter(u => u.curHp > 0);
    const elapsed = now - b.startedAt;

    if (aliveA.length === 0 || aliveB.length === 0 || elapsed >= b.maxDurationMs) {
      const victory = aliveA.length > 0 && (aliveB.length === 0 || b.isLeagueBoss);
      const host = players.get(b.hostSocketId);
      if (host) {
        host.currentBattleId = null;
        let rewardText = '';
        let droppedItem = null;
        if (b.isLeagueBoss) {
          const lg = leagues.get(host.leagueId);
          if (lg) {
            const prev = lg.bossDamage.get(host.nickname) || 0;
            if (b.totalHostDamage > prev) lg.bossDamage.set(host.nickname, b.totalHostDamage);
          }
          host.rerollStones += 3;
          rewardText = `League Boss Parse: ${b.totalHostDamage.toLocaleString()} DMG (+3 Stones)`;
        } else if (victory) {
          if (b.mode.startsWith('ARENA_')) {
            const key = b.mode === 'ARENA_1V1' ? 'v1' : b.mode === 'ARENA_3V3' ? 'v3' : 'v5';
            host.elo[key] += 25;
            host.gold += 400;
            rewardText = `Won ${b.title}! +25 ELO & +400 Gold`;
          } else if (b.isLeagueWar) {
            const lg = leagues.get(host.leagueId);
            if (lg) lg.warScore += 100;
            droppedItem = generateGearDrop('LeagueWar', 10, 'artifact_node');
            host.inventory.unshift(droppedItem);
            rewardText = `League War Won! +100 War Score & [${droppedItem.name}]!`;
          } else {
            const bonus = b.mode === 'GROUP_DUNGEON' ? 12 : b.mode === 'TRIO_DUNGEON' ? 6 : 2;
            droppedItem = generateGearDrop('Dungeon', bonus);
            host.inventory.unshift(droppedItem);
            host.rerollStones += 2;
            rewardText = `Cleared ${b.title}! Looted [${droppedItem.name}]`;
          }
        } else {
          rewardText = `Defeated in ${b.title}. Equip stronger World Boss gear!`;
        }
        io.to(host.id).emit('instance:end', { victory, rewardText, droppedItem, player: serializePlayer(host) });
        broadcastDirectory();
      }
      activeBattles.delete(roomId);
      continue;
    }

    for (const actor of aliveA) {
      const skills = CLASSES[actor.classId].skills;
      const sk = skills.find(s => !actor.cooldowns[s.id] || now >= actor.cooldowns[s.id]) || skills[0];
      actor.cooldowns[sk.id] = now + sk.cdMs;
      if (sk.type === 'heal' || sk.type === 'party_heal') {
        const low = aliveA.slice().sort((x, y) => x.curHp / x.maxHp - y.curHp / y.maxHp)[0];
        const h = calculateHeal(actor, sk);
        low.curHp = Math.min(low.maxHp, low.curHp + h.amount * 8);
      } else {
        const targets = sk.aoe ? aliveB : [aliveB[0]];
        for (const t of targets) {
          if (t.curHp <= 0) continue;
          const hit = calculateHit(actor, t, sk);
          t.curHp = Math.max(0, t.curHp - hit.amount);
          b.threatTable[actor.id] = (b.threatTable[actor.id] || 0) + hit.threat;
          if (actor.socketId === b.hostSocketId) b.totalHostDamage += hit.amount;
          b.logs.unshift(`${actor.icon} ${actor.nickname} [${sk.name}] → ${hit.amount.toLocaleString()}${hit.isCrit ? ' 💥' : ''}`);
        }
      }
    }

    for (const enemy of aliveB) {
      if (enemy.isNonAttackingBoss || enemy.curHp <= 0) continue;
      const skills = enemy.isBoss ? enemy.skills : CLASSES[enemy.classId].skills;
      const sk = skills[0];
      const ordered = aliveA.slice().sort((x, y) => (b.threatTable[y.id] || 0) - (b.threatTable[x.id] || 0));
      const target = ordered[0];
      if (target) {
        const hit = calculateHit(enemy, target, sk);
        target.curHp = Math.max(0, target.curHp - hit.amount);
      }
    }

    b.logs = b.logs.slice(0, 8);
    io.to(b.hostSocketId).emit('instance:tick', {
      title: b.title,
      timeLeftSec: Math.max(0, Math.ceil((b.maxDurationMs - elapsed) / 1000)),
      totalHostDamage: b.totalHostDamage,
      teamA: b.teamA.map(u => ({ nickname: u.nickname, icon: u.icon, pct: Math.round((u.curHp / u.maxHp) * 100) })),
      teamB: b.teamB.map(u => ({ nickname: u.nickname, icon: u.icon, pct: Math.round((u.curHp / u.maxHp) * 100) })),
      logs: b.logs
    });
  }
}, 600);

function broadcastDirectory() {
  const leagueList = Array.from(leagues.values()).map(l => ({
    id: l.id, name: l.name, tag: l.tag, memberCount: l.members.size, warScore: l.warScore,
    bossBoard: Array.from(l.bossDamage.entries()).map(([nickname, damage]) => ({ nickname, damage })).sort((a, b) => b.damage - a.damage).slice(0, 3)
  }));
  const onlineList = Array.from(players.values()).map(p => ({
    nickname: p.nickname, classId: p.classId, icon: CLASSES[p.classId].icon, elo1v1: p.elo.v1
  }));
  io.emit('world:directory', { leagues: leagueList, onlinePlayers: onlineList });
}

// ================= SOCKET EVENTS =================
io.on('connection', (socket) => {
  socket.on('player:join', ({ nickname, classId }) => {
    const cleanNick = String(nickname || 'Hero_' + socket.id.slice(0, 4)).trim().slice(0, 16);
    const validClass = CLASSES[classId] ? classId : 'assassin';

    const starterWeapon = generateGearDrop('DragonNest', 4, 'weapon');
    const starterArtifact = generateGearDrop('DragonNest', 8, 'artifact_node');

    const player = {
      id: socket.id,
      nickname: cleanNick,
      classId: validClass,
      level: 79,
      gold: 1500,
      rerollStones: 15,
      leagueId: 'lg_nemesis',
      elo: { v1: 1000, v3: 1000, v5: 1000 },
      x: (Math.random() * 8 - 4),
      z: 10 + (Math.random() * 6 - 3),
      rotY: Math.PI,
      curHp: CLASSES[validClass].base.hp,
      maxHp: CLASSES[validClass].base.hp,
      shield: 0,
      deadUntil: 0,
      cooldowns: {},
      equipped: { weapon: starterWeapon, helm: null, chest: null, boots: null, ring: null, artifact_node: starterArtifact },
      inventory: [],
      currentBattleId: null
    };

    const st = computeTotalStats(player);
    player.curHp = st.hp;
    player.maxHp = st.hp;

    leagues.get('lg_nemesis').members.add(cleanNick);
    players.set(socket.id, player);

    socket.emit('player:ready', { player: serializePlayer(player), chatHistory });
    pushChat({ channel: 'WORLD', sender: 'System', tag: 'JOIN', text: `${CLASSES[validClass].icon} ${cleanNick} entered Deathshade II!`, ts: Date.now() });
    broadcastDirectory();
  });

  // 3D Real-Time Movement from Virtual Joystick / WASD
  socket.on('world:move', ({ x, z, rotY }) => {
    const p = players.get(socket.id);
    if (!p || p.deadUntil) return;
    p.x = Math.max(-85, Math.min(85, Number(x) || 0));
    p.z = Math.max(-85, Math.min(85, Number(z) || 0));
    p.rotY = Number(rotY) || 0;
  });

  // Cast Skill in 3D Open World against nearest Boss in range
  socket.on('world:castSkill', ({ skillId, targetBossId }) => {
    const p = players.get(socket.id);
    if (!p || p.deadUntil || p.currentBattleId) return;
    const now = Date.now();
    const cls = CLASSES[p.classId];
    const skill = cls.skills.find(s => s.id === skillId) || cls.skills[0];

    if (p.cooldowns[skill.id] && now < p.cooldowns[skill.id]) return;
    p.cooldowns[skill.id] = now + skill.cdMs;

    const st = computeTotalStats(p);
    if (skill.type === 'shield') {
      p.shield = Math.round(st.hp * skill.shieldPctHp);
      io.emit('world:skillVFX', { casterId: p.id, x: p.x, z: p.z, tx: p.x, tz: p.z, color: cls.color, skillName: skill.name });
      return;
    }
    if (skill.type === 'heal' || skill.type === 'party_heal') {
      const h = calculateHeal({ ...st }, skill);
      p.curHp = Math.min(st.hp, p.curHp + h.amount);
      io.emit('world:skillVFX', { casterId: p.id, x: p.x, z: p.z, tx: p.x, tz: p.z, color: 0x22c55e, skillName: skill.name });
      return;
    }

    const wb = openWorldBosses.get(targetBossId);
    if (!wb || !wb.alive) return;

    const dist = Math.hypot(wb.x - p.x, wb.z - p.z);
    if (dist > cls.range + 6) return;

    p.rotY = Math.atan2(wb.x - p.x, wb.z - p.z);
    const hit = calculateHit({ ...st, threatMultiplier: cls.threatMultiplier }, wb, skill);

    io.emit('world:skillVFX', {
      casterId: p.id, x: p.x, z: p.z, tx: wb.x, tz: wb.z,
      color: cls.color, skillName: skill.name
    });

    io.emit('world:hitFX', {
      targetType: 'boss', targetId: wb.id, x: wb.x, z: wb.z,
      amount: hit.amount, isCrit: hit.isCrit, isMiss: hit.isMiss, skillName: skill.name
    });

    if (!hit.isMiss) {
      if (!wb.startedCombatAt) wb.startedCombatAt = now;
      wb.hp = Math.max(0, wb.hp - hit.amount);
      const lg = leagues.get(p.leagueId);
      const rec = wb.damageTable.get(p.id) || { nickname: p.nickname, tag: lg ? lg.tag : '', damage: 0 };
      rec.damage += hit.amount;
      wb.damageTable.set(p.id, rec);

      // Boss Defeated -> Drop Gear to ALL Raiders!
      if (wb.hp <= 0 && wb.alive) {
        wb.alive = false;
        wb.respawnAt = now + 15000;
        const ranked = Array.from(wb.damageTable.entries()).sort((a, b) => b[1].damage - a[1].damage);

        ranked.forEach(([sid, info], idx) => {
          const raider = players.get(sid);
          if (!raider) return;
          const rankBonus = idx === 0 ? 18 : idx < 3 ? 12 : 6;
          const gear = generateGearDrop(wb.kind.toUpperCase(), rankBonus);
          raider.inventory.unshift(gear);
          raider.rerollStones += 5;
          raider.gold += 600;
          io.to(sid).emit('world:bossLoot', {
            bossName: wb.name, rank: idx + 1, damage: info.damage,
            item: gear, player: serializePlayer(raider)
          });
        });

        const mvp = ranked[0]?.[1]?.nickname || p.nickname;
        pushChat({
          channel: 'SYSTEM', sender: 'System', tag: 'LOOT',
          text: `🏆 [${wb.name}] SLAIN! MVP: ${mvp}! Mythic/Legendary Gear dropped to all raiders!`,
          ts: now
        });
      }
    }
  });

  // Live Multiplayer Chat (World & League Channels)
  socket.on('chat:send', ({ channel, text }) => {
    const p = players.get(socket.id);
    if (!p) return;
    const clean = String(text || '').trim().slice(0, 140);
    if (!clean) return;
    const lg = leagues.get(p.leagueId);
    pushChat({
      channel: channel === 'LEAGUE' ? 'LEAGUE' : 'WORLD',
      leagueId: p.leagueId,
      sender: p.nickname,
      tag: lg ? lg.tag : '',
      icon: CLASSES[p.classId].icon,
      text: clean,
      ts: Date.now()
    });
  });

  socket.on('player:instantRevive', () => {
    const p = players.get(socket.id);
    if (!p || !p.deadUntil) return;
    const st = computeTotalStats(p);
    p.deadUntil = 0;
    p.curHp = st.hp;
    socket.emit('player:revived', { x: p.x, z: p.z, curHp: p.curHp, maxHp: st.hp });
  });

  socket.on('player:switchClass', (newClassId) => {
    const p = players.get(socket.id);
    if (!p || !CLASSES[newClassId]) return;
    p.classId = newClassId;
    const st = computeTotalStats(p);
    p.curHp = st.hp;
    p.maxHp = st.hp;
    socket.emit('player:update', serializePlayer(p));
    broadcastDirectory();
  });

  socket.on('gear:equip', (itemId) => {
    const p = players.get(socket.id);
    if (!p) return;
    const idx = p.inventory.findIndex(i => i.id === itemId);
    if (idx === -1) return;
    const item = p.inventory.splice(idx, 1)[0];
    if (p.equipped[item.slot]) p.inventory.push(p.equipped[item.slot]);
    p.equipped[item.slot] = item;
    const st = computeTotalStats(p);
    p.maxHp = st.hp;
    p.curHp = Math.min(p.curHp, st.hp);
    socket.emit('player:update', serializePlayer(p));
  });

  socket.on('gear:reroll', (slot) => {
    const p = players.get(socket.id);
    if (!p || p.rerollStones < 1) return;
    const item = p.equipped[slot];
    if (!item) return;
    p.rerollStones -= 1;
    rerollItemLines(item);
    socket.emit('player:update', serializePlayer(p));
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
      leagues.set(id, { id, name: String(name).slice(0, 18), tag: String(tag).toUpperCase().slice(0, 4), members: new Set([p.nickname]), bossDamage: new Map(), warScore: 0 });
      p.leagueId = id;
    }
    socket.emit('player:update', serializePlayer(p));
    broadcastDirectory();
  });

  socket.on('instance:start', (mode) => {
    const p = players.get(socket.id);
    if (!p || p.currentBattleId || p.deadUntil) return;
    startBattleInstance(p, mode);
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
  console.log(`3D Realm Adventures Server running on port ${PORT}`);
});
