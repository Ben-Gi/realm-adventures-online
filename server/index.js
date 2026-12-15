const fs = require('fs');
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { CLASSES } = require('../shared/classes');
const { getMasteryBuckets, computeTotalStats, calculateHit, calculateHeal } = require('../shared/combatEngine');
const { generateGearDrop, MASTERY_POOL } = require('./lootGenerator');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Persistent JSON Database (auto-saves characters & leagues)
const DATA_FILE = path.join(__dirname, 'world_state.json');
let db = { characters: {}, leagues: { 'Nemesis': { name: 'Nemesis', tag: 'NS', members: [], warScore: 0, bossDamage: {} } } };
if (fs.existsSync(DATA_FILE)) {
  try { db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch (_) {}
}
function saveDb() {
  try { fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2)); } catch (_) {}
}

// Global Open World Boss (Respawns automatically & drops gear to contributors!)
let worldBoss = createWorldBoss(1);
function createWorldBoss(tier) {
  const maxHp = 450000 * tier;
  return {
    name: `Ancient Serpent God (Tier ${tier})`,
    tier,
    hp: maxHp,
    maxHp,
    def: 1100 + tier * 150,
    atk: 1350 + tier * 120,
    contributions: {}, // nickname -> damage+threat+healing
    fighters: new Set()
  };
}

// Active Combat Instances (Dungeons, Arenas, League Boss, League War)
const activeRooms = new Map();
const onlinePlayers = new Map(); // socket.id -> nickname

function makeFighterFromChar(char, team) {
  const cls = CLASSES[char.classId];
  const stats = computeTotalStats(char);
  return {
    id: char.nickname,
    name: char.nickname,
    isBot: false,
    classId: char.classId,
    icon: cls.icon,
    team,
    hp: stats.hp,
    maxHp: stats.hp,
    shield: 0,
    threat: 0,
    threatMultiplier: cls.threatMultiplier,
    skills: cls.skills,
    cooldowns: {},
    ...stats
  };
}

function makeAiCompanion(roleClassId, team, label, scale = 1.0) {
  const cls = CLASSES[roleClassId];
  const s = {};
  for (const [k, v] of Object.entries(cls.base)) s[k] = Math.round(v * scale);
  return {
    id: `${label}_${Math.random().toString(36).slice(2, 6)}`,
    name: label,
    isBot: true,
    classId: roleClassId,
    icon: cls.icon,
    team,
    hp: s.hp,
    maxHp: s.hp,
    shield: 0,
    threat: 0,
    threatMultiplier: cls.threatMultiplier,
    skills: cls.skills,
    cooldowns: {},
    ...s
  };
}

function buildInstance(mode, hostChar, partyChars = []) {
  const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const teamA = [makeFighterFromChar(hostChar, 'A'), ...partyChars.map(c => makeFighterFromChar(c, 'A'))];
  let teamB = [];
  let title = '';
  let timeLimitSec = 90;

  if (mode === 'SOLO_DUNGEON') {
    title = 'Solo Dungeon — Abyssal Crypt';
    teamB = [makeBossEntity('Crypt Warden', 95000, 750, 1150, false)];
  } else if (mode === 'TRIO_DUNGEON') {
    title = '3-Man Dungeon — Serpent Sanctum';
    const fillRoles = ['tank', 'priest', 'archer'].filter(r => !teamA.some(p => p.classId === r));
    while (teamA.length < 3) {
      const r = fillRoles.shift() || 'mage';
      teamA.push(makeAiCompanion(r, 'A', `[Ally] ${CLASSES[r].name}`, 1.05));
    }
    teamB = [makeBossEntity('Sanctum Hydra', 260000, 1050, 1550, false)];
  } else if (mode === 'GROUP_DUNGEON') {
    title = '5-Man Group Dungeon — Dragon Nest';
    const needed = ['tank', 'priest', 'assassin', 'archer', 'mage'];
    while (teamA.length < 5) {
      const r = needed.find(x => !teamA.some(p => p.classId === x)) || 'archer';
      teamA.push(makeAiCompanion(r, 'A', `[Party] ${CLASSES[r].name}`, 1.1));
    }
    teamB = [makeBossEntity('Ignis the Dread Dragon', 520000, 1250, 1850, false)];
  } else if (mode === 'ARENA_1V1' || mode === 'ARENA_3V3' || mode === 'ARENA_5V5') {
    const size = mode === 'ARENA_1V1' ? 1 : mode === 'ARENA_3V3' ? 3 : 5;
    title = `PvP Arena (${size}v${size} Ranked)`;
    const pool = ['tank', 'priest', 'assassin', 'archer', 'mage'];
    while (teamA.length < size) {
      const r = pool[teamA.length % pool.length];
      teamA.push(makeAiCompanion(r, 'A', `[Team] ${CLASSES[r].name}`, 1.05));
    }
    // Match against real online characters' snapshots or balanced Arena rivals
    const allSaved = Object.values(db.characters).filter(c => c.nickname !== hostChar.nickname);
    for (let i = 0; i < size; i++) {
      if (allSaved[i]) {
        const rival = makeFighterFromChar(allSaved[i], 'B');
        rival.name = `[Rival] ${rival.name}`;
        teamB.push(rival);
      } else {
        const r = pool[(i + 2) % pool.length];
        teamB.push(makeAiCompanion(r, 'B', `[Arena] ${CLASSES[r].name}`, 1.05));
      }
    }
  } else if (mode === 'LEAGUE_BOSS') {
    title = 'League Boss — Winged God Altar (Non-Attacking Parse)';
    timeLimitSec = 45;
    teamB = [makeBossEntity('Winged God Altar', 999999999, 400, 0, true)];
  } else if (mode === 'LEAGUE_WAR') {
    title = `League War (5v5 Conquest) — [${hostChar.league || 'Free'}] vs [Apex]`;
    const pool = ['tank', 'priest', 'assassin', 'archer', 'mage'];
    while (teamA.length < 5) {
      const r = pool[teamA.length % pool.length];
      teamA.push(makeAiCompanion(r, 'A', `[League] ${CLASSES[r].name}`, 1.12));
    }
    for (let i = 0; i < 5; i++) {
      const r = pool[i % pool.length];
      teamB.push(makeAiCompanion(r, 'B', `[Apex] ${CLASSES[r].name}`, 1.10));
    }
  }

  return {
    id: roomId,
    mode,
    title,
    hostNickname: hostChar.nickname,
    startedAt: Date.now(),
    timeLimitSec,
    teamA,
    teamB,
    logs: [`⚔️ Entered ${title}!`],
    totalHeroDamage: 0,
    status: 'active'
  };
}

