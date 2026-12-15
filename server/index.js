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

const SKILLS = [
  { id: 's1', key: '1', name: 'Crescent Slash', badge: 'CABAL', icon: '⚔️', cdMs: 950, coeff: 1.4, color: 0x38bdf8, range: 7.5 },
  { id: 's2', key: '2', name: 'Twin Combo', badge: 'CABAL', icon: '⚡', cdMs: 2400, coeff: 2.2, hits: 2, color: 0xf97316, range: 8.5 },
  { id: 's3', key: '3', name: 'Mortal Cleave', badge: 'WOW', icon: '🩸', cdMs: 4500, coeff: 2.9, aoe: true, color: 0xef4444, range: 9.0 },
  { id: 's4', key: '4', name: 'Frost Nova', badge: 'WOW', icon: '❄️', cdMs: 7500, coeff: 3.6, aoe: true, color: 0x67e8f9, range: 10.5 },
  { id: 's5', key: '5', name: 'Battle Aura', badge: 'CABAL', icon: '🔥', cdMs: 12000, buffMs: 7000, color: 0xfacc15, range: 0 },
  { id: 's6', key: '6', name: 'Healing Ward', badge: 'WOW', icon: '💚', cdMs: 7500, healPct: 0.3, shieldPct: 0.2, color: 0x22c55e, range: 0 }
];

const ROOMS = [
  { id: 'r_entry', name: 'Entry Hall', minX: -9, maxX: 9, minZ: 4, maxZ: 18 },
  { id: 'r_mobs_a', name: 'Bone Courtyard', minX: -12, maxX: 12, minZ: -10, maxZ: 4 },
  { id: 'r_mobs_b', name: 'Sunken Vault', minX: -12, maxX: 12, minZ: -24, maxZ: -10 },
  { id: 'r_boss', name: 'Boss Sanctum', minX: -14, maxX: 14, minZ: -42, maxZ: -24 }
];

function createDungeonInstance() {
  return {
    name: 'Sanctum Vaults',
    mobs: [
      { id: 'm_skel_1', room: 'Bone Courtyard', archetype: 'skeleton', name: 'Crypt Skeleton', lv: 8, x: -5, z: -3, hp: 28000, maxHp: 28000, atk: 160, def: 110, alive: true },
      { id: 'm_gob_1', room: 'Bone Courtyard', archetype: 'goblin', name: 'Ruin Goblin', lv: 9, x: 5, z: -4, hp: 26000, maxHp: 26000, atk: 175, def: 100, alive: true },
      { id: 'm_slime_1', room: 'Sunken Vault', archetype: 'slime', name: 'Ooze Slime', lv: 11, x: -5.5, z: -17, hp: 36000, maxHp: 36000, atk: 190, def: 150, alive: true },
      { id: 'm_golem_1', room: 'Sunken Vault', archetype: 'golem', name: 'Stone Warden', lv: 12, x: 5.5, z: -18, hp: 44000, maxHp: 44000, atk: 220, def: 190, alive: true }
    ],
    boss: {
      id: 'b_lich',
      room: 'Boss Sanctum',
      archetype: 'lich',
      name: 'Arch-Lich Malakor',
      lv: 16,
      x: 0,
      z: -33,
      hp: 260000,
      maxHp: 260000,
      atk: 380,
      def: 230,
      alive: true,
      nextAoeAt: Date.now() + 5500
    },
    aoes: [],
    dps: new Map(),
    resetAt: 0
  };
}

let dungeon = createDungeonInstance();
const players = new Map();
const duelBots = new Map();

function getRoomForPos(x, z) {
  for (const r of ROOMS) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return r.name;
  }
  return 'Dungeon Corridor';
}

