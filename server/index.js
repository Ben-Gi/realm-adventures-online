const fs = require('fs');
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const PORT = process.env.PORT || 3000;
const rootDir = path.join(__dirname, '..');

app.use(express.static(path.join(rootDir, 'public')));
app.use(express.static(rootDir));

app.get('/health', (_req, res) => res.json({ status: 'ok', modes: ['dungeon', 'pvp_1v1'] }));
app.get('*', (_req, res) => {
  const p1 = path.join(rootDir, 'public', 'index.html');
  const p2 = path.join(rootDir, 'index.html');
  if (fs.existsSync(p1)) return res.sendFile(p1);
  if (fs.existsSync(p2)) return res.sendFile(p2);
  return res.status(404).send('public/index.html not found');
});

const CLASS_PROFILES = {
  blader: {
    label: 'Blader',
    weaponLabel: 'Twin Swords',
    atk: 1550,
    def: 410,
    critChance: 0.38,
    critMult: 1.9,
    maxHp: 7200,
    skills: [
      { id: 'b1', key: '1', name: 'Crescent Slash', badge: 'CABAL', icon: '⚔️', cdMs: 900, coeff: 1.45, color: 0x38bdf8, range: 7.5 },
      { id: 'b2', key: '2', name: 'Blade Combo', badge: 'CABAL', icon: '⚡', cdMs: 2200, coeff: 2.35, hits: 2, color: 0xf97316, range: 8.5 },
      { id: 'b3', key: '3', name: 'Phantom Edge', badge: 'WOW', icon: '🌀', cdMs: 4400, coeff: 2.95, aoe: true, color: 0x60a5fa, range: 9.5 },
      { id: 'b4', key: '4', name: 'Crimson Sever', badge: 'CABAL', icon: '🗡️', cdMs: 7200, coeff: 3.85, hits: 2, color: 0xef4444, range: 8.5 },
      { id: 'b5', key: '5', name: 'Battle Aura', badge: 'CABAL', icon: '🔥', cdMs: 12000, buffMs: 7500, color: 0xfacc15, range: 0 },
      { id: 'b6', key: '6', name: 'Evasive Ward', badge: 'WOW', icon: '🛡️', cdMs: 8000, healPct: 0.22, shieldPct: 0.25, color: 0x22c55e, range: 0 }
    ]
  },
  wizard: {
    label: 'Wizard',
    weaponLabel: 'Arcane Staff',
    atk: 1680,
    def: 340,
    critChance: 0.35,
    critMult: 2.0,
    maxHp: 6400,
    skills: [
      { id: 'w1', key: '1', name: 'Arcane Bolt', badge: 'WOW', icon: '🔮', cdMs: 950, coeff: 1.5, color: 0xa855f7, range: 11.0 },
      { id: 'w2', key: '2', name: 'Frost Nova', badge: 'WOW', icon: '❄️', cdMs: 3200, coeff: 2.4, aoe: true, color: 0x67e8f9, range: 10.5 },
      { id: 'w3', key: '3', name: 'Chain Lightning', badge: 'CABAL', icon: '⚡', cdMs: 4800, coeff: 3.1, hits: 2, aoe: true, color: 0x38bdf8, range: 11.5 },
      { id: 'w4', key: '4', name: 'Meteor Burst', badge: 'WOW', icon: '☄️', cdMs: 8200, coeff: 4.3, aoe: true, color: 0xf97316, range: 12.0 },
      { id: 'w5', key: '5', name: 'Astral Aura', badge: 'CABAL', icon: '✨', cdMs: 12500, buffMs: 7500, color: 0xc084fc, range: 0 },
      { id: 'w6', key: '6', name: 'Mana Barrier', badge: 'WOW', icon: '💠', cdMs: 8000, healPct: 0.2, shieldPct: 0.32, color: 0x22c55e, range: 0 }
    ]
  },
  slayer: {
    label: 'Slayer',
    weaponLabel: 'Big Greatsword',
    atk: 1760,
    def: 460,
    critChance: 0.32,
    critMult: 1.95,
    maxHp: 8200,
    skills: [
      { id: 'sl1', key: '1', name: 'Greatsword Cleave', badge: 'CABAL', icon: '🗡️', cdMs: 1100, coeff: 1.65, aoe: true, color: 0xf97316, range: 8.5 },
      { id: 'sl2', key: '2', name: 'Execution Slam', badge: 'CABAL', icon: '💥', cdMs: 3000, coeff: 3.2, color: 0xef4444, range: 8.0 },
      { id: 'sl3', key: '3', name: 'Whirlwind Blade', badge: 'WOW', icon: '🌪️', cdMs: 5000, coeff: 3.3, aoe: true, color: 0x38bdf8, range: 10.0 },
      { id: 'sl4', key: '4', name: 'Ruin Breaker', badge: 'CABAL', icon: '🔥', cdMs: 8500, coeff: 4.4, aoe: true, color: 0xfacc15, range: 10.5 },
      { id: 'sl5', key: '5', name: 'Berserk Aura', badge: 'CABAL', icon: '💢', cdMs: 13000, buffMs: 7500, color: 0xf43f5e, range: 0 },
      { id: 'sl6', key: '6', name: 'Iron Resolve', badge: 'WOW', icon: '🛡️', cdMs: 8500, healPct: 0.26, shieldPct: 0.25, color: 0x22c55e, range: 0 }
    ]
  },
  priest: {
    label: 'Priest',
    weaponLabel: 'Sacred Staff',
    atk: 1320,
    def: 450,
    critChance: 0.3,
    critMult: 1.8,
    maxHp: 7400,
    skills: [
      { id: 'p1', key: '1', name: 'Holy Smite', badge: 'WOW', icon: '☀️', cdMs: 1000, coeff: 1.35, color: 0xfde047, range: 10.5 },
      { id: 'p2', key: '2', name: 'Greater Heal', badge: 'WOW', icon: '💚', cdMs: 2800, healPct: 0.36, color: 0x22c55e, range: 0 },
      { id: 'p3', key: '3', name: 'Sanctuary Nova', badge: 'WOW', icon: '✨', cdMs: 5500, healPct: 0.25, shieldPct: 0.22, aoe: true, color: 0x4ade80, range: 10.0 },
      { id: 'p4', key: '4', name: 'Judgment Ray', badge: 'WOW', icon: '⚡', cdMs: 6500, coeff: 3.1, aoe: true, color: 0x38bdf8, range: 11.0 },
      { id: 'p5', key: '5', name: 'Spirit Aura', badge: 'CABAL', icon: '🕊️', cdMs: 12000, buffMs: 8000, color: 0x34d399, range: 0 },
      { id: 'p6', key: '6', name: 'Divine Aegis', badge: 'WOW', icon: '🛡️', cdMs: 8500, healPct: 0.22, shieldPct: 0.38, color: 0x67e8f9, range: 0 }
    ]
  }
};

