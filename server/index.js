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
app.get('/health', (_req, res) => res.json({ status: 'ok', mode: 'single_dungeon_mmo' }));
app.get('*', (_req, res) => {
  const p1 = path.join(rootDir, 'public', 'index.html');
  const p2 = path.join(rootDir, 'index.html');
  if (fs.existsSync(p1)) return res.sendFile(p1);
  if (fs.existsSync(p2)) return res.sendFile(p2);
  return res.status(404).send('index.html missing');
});

// WoW + Cabal Hybrid Skill Set (6 slots: 4 active abilities + Cabal Aura Mode + Heal/Guard)
const SKILL_BAR = [
  { id: 'sk1', name: 'Crescent Slash', style: 'CABAL', icon: '⚔️', cdMs: 1100, coeff: 1.45, color: 0x38bdf8, range: 7.5 },
  { id: 'sk2', name: 'Twin Lance Combo', style: 'CABAL', icon: '⚡', cdMs: 2800, coeff: 2.35, hits: 2, color: 0xf97316, range: 8.5 },
  { id: 'sk3', name: 'Mortal Strike', style: 'WOW', icon: '🩸', cdMs: 5200, coeff: 3.10, aoe: true, color: 0xef4444, range: 9.0 },
  { id: 'sk4', name: 'Astral Nova', style: 'WOW', icon: '🌌', cdMs: 9000, coeff: 4.40, aoe: true, color: 0xc084fc, range: 11.0 },
  { id: 'sk5', name: 'Battle Mode Aura', style: 'CABAL', icon: '🔥', cdMs: 14000, buffMs: 7000, color: 0xfacc15, range: 0 },
  { id: 'sk6', name: 'Renewal Ward', style: 'WOW', icon: '💚', cdMs: 8500, healPct: 0.28, shieldPct: 0.20, color: 0x22c55e, range: 0 }
];

function createDungeonState() {
  return {
    name: 'The Shattered Sanctum',
    stage: 1, // 1 = Mob Pack, 2 = Dungeon Boss
    mobKills: 0,
    mobs: [
      { id: 'm1', modelType: 'skeleton', name: 'Crypt Skeleton', lv: 10, x: -7, z: -12, hp: 42000, maxHp: 42000, atk: 260, def: 180, alive: true },
      { id: 'm2', modelType: 'slime', name: 'Abyss Slime', lv: 10, x: 0, z: -16, hp: 48000, maxHp: 48000, atk: 240, def: 210, alive: true },
      { id: 'm3', modelType: 'bat', name: 'Ruin Stalker', lv: 11, x: 7, z: -12, hp: 40000, maxHp: 40000, atk: 290, def: 160, alive: true }
    ],
    boss: {
      id: 'boss_main',
      modelType: 'dragon',
      name: 'Malakor, Sanctum Wyrm',
      lv: 15,
      x: 0,
      z: -24,
      hp: 420000,
      maxHp: 420000,
      atk: 540,
      def: 360,
      alive: true,
      nextAoeAt: Date.now() + 5000
    },
    aoes: [],
    dpsMap: new Map(), // socketId -> { name, totalDmg, startedAt }
    chat: [
      { sender: 'System', text: 'Entered The Shattered Sanctum! Clear the vanguard mobs or engage Malakor, Sanctum Wyrm.' }
    ]
  };
}

let dungeon = createDungeonState();
const players = new Map();

function pushDungeonChat(sender, text) {
  dungeon.chat.push({ sender, text });
  if (dungeon.chat.length > 35) dungeon.chat.shift();
  io.emit('chat:msg', { sender, text });
}

function getDpsBoard(now) {
  return Array.from(dungeon.dpsMap.values())
    .map(entry => {
      const sec = Math.max(1, (now - entry.startedAt) / 1000);
      return { name: entry.name, totalDmg: entry.totalDmg, dps: Math.round(entry.totalDmg / sec) };
    })
    .sort((a, b) => b.totalDmg - a.totalDmg)
    .slice(0, 6);
}

// 10Hz Authoritative Dungeon Loop
setInterval(() => {
  const now = Date.now();

  // Respawn trash mobs if all cleared and boss is still up
  const aliveMobs = dungeon.mobs.filter(m => m.alive);
  if (aliveMobs.length === 0 && dungeon.boss.alive) {
    dungeon.mobs.forEach(m => {
      m.alive = true;
      m.hp = m.maxHp;
    });
  }

  // Boss telegraphed red AoE slam
  if (dungeon.boss.alive && players.size > 0 && now >= dungeon.boss.nextAoeAt) {
    dungeon.boss.nextAoeAt = now + 6000;
    const sampleP = Array.from(players.values())[0];
    const tx = sampleP ? sampleP.x : 0;
    const tz = sampleP ? sampleP.z : -18;
    const aoe = { id: 'aoe_' + now, x: tx, z: tz, radius: 5.5, explodeAt: now + 1800, dmg: dungeon.boss.atk * 2.2 };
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
          let hitDmg = Math.max(25, Math.round(a.dmg * (500 / (500 + p.def))));
          if (p.shield > 0) {
            const abs = Math.min(p.shield, hitDmg);
            p.shield -= abs;
            hitDmg -= abs;
          }
          p.hp = Math.max(0, p.hp - hitDmg);
          io.emit('combat:dmg', { x: p.x, z: p.z, amount: hitDmg, isCrit: false, isEnemyHit: true });
          if (p.hp <= 0) {
            setTimeout(() => {
              const cur = players.get(p.id);
              if (cur) { cur.hp = cur.maxHp; cur.x = 0; cur.z = 8; }
            }, 3000);
          }
        }
      }
      dungeon.aoes.splice(i, 1);
    }
  }

  // If boss is slain, reset after 10s so players can keep testing
  if (!dungeon.boss.alive && dungeon.resetAt && now >= dungeon.resetAt) {
    dungeon = createDungeonState();
    pushDungeonChat('System', 'The Shattered Sanctum reset! New monsters and Malakor await.');
  }

  io.emit('dungeon:state', {
    name: dungeon.name,
    mobs: dungeon.mobs,
    boss: dungeon.boss,
    players: Array.from(players.values()).map(p => ({
      id: p.id, name: p.name, x: p.x, z: p.z, rotY: p.rotY, hp: p.hp, maxHp: p.maxHp, aura: now < (p.auraUntil || 0)
    })),
    dpsBoard: getDpsBoard(now)
  });
}, 100);