function makeBossEntity(name, hp, def, atk, isNonAttacking) {
  return {
    id: 'boss_main',
    name,
    isBot: true,
    isBoss: true,
    isNonAttackingBoss: isNonAttacking,
    icon: isNonAttacking ? '🏛️' : '🐉',
    team: 'B',
    hp,
    maxHp: hp,
    def,
    atk,
    pen: 400,
    crit: 350,
    critRes: 200,
    shield: 0,
    threat: 0,
    skills: isNonAttacking
      ? []
      : [
          { id: 'boss_cleave', name: 'Abyssal Strike', cdMs: 2600, coeff: 1.35, type: 'damage' },
          { id: 'boss_nova', name: 'Cataclysmic Roar', cdMs: 7500, coeff: 1.15, aoe: true, type: 'damage' }
        ],
    cooldowns: {}
  };
}

// 500ms Authoritative Combat Tick Loop
setInterval(() => {
  const now = Date.now();

  // 1. Process Instanced Rooms (Dungeons, Arenas, League Boss, League Wars)
  for (const [roomId, room] of activeRooms.entries()) {
    if (room.status !== 'active') continue;
    const elapsedSec = Math.floor((now - room.startedAt) / 1000);
    const aliveA = room.teamA.filter(u => u.hp > 0);
    const aliveB = room.teamB.filter(u => u.hp > 0);

    if (aliveA.length === 0 || aliveB.length === 0 || elapsedSec >= room.timeLimitSec) {
      finishRoom(room, aliveA.length > 0 && (aliveB.length === 0 || room.mode === 'LEAGUE_BOSS'));
      activeRooms.delete(roomId);
      continue;
    }

    for (const unit of [...aliveA, ...aliveB]) {
      if (unit.hp <= 0 || !unit.skills.length) continue;
      const allies = unit.team === 'A' ? room.teamA.filter(u => u.hp > 0) : room.teamB.filter(u => u.hp > 0);
      const enemies = unit.team === 'A' ? room.teamB.filter(u => u.hp > 0) : room.teamA.filter(u => u.hp > 0);
      if (!enemies.length) break;

      const readySkill = unit.skills.find(sk => !unit.cooldowns[sk.id] || now >= unit.cooldowns[sk.id]);
      if (!readySkill) continue;
      unit.cooldowns[readySkill.id] = now + readySkill.cdMs;

      if (readySkill.type === 'taunt_shield') {
        const gain = Math.round(unit.maxHp * readySkill.shieldPctHp);
        unit.shield += gain;
        unit.threat += 8000;
        pushLog(room, `${unit.icon} ${unit.name} casts ${readySkill.name} (+${gain} Shield & Taunt!)`);
      } else if (readySkill.type === 'heal_lowest') {
        const target = [...allies].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
        const heal = calculateHeal(unit, readySkill);
        target.hp = Math.min(target.maxHp, target.hp + heal.amount);
        pushLog(room, `✨ ${unit.name} heals ${target.name} for +${heal.amount.toLocaleString()}${heal.isCrit ? ' CRIT!' : ''}`);
      } else if (readySkill.type === 'party_heal') {
        const heal = calculateHeal(unit, readySkill);
        allies.forEach(a => {
          a.hp = Math.min(a.maxHp, a.hp + heal.amount);
          a.tempAtkBuffPct = readySkill.atkBuffPct ||