const ROOMS = [
  { id: 'r_entry', name: 'Entry Gate', minX: -9, maxX: 9, minZ: 4, maxZ: 18 },
  { id: 'r_skel_hall', name: 'Bone Hall', minX: -12, maxX: 12, minZ: -10, maxZ: 4 },
  { id: 'r_crypt_vault', name: 'Skeleton Crypt', minX: -12, maxX: 12, minZ: -24, maxZ: -10 },
  { id: 'r_boss_throne', name: 'Skeleton Lord Throne', minX: -14, maxX: 14, minZ: -42, maxZ: -24 }
];

function createSkeletonDungeon() {
  return {
    name: 'Catacombs of the Skeletons',
    mobs: [
      { id: 'skel_1', room: 'Bone Hall', archetype: 'skeleton_warrior', name: 'Bone Warrior', lv: 10, x: -5.5, z: -3, hp: 32000, maxHp: 32000, atk: 170, def: 120, alive: true },
      { id: 'skel_2', room: 'Bone Hall', archetype: 'skeleton_rogue', name: 'Crypt Stalker', lv: 11, x: 5.5, z: -4, hp: 28000, maxHp: 28000, atk: 195, def: 105, alive: true },
      { id: 'skel_3', room: 'Skeleton Crypt', archetype: 'skeleton_mage', name: 'Ruin Acolyte', lv: 13, x: -5.5, z: -17, hp: 36000, maxHp: 36000, atk: 220, def: 130, alive: true },
      { id: 'skel_4', room: 'Skeleton Crypt', archetype: 'skeleton_warrior', name: 'Iron Revenant', lv: 14, x: 5.5, z: -18, hp: 48000, maxHp: 48000, atk: 245, def: 185, alive: true }
    ],
    boss: {
      id: 'boss_skel_lord',
      room: 'Skeleton Lord Throne',
      archetype: 'skeleton_lord',
      name: 'Lord Vael, Sovereign Skeleton',
      lv: 18,
      x: 0,
      z: -33,
      hp: 290000,
      maxHp: 290000,
      atk: 390,
      def: 230,
      alive: true,
      nextAoeAt: Date.now() + 5500
    },
    aoes: [],
    dps: new Map(),
    resetAt: 0
  };
}