io.on('connection', (socket) => {
  socket.on('player:join', (rawName) => {
    const name = String(rawName || 'Adventurer').trim().slice(0, 14) || 'Adventurer';
    const player = {
      id: socket.id, name, x: (Math.random() * 4 - 2), z: 6, rotY: Math.PI,
      atk: 1450, def: 420, critChance: 0.32, critMult: 1.85,
      hp: 6500, maxHp: 6500, shield: 0, auraUntil: 0, cds: {}
    };
    players.set(socket.id, player);
    socket.emit('player:init', { player, skills: SKILL_BAR, chat: dungeon.chat });
    pushDungeonChat('System', `${name} joined The Shattered Sanctum.`);
  });

  socket.on('player:move', ({ x, z, rotY }) => {
    const p = players.get(socket.id);
    if (!p || p.hp <= 0) return;
    p.x = Math.max(-22, Math.min(22, Number(x) || 0));
    p.z = Math.max(-32, Math.min(16, Number(z) || 0));
    p.rotY = Number(rotY) || 0;
  });

  socket.on('player:cast', (skillId) => {
    const p = players.get(socket.id);
    if (!p || p.hp <= 0) return;
    const sk = SKILL_BAR.find(s => s.id === skillId);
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

    // Gather targets in range (boss + alive mobs)
    const candidates = [];
    if (dungeon.boss.alive) candidates.push({ kind: 'boss', ref: dungeon.boss, d: Math.hypot(dungeon.boss.x - p.x, dungeon.boss.z - p.z) });
    for (const m of dungeon.mobs) {
      if (m.alive) candidates.push({ kind: 'mob', ref: m, d: Math.hypot(m.x - p.x, m.z - p.z) });
    }
    candidates.sort((a, b) => a.d - b.d);

    const inRange = candidates.filter(c => c.d <= sk.range + 4.5);
    const targets = sk.aoe ? inRange : inRange.slice(0, 1);
    if (targets.length === 0) return;

    const auraMult = now < (p.auraUntil || 0) ? 1.35 : 1.0;
    const hitCount = sk.hits || 1;
    let totalCastDmg = 0;

    for (const t of targets) {
      for (let h = 0; h < hitCount; h++) {
        if (t.ref.hp <= 0) break;
        const isCrit = Math.random() < p.critChance;
        const armorMod = 700 / (700 + Math.max(0, t.ref.def - 260));
        const dmg = Math.max(1, Math.round(p.atk * sk.coeff * auraMult * armorMod * (isCrit ? p.critMult : 1.0)));
        t.ref.hp = Math.max(0, t.ref.hp - dmg);
        totalCastDmg += dmg;

        io.emit('combat:dmg', {
          x: t.ref.x, z: t.ref.z, amount: dmg, isCrit, isEnemyHit: false
        });

        if (t.ref.hp <= 0 && t.kind === 'mob') {
          t.ref.alive = false;
          dungeon.mobKills += 1;
        } else if (t.ref.hp <= 0 && t.kind === 'boss' && t.ref.alive) {
          t.ref.alive = false;
          dungeon.resetAt = now + 10000;
          pushDungeonChat('System', `🏆 ${t.ref.name} defeated by ${p.name}! Dungeon resets in 10s.`);
        }
      }
      io.emit('combat:vfx', { type: 'strike', x: p.x, z: p.z, tx: t.ref.x, tz: t.ref.z, color: sk.color, label: sk.name });
    }

    if (totalCastDmg > 0) {
      const rec = dungeon.dpsMap.get(p.id) || { name: p.name, totalDmg: 0, startedAt: now };
      rec.totalDmg += totalCastDmg;
      dungeon.dpsMap.set(p.id, rec);
    }
  });

  socket.on('chat:send', (rawText) => {
    const p = players.get(socket.id);
    if (!p) return;
    const text = String(rawText || '').trim().slice(0, 140);
    if (text) pushDungeonChat(p.name, text);
  });

  socket.on('disconnect', () => {
    players.delete(socket.id);
    dungeon.dpsMap.delete(socket.id);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`1-Dungeon WoW x Cabal MMORPG running on port ${PORT}`);
});
