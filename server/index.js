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

app.get('/health', (_req, res) => res.json({ status: 'ok', dungeon: 'shattered_sanctum' }));
app.get('*', (_req, res) => {
  const candidates = [
    path.join(rootDir, 'public', 'index.html'),
    path.join(rootDir, 'index.html')
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) return res.sendFile(file);
  }
  return res.status(404).send('public/index.html not found');
});

// WoW + Cabal Hybrid Skill Bar
const SKILLS = [
  { id: 'sk1', key: '1', name: 'Crescent Slash', badge: 'CABAL', icon: '⚔️', cdMs: 1000, coeff: 1.4, color: 0x38bdf8, range: 7.5 },
  { id: 'sk2', key: '2', name: 'Twin Lance Combo', badge: 'CABAL', icon: '⚡', cdMs: 2600, coeff: 2.25, hits: 2, color: 0xf97316, range: 8.5 },
  { id: 'sk3', key: '3', name: 'Mortal Strike', badge: 'WOW', icon: '🩸', cdMs: 4800, coeff: 3.0, aoe: true, color: 0xef4444, range: 9.5 },
  { id: 'sk4', key: '4', name: 'Astral Nova', badge: 'WOW', icon: '🌌', cdMs: 8500, coeff: 4.2, aoe: true, color: 0xc084fc, range: 11.5 },
  { id: 'sk5', key: '5', name: 'Battle Aura', badge: 'CABAL', icon: '🔥', cdMs: 13000, buffMs: 7500, color: 0xfacc15, range: 0 },
  { id: 'sk6', key: '6', name: 'Renewal Ward', badge: 'WOW', icon: '💚', cdMs: 8000, healPct: 0.3, shieldPct: 0.22, color: 0x22c55e, range: 0 }
];

function createDungeon() {
  return {
    name: 'The Shattered Sanctum',
    mobs: [
      { id: 'mob_skel', archetype: 'skeleton', name: 'Crypt Skeleton', lv: 12, x: -6.5, z: -9, hp: 36000, maxHp: 36000, atk: 220, def: 140, alive: true },
      { id: 'mob_slime', archetype: 'slime', name: 'Abyss Slime', lv: 12, x: 0, z: -13, hp: 42000, maxHp: 42000, atk: 200, def: 170, alive: true },
      { id: 'mob_golem', archetype: 'golem', name: 'Ruin Gargoyle', lv: 14, x: 6.5, z: -9, hp: 48000, maxHp: 48000, atk: 260, def: 200, alive: true }
    ],
    boss: {
      id: 'boss_wyrm',
      archetype: 'dragon',
      name: 'Malakor, Sanctum Wyrm',
      lv: 18,
      x: 0,
      z: -22,
      hp: 360000,
      maxHp: 360000,
      atk: 460,
      def: 280,
      alive: true,
      nextAoeAt: Date.now() + 5500
    },
    aoes: [],
    dps: new Map(),
    chat: [
      { sender: 'System', text: 'Welcome to The Shattered Sanctum. Use WASD/Arrows, Joystick, or Tap Ground to move; press 1-6 or tap skills to fight.' }
    ],
    resetAt: 0
  };
}

let dungeon = createDungeon();
const players = new Map();

function broadcastChat(sender, text) {
  const entry = { sender, text, ts: Date.now() };
  dungeon.chat.push(entry);
  if (dungeon.chat.length > 40) dungeon.chat.shift();
  io.emit('chat:msg', entry);
}

function buildDpsList(now) {
  return Array.from(dungeon.dps.values())
    .map(d => {
      const elapsed = Math.max(1, (now - d.startedAt) / 1000);
      return { name: d.name, totalDmg: d.totalDmg, dps: Math.round(d.totalDmg / elapsed) };
    })
    .sort((a, b) => b.totalDmg - a.totalDmg)
    .slice(0, 6);
}

setInterval(() => {
  const now = Date.now();

  if (dungeon.mobs.every(m => !m.alive) && dungeon.boss.alive) {
    dungeon.mobs.forEach(m => {
      m.alive = true;
      m.hp = m.maxHp;
    });
  }

  // Boss telegraphed hazard zone (WoW-style dodge mechanic)
  if (dungeon.boss.alive && players.size > 0 && now >= dungeon.boss.nextAoeAt) {
    dungeon.boss.nextAoeAt = now + 6200;
    const sample = Array.from(players.values())[0];
    const aoe = {
      id: 'aoe_' + now,
      x: sample ? sample.x : 0,
      z: sample ? sample.z : -16,
      radius: 5.2,
      explodeAt: now + 1900,
      dmg: dungeon.boss.atk * 2.0
    };
    dungeon.aoes.push(aoe);
    io.emit('dungeon:aoeStart', aoe);
  }

  for (let i = dungeon.aoes.length - 1; i >= 0; i--) {
    const a = dungeon.aoes[i];
    if (now >= a.explodeAt) {
      io.emit('dungeon:aoeBlast', { id: a.id, x: a.x, z: a.z });
      for (const p of players.values()) {
        if (p.hp <= 0) continue;
        if (Math.hypot(p.x - a.x, p.z - a.z) <= a.radius) {
          let dmg = Math.max(20, Math.round(a.dmg * (550 / (550 + p.def))));
          if (p.shield > 0) {
            const abs = Math.min(p.shield, dmg);
            p.shield -= abs;
            dmg -= abs;
          }
          p.hp = Math.max(0, p.hp - dmg);
          io.emit('combat:dmg', { x: p.x, z: p.z, amount: dmg, isCrit: false, enemyHit: true });
          if (p.hp <= 0) {
            setTimeout(() => {
              const cur = players.get(p.id);
              if (cur) { cur.hp = cur.maxHp; cur.x = 0; cur.z = 7; }
            }, 2500);
          }
        }
      }
      dungeon.aoes.splice(i, 1);
    }
  }

  if (!dungeon.boss.alive && dungeon.resetAt && now >= dungeon.resetAt) {
    dungeon = createDungeon();
    broadcastChat('System', 'The Shattered Sanctum has reset for another run.');
  }

  io.emit('dungeon:state', {
    name: dungeon.name,
    mobs: dungeon.mobs,
    boss: dungeon.boss,
    players: Array.from(players.values()).map(p => ({
      id: p.id,
      name: p.name,
      x: p.x,
      z: p.z,
      rotY: p.rotY,
      hp: p.hp,
      maxHp: p.maxHp,
      aura: now < (p.auraUntil || 0)
    })),
    dpsBoard: buildDpsList(now)
  });
}, 100);