let dungeon = createSkeletonDungeon();
const players = new Map();
const duelBots = new Map();

function getProfile(classKey) {
  return CLASS_PROFILES[classKey] || CLASS_PROFILES.blader;
}

function getRoomForPos(x, z) {
  for (const r of ROOMS) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return r.name;
  }
  return 'Catacombs Corridor';
}

function buildDpsRanking(now) {
  return Array.from(dungeon.dps.values())
    .map(d => {
      const secs = Math.max(1, (now - d.startedAt) / 1000);
      return { name: d.name, className: d.className, totalDmg: d.totalDmg, dps: Math.round(d.totalDmg / secs) };
    })
    .sort((a, b) => b.totalDmg - a.totalDmg)
    .slice(0, 6);
}

setInterval(() => {
  const now = Date.now();

  if (dungeon.mobs.every(m => !m.alive) && dungeon.boss.alive) {
    dungeon.mobs.forEach(m => { m.alive = true; m.hp = m.maxHp; });
  }

  const dungeonPlayers = Array.from(players.values()).filter(p => p.mode === 'dungeon' && p.hp > 0);
  if (dungeon.boss.alive && dungeonPlayers.length > 0 && now >= dungeon.boss.nextAoeAt) {
    dungeon.boss.nextAoeAt = now + 6200;
    const targetP = dungeonPlayers[0];
    const aoe = {
      id: 'aoe_' + now,
      x: targetP.x,
      z: targetP.z,
      radius: 4.8,
      explodeAt: now + 1900,
      dmg: dungeon.boss.atk * 1.9
    };
    dungeon.aoes.push(aoe);
    io.emit('dungeon:aoeStart', aoe);
  }

  for (let i = dungeon.aoes.length - 1; i >= 0; i--) {
    const a = dungeon.aoes[i];
    if (now >= a.explodeAt) {
      io.emit('dungeon:aoeBlast', { id: a.id });
      for (const p of dungeonPlayers) {
        if (Math.hypot(p.x - a.x, p.z - a.z) <= a.radius) {
          let hit = Math.max(15, Math.round(a.dmg * (550 / (550 + p.def))));
          if (p.shield > 0) {
            const used = Math.min(p.shield, hit);
            p.shield -= used;
            hit -= used;
          }
          p.hp = Math.max(0, p.hp - hit);
          io.emit('combat:dmg', { x: p.x, z: p.z, amount: hit, isCrit: false, enemyHit: true });
          if (p.hp <= 0) {
            setTimeout(() => {
              const cur = players.get(p.id);
              if (cur && cur.mode === 'dungeon') { cur.hp = cur.maxHp; cur.x = 0; cur.z = 11; }
            }, 2200);
          }
        }
      }
      dungeon.aoes.splice(i, 1);
    }
  }

  for (const [sid, p] of players.entries()) {
    if (p.mode !== 'pvp_1v1' || p.hp <= 0) continue;
    let bot = duelBots.get(sid);
    if (!bot) {
      bot = { name: 'Arena Rival', classKey: 'slayer', x: 0, z: -7, hp: 9200, maxHp: 9200, atk: 245, def: 220, nextAtk: now + 1500 };
      duelBots.set(sid, bot);
    }
    const dx = p.x - bot.x;
    const dz = p.z - bot.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 3.2) {
      bot.x += (dx / dist) * 0.45;
      bot.z += (dz / dist) * 0.45;
    } else if (now >= bot.nextAtk && bot.hp > 0) {
      bot.nextAtk = now + 1600;
      const bDmg = Math.max(15, Math.round(bot.atk * (550 / (550 + p.def))));
      p.hp = Math.max(0, p.hp - bDmg);
      io.emit('combat:dmg', { x: p.x, z: p.z, amount: bDmg, isCrit: false, enemyHit: true });
      if (p.hp <= 0) {
        setTimeout(() => {
          const cur = players.get(sid);
          if (cur && cur.mode === 'pvp_1v1') {
            cur.hp = cur.maxHp; cur.x = 0; cur.z = 7;
            bot.hp = bot.maxHp; bot.x = 0; bot.z = -7;
          }
        }, 2200);
      }
    }
  }

  if (!dungeon.boss.alive && dungeon.resetAt && now >= dungeon.resetAt) {
    dungeon = createSkeletonDungeon();
  }

  io.emit('world:state', {
    rooms: ROOMS,
    dungeon: {
      name: dungeon.name,
      mobs: dungeon.mobs,
      boss: dungeon.boss
    },
    players: Array.from(players.values()).map(p => ({
      id: p.id,
      name: p.name,
      classKey: p.classKey,
      classLabel: p.classLabel,
      mode: p.mode,
      room: getRoomForPos(p.x, p.z),
      x: p.x,
      z: p.z,
      rotY: p.rotY,
      hp: p.hp,
      maxHp: p.maxHp,
      shield: p.shield,
      aura: now < (p.auraUntil || 0)
    })),
    duelBots: Array.from(duelBots.entries()).map(([sid, b]) => ({
      ownerId: sid, name: b.name, classKey: b.classKey, x: b.x, z: b.z, hp: b.hp, maxHp: b.maxHp
    })),
    dpsBoard: buildDpsRanking(now)
  });
}, 100);