function buildDpsRanking(now) {
  return Array.from(dungeon.dps.values())
    .map(d => {
      const secs = Math.max(1, (now - d.startedAt) / 1000);
      return { name: d.name, totalDmg: d.totalDmg, dps: Math.round(d.totalDmg / secs) };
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
      bot = { name: 'Arena Rival', archetype: 'knight_rival', x: 0, z: -7, hp: 9000, maxHp: 9000, atk: 240, def: 220, nextAtk: now + 1500 };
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
        io.emit('pvp:result', { targetId: sid, won: false });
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
    dungeon = createDungeonInstance();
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
      mode: p.mode,
      room: getRoomForPos(p.x, p.z),
      x: p.x,
      z: p.z,
      rotY: p.rotY,
      hp: p.hp,
      maxHp: p.maxHp,
      aura: now < (p.auraUntil || 0)
    })),
    duelBots: Array.from(duelBots.entries()).map(([sid, b]) => ({
      ownerId: sid, name: b.name, archetype: b.archetype, x: b.x, z: b.z, hp: b.hp, maxHp: b.maxHp
    })),
    dpsBoard: buildDpsRanking(now)
  });
}, 100);

io.on('connection', (socket) => {
  socket.on('player:enter', ({ name, mode }) => {
    const cleanName = String(name || 'Adventurer').trim().slice(0, 14) || 'Adventurer';
    const chosenMode = mode === 'pvp_1v1' ? 'pvp_1v1' : 'dungeon';
    const p = {
      id: socket.id,
      name: cleanName,
      mode: chosenMode,
      x: (Math.random() * 4 - 2),
      z: chosenMode === 'dungeon' ? 11 : 7,
      rotY: Math.PI,
      atk: 1500,
      def: 420,
      critChance: 0.34,
      critMult: 1.85,
      hp: 7500,
      maxHp: 7500,
      shield: 0,
      auraUntil: 0,
      cds: {}
    };
    if (chosenMode === 'pvp_1v1') {
      duelBots.set(socket.id, { name: 'Arena Rival', archetype: 'knight_rival', x: 0, z: -7, hp: 9000, maxHp: 9000, atk: 240, def: 220, nextAtk: Date.now() + 1500 });
    } else {
      duelBots.delete(socket.id);
    }
    players.set(socket.id, p);
    socket.emit('player:joined', { player: p, skills: SKILLS });
  });

  socket.on('player:move', ({ x, z, rotY }) => {
    const p = players.get(socket.id);
    if (!p || p.hp <= 0) return;
    p.x = Math.max(-14, Math.min(14, Number(x) || 0));
    p.z = Math.max(-41, Math.min(18, Number(z) || 0));
    p.rotY = Number(rotY) || 0;
  });

  socket.on('player:cast', (skillId) => {
    const p = players.get(socket.id);
    if (!p || p.hp <= 0) return;
    const sk = SKILLS.find(s => s.id === skillId);
    if (!sk) return;
    const now = Date.now();
    if (p.cds[sk.id] && now < p.cds[sk.id]) return;
    p.cds[sk.id] = now + sk.cdMs;

    if (sk.buffMs) {
      p.auraUntil = now + sk.buffMs;
      io.emit('combat:vfx', { x: p.x, z: p.z, tx: p.x, tz: p.z, color: sk.color });
      return;
    }
    if (sk.healPct) {
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * sk.healPct));
      p.shield = Math.round(p.maxHp * (sk.shieldPct || 0));
      io.emit('combat:vfx', { x: p.x, z: p.z, tx: p.x, tz: p.z, color: sk.color });
      return;
    }

    const auraMult = now < (p.auraUntil || 0) ? 1.35 : 1.0;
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
          io.emit('pvp:result', { targetId: socket.id, won: true });
          setTimeout(() => {
            const curBot = duelBots.get(socket.id);
            if (curBot) { curBot.hp = curBot.maxHp; curBot.x = 0; curBot.z = -7; }
          }, 2200);
        }
      }
      io.emit('combat:vfx', { x: p.x, z: p.z, tx: bot.x, tz: bot.z, color: sk.color });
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

    const targets = sk.aoe ? pool.filter(t => t.d <= sk.range + 5.5) : pool.filter(t => t.d <= sk.range + 5.5).slice(0, 1);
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
      io.emit('combat:vfx', { x: p.x, z: p.z, tx: t.ref.x, tz: t.ref.z, color: sk.color });
    }

    if (totalDone > 0) {
      const rec = dungeon.dps.get(p.id) || { name: p.name, totalDmg: 0, startedAt: now };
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
  console.log(`Multi-Room Dungeon + 1v1 PvP MMORPG running on port ${PORT}`);
});