io.on('connection', (socket) => {
  socket.on('player:join', (rawName) => {
    const name = String(rawName || 'Adventurer').trim().slice(0, 14) || 'Adventurer';
    const p = {
      id: socket.id,
      name,
      x: (Math.random() * 4 - 2),
      z: 7,
      rotY: Math.PI,
      atk: 1550,
      def: 420,
      critChance: 0.34,
      critMult: 1.85,
      hp: 7000,
      maxHp: 7000,
      shield: 0,
      auraUntil: 0,
      cds: {}
    };
    players.set(socket.id, p);
    socket.emit('player:init', { player: p, skills: SKILLS, chat: dungeon.chat });
    broadcastChat('System', `${name} entered The Shattered Sanctum.`);
  });

  socket.on('player:move', ({ x, z, rotY }) => {
    const p = players.get(socket.id);
    if (!p || p.hp <= 0) return;
    p.x = Math.max(-21, Math.min(21, Number(x) || 0));
    p.z = Math.max(-29, Math.min(14, Number(z) || 0));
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
      io.emit('combat:vfx', { type: 'aura', x: p.x, z: p.z, color: sk.color, label: sk.name });
      return;
    }
    if (sk.healPct) {
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * sk.healPct));
      p.shield = Math.round(p.maxHp * (sk.shieldPct || 0));
      io.emit('combat:vfx', { type: 'heal', x: p.x, z: p.z, color: sk.color, label: sk.name });
      return;
    }

    const targetsPool = [];
    if (dungeon.boss.alive) {
      targetsPool.push({ kind: 'boss', ref: dungeon.boss, d: Math.hypot(dungeon.boss.x - p.x, dungeon.boss.z - p.z) });
    }
    for (const m of dungeon.mobs) {
      if (m.alive) {
        targetsPool.push({ kind: 'mob', ref: m, d: Math.hypot(m.x - p.x, m.z - p.z) });
      }
    }
    targetsPool.sort((a, b) => a.d - b.d);

    const reachable = targetsPool.filter(t => t.d <= sk.range + 5.0);
    const chosen = sk.aoe ? reachable : reachable.slice(0, 1);
    if (chosen.length === 0) return;

    const auraMult = now < (p.auraUntil || 0) ? 1.35 : 1.0;
    const hits = sk.hits || 1;
    let castTotal = 0;

    for (const t of chosen) {
      for (let i = 0; i < hits; i++) {
        if (t.ref.hp <= 0) break;
        const isCrit = Math.random() < p.critChance;
        const defMod = 650 / (650 + Math.max(0, t.ref.def - 240));
        const dmg = Math.max(1, Math.round(p.atk * sk.coeff * auraMult * defMod * (isCrit ? p.critMult : 1.0)));
        t.ref.hp = Math.max(0, t.ref.hp - dmg);
        castTotal += dmg;

        io.emit('combat:dmg', { x: t.ref.x, z: t.ref.z, amount: dmg, isCrit, enemyHit: false });

        if (t.ref.hp <= 0 && t.kind === 'mob') {
          t.ref.alive = false;
        } else if (t.ref.hp <= 0 && t.kind === 'boss' && t.ref.alive) {
          t.ref.alive = false;
          dungeon.resetAt = now + 10000;
          broadcastChat('System', `🏆 ${t.ref.name} defeated by ${p.name}! Resetting in 10s.`);
        }
      }
      io.emit('combat:vfx', { type: 'strike', x: p.x, z: p.z, tx: t.ref.x, tz: t.ref.z, color: sk.color, label: sk.name });
    }

    if (castTotal > 0) {
      const curDps = dungeon.dps.get(p.id) || { name: p.name, totalDmg: 0, startedAt: now };
      curDps.totalDmg += castTotal;
      dungeon.dps.set(p.id, curDps);
    }
  });

  socket.on('chat:send', (msg) => {
    const p = players.get(socket.id);
    if (!p) return;
    const clean = String(msg || '').trim().slice(0, 140);
    if (clean) broadcastChat(p.name, clean);
  });

  socket.on('disconnect', () => {
    players.delete(socket.id);
    dungeon.dps.delete(socket.id);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`1-Dungeon WoW x Cabal MMORPG Server listening on port ${PORT}`);
});