function buildPlayerSession(socketId, name, classKey, mode) {
  const prof = getProfile(classKey);
  const chosenMode = mode === 'pvp_1v1' ? 'pvp_1v1' : 'dungeon';
  return {
    id: socketId,
    name: String(name || prof.label).trim().slice(0, 14) || prof.label,
    classKey: Object.keys(CLASS_PROFILES).includes(classKey) ? classKey : 'blader',
    classLabel: prof.label,
    mode: chosenMode,
    x: (Math.random() * 4 - 2),
    z: chosenMode === 'dungeon' ? 11 : 7,
    rotY: Math.PI,
    atk: prof.atk,
    def: prof.def,
    critChance: prof.critChance,
    critMult: prof.critMult,
    hp: prof.maxHp,
    maxHp: prof.maxHp,
    shield: 0,
    auraUntil: 0,
    cds: {}
  };
}

io.on('connection', (socket) => {
  socket.on('player:enter', ({ name, classKey, mode }) => {
    const p = buildPlayerSession(socket.id, name, classKey, mode);
    if (p.mode === 'pvp_1v1') {
      duelBots.set(socket.id, { name: 'Arena Rival', classKey: 'slayer', x: 0, z: -7, hp: 9200, maxHp: 9200, atk: 245, def: 220, nextAtk: Date.now() + 1500 });
    } else {
      duelBots.delete(socket.id);
    }
    players.set(socket.id, p);
    socket.emit('player:joined', { player: p, skills: getProfile(p.classKey).skills });
  });

  socket.on('player:move', ({ x, z, rotY }) => {
    const p = players.get(socket.id);
    if (!p || p.hp <= 0) return;
    p.x = Math.max(-11.5, Math.min(11.5, Number(x) || 0));
    p.z = Math.max(-39, Math.min(17, Number(z) || 0));
    p.rotY = Number(rotY) || 0;
  });

  socket.on('player:cast', (skillId) => {
    const p = players.get(socket.id);
    if (!p || p.hp <= 0) return;
    const prof = getProfile(p.classKey);
    const sk = prof.skills.find(s => s.id === skillId);
    if (!sk) return;
    const now = Date.now();
    if (p.cds[sk.id] && now < p.cds[sk.id]) return;
    p.cds[sk.id] = now + sk.cdMs;

    const auraMult = now < (p.auraUntil || 0) ? 1.35 : 1.0;

    if (sk.buffMs) {
      p.auraUntil = now + sk.buffMs;
      io.emit('combat:vfx', { x: p.x, z: p.z, tx: p.x, tz: p.z, color: sk.color, kind: 'aura' });
    }

    if (sk.healPct || sk.shieldPct) {
      const healed = sk.healPct ? Math.round(p.maxHp * sk.healPct * (p.classKey === 'priest' ? auraMult : 1.0)) : 0;
      if (healed > 0) {
        p.hp = Math.min(p.maxHp, p.hp + healed);
        io.emit('combat:dmg', { x: p.x, z: p.z, amount: healed, isCrit: p.classKey === 'priest', enemyHit: false, isHeal: true });
      }
      if (sk.shieldPct) {
        p.shield = Math.max(p.shield, Math.round(p.maxHp * sk.shieldPct * auraMult));
      }
      io.emit('combat:vfx', { x: p.x, z: p.z, tx: p.x, tz: p.z, color: sk.color, kind: 'heal' });
    }

    if (!sk.coeff) return;

    const hits = sk.hits || 1;
    let totalDone = 0;

    if (p.mode === 'pvp_1v1') {
      const bot = duelBots.get(socket.id);
      if (!bot || bot.hp <= 0) return;
      if (Math.hypot(bot.x - p.x, bot.z - p.z) > sk.range + 5) return;
      for (let i = 0; i < hits; i++) {
        if (bot.hp <= 0) break;
        const isCrit = Math.random() < p.critChance;
        const mod = 650 / (650 + Math.max(0, bot.def - 220));
        const dmg = Math.max(1, Math.round(p.atk * sk.coeff * auraMult * mod * (isCrit ? p.critMult : 1)));
        bot.hp = Math.max(0, bot.hp - dmg);
        totalDone += dmg;
        io.emit('combat:dmg', { x: bot.x, z: bot.z, amount: dmg, isCrit, enemyHit: false });
        if (bot.hp <= 0) {
          setTimeout(() => {
            const curBot = duelBots.get(socket.id);
            if (curBot) { curBot.hp = curBot.maxHp; curBot.x = 0; curBot.z = -7; }
          }, 2200);
        }
      }
      io.emit('combat:vfx', { x: p.x, z: p.z, tx: bot.x, tz: bot.z, color: sk.color, kind: 'strike' });
      return;
    }

    const pool = [];
    if (dungeon.boss.alive) {
      pool.push({ kind: 'boss', ref: dungeon.boss, d: Math.hypot(dungeon.boss.x - p.x, dungeon.boss.z - p.z) });
    }
    for (const m of dungeon.mobs) {
      if (m.alive) pool.push({ kind: 'mob', ref: m, d: Math.hypot(m.x - p.x, m.z - p.z) });
    }
    pool.sort((a, b) => a.d - b.d);

    const targets = sk.aoe
      ? pool.filter(t => t.d <= sk.range + 5.5)
      : pool.filter(t => t.d <= sk.range + 5.5).slice(0, 1);
    if (targets.length === 0) return;

    for (const t of targets) {
      for (let i = 0; i < hits; i++) {
        if (t.ref.hp <= 0) break;
        const isCrit = Math.random() < p.critChance;
        const mod = 650 / (650 + Math.max(0, t.ref.def - 220));
        const dmg = Math.max(1, Math.round(p.atk * sk.coeff * auraMult * mod * (isCrit ? p.critMult : 1)));
        t.ref.hp = Math.max(0, t.ref.hp - dmg);
        totalDone += dmg;
        io.emit('combat:dmg', { x: t.ref.x, z: t.ref.z, amount: dmg, isCrit, enemyHit: false });
        if (t.ref.hp <= 0 && t.kind === 'mob') t.ref.alive = false;
        else if (t.ref.hp <= 0 && t.kind === 'boss' && t.ref.alive) {
          t.ref.alive = false;
          dungeon.resetAt = now + 10000;
        }
      }
      io.emit('combat:vfx', { x: p.x, z: p.z, tx: t.ref.x, tz: t.ref.z, color: sk.color, kind: 'strike' });
    }

    if (totalDone > 0) {
      const rec = dungeon.dps.get(p.id) || { name: p.name, className: p.classLabel, totalDmg: 0, startedAt: now };
      rec.totalDmg += totalDone;
      dungeon.dps.set(p.id, rec);
    }
  });

  socket.on('disconnect', () => {
    players.delete(socket.id);
    duelBots.delete(socket.id);
    dungeon.dps.delete(socket.id);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Skeleton Dungeon + Class Skills + 1v1 PvP MMORPG running on port ${PORT}`);
});
