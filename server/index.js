const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { CLASSES } = require('../shared/classes');
const { getMasteryBuckets, calculateHit, calculateHeal } = require('../shared/combatEngine');
const { generateGearDrop, rerollItemLines } = require('./lootGenerator');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 3000;
app.use(express.static(path.join(__dirname, '..', 'public')));
app.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

// In-Memory Authoritative State
const players = new Map(); // socket.id -> player
const leagues = new Map(); // leagueId -> { id, name, tag, members: Set(nickname), bossDamage: Map(nickname, dmg), warScore }
const activeBattles = new Map(); // roomId -> battle state

// Seed 2 starter Leagues so League Wars & League Boss work immediately
leagues.set('lg_nemesis', {
  id: 'lg_nemesis',
  name: 'Nemesis Order',
  tag: 'NS',
  members: new Set(),
  bossDamage: new Map(),
  warScore: 0
});
leagues.set('lg_eclipse', {
  id: 'lg_eclipse',
  name: 'Eclipse Vanguard',
  tag: 'EV',
  members: new Set(),
  bossDamage: new Map(),
  warScore: 0
});

// Global Open World Boss (respawns automatically 15s after death and drops gear!)
let worldBoss = createWorldBoss(1);

function createWorldBoss(tier = 1) {
  const maxHp = 1800000 * tier;
  return {
    tier,
    name: `Abyssal Sovereign (World Boss Lv.${70 + tier * 5})`,
    hp: maxHp,
    maxHp,
    atk: 2600 + tier * 350,
    def: 2200 + tier * 250,
    crit: 800,
    hit: 1400,
    eva: 300,
    critRes: 400,
    isNonAttackingBoss: false,
    alive: true,
    respawnAt: null,
    damageTable: new Map(), // socketId -> { nickname, classId, damage, threat }
    participants: new Set() // socketIds currently in Open World Boss arena
  };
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
  return {
    id: p.id,
    nickname: p.nickname,
    classId: p.classId,
    className: CLASSES[p.classId].name,
    icon: CLASSES[p.classId].icon,
    level: p.level,
    gold: p.gold,
    rerollStones: p.rerollStones,
    leagueId: p.leagueId,
    elo: p.elo,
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

function makeBot(roleClassId, idx, scale = 1.0) {
  const cls = CLASSES[roleClassId];
  const st = {};
  for (const [k, v] of Object.entries(cls.base)) {
    st[k] = Math.round(v * scale);
  }
  return {
    id: `bot_${roleClassId}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    isBot: true,
    nickname: `[AI] ${cls.name.split(' ')[1]} #${idx}`,
    classId: roleClassId,
    icon: cls.icon,
    threatMultiplier: cls.threatMultiplier,
    ...st,
    curHp: st.hp,
    maxHp: st.hp,
    shield: 0,
    cooldowns: {}
  };
}

function createCombatantFromPlayer(p) {
  const st = computeTotalStats(p);
  return {
    id: p.id,
    socketId: p.id,
    isBot: false,
    nickname: p.nickname,
    classId: p.classId,
    icon: CLASSES[p.classId].icon,
    ...st,
    curHp: st.hp,
    maxHp: st.hp,
    shield: 0,
    cooldowns: {}
  };
}

// Start an instanced battle (Dungeons, PvP Arenas, League Boss, League War)
function startBattleInstance(hostPlayer, mode) {
  const roomId = `battle_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  let teamA = [createCombatantFromPlayer(hostPlayer)];
  let teamB = [];
  let title = '';
  let isLeagueBoss = false;
  let isLeagueWar = false;

  // Gather any online human allies in same league/server who aren't busy if group mode
  const availableHumans = Array.from(players.values()).filter(
    other => other.id !== hostPlayer.id && !other.currentBattleId
  );

  const fillTeamA = (targetSize, preferredRoles) => {
    for (const h of availableHumans) {
      if (teamA.length >= targetSize) break;
      teamA.push(createCombatantFromPlayer(h));
    }
    let botIdx = 1;
    while (teamA.length < targetSize) {
      const role = preferredRoles[(teamA.length - 1) % preferredRoles.length];
      teamA.push(makeBot(role, botIdx++, 1.02));
    }
  };

  const fillEnemyPvpTeam = (targetSize) => {
    const roles = ['tank', 'priest', 'assassin', 'archer', 'mage'];
    for (let i = 0; i < targetSize; i++) {
      teamB.push(makeBot(roles[i % roles.length], i + 1, 1.0));
    }
  };

  if (mode === 'SOLO_DUNGEON') {
    title = 'Solo Dungeon — Crypt Sentinel';
    teamB = [{
      id: 'boss_solo', nickname: 'Crypt Sentinel', icon: '💀', isBoss: true,
      hp: 135000, curHp: 135000, maxHp: 135000, atk: 2100, def: 1200, crit: 500, hit: 1100, eva: 200, critRes: 250,
      skills: [{ id: 'cleave', name: 'Shadow Cleave', cdMs: 2600, coeff: 1.25, type: 'damage' }], cooldowns: {}
    }];
  } else if (mode === 'TRIO_DUNGEON') {
    title = '3-Man Dungeon — Serpent Altar';
    fillTeamA(3, ['tank', 'priest', 'archer']);
    teamB = [{
      id: 'boss_trio', nickname: 'Hydra Overlord (3-Man Boss)', icon: '🐍', isBoss: true,
      hp: 420000, curHp: 420000, maxHp: 420000, atk: 3200, def: 1750, crit: 700, hit: 1300, eva: 280, critRes: 350,
      skills: [
        { id: 'bite', name: 'Venom Fang', cdMs: 2200, coeff: 1.35, type: 'damage' },
        { id: 'nova', name: 'Acid Deluge (AoE)', cdMs: 6500, coeff: 0.95, aoe: true, type: 'damage' }
      ], cooldowns: {}
    }];
  } else if (mode === 'GROUP_DUNGEON') {
    title = '5-Man Group Dungeon — Dragon Citadel';
    fillTeamA(5, ['tank', 'priest', 'assassin', 'archer', 'mage']);
    teamB = [{
      id: 'boss_group', nickname: 'Ignis Dreadwyrm (5-Man Raid Boss)', icon: '🐉', isBoss: true,
      hp: 820000, curHp: 820000, maxHp: 820000, atk: 4100, def: 2200, crit: 850, hit: 1500, eva: 320, critRes: 450,
      skills: [
        { id: 'claw', name: 'Obsidian Claw', cdMs: 2000, coeff: 1.45, type: 'damage' },
        { id: 'breath', name: 'Inferno Breath (AoE)', cdMs: 6000, coeff: 1.15, aoe: true, type: 'damage' }
      ], cooldowns: {}
    }];
  } else if (mode === 'ARENA_1V1') {
    title = '1v1 PvP Arena';
    fillEnemyPvpTeam(1);
  } else if (mode === 'ARENA_3V3') {
    title = '3v3 PvP Arena';
    fillTeamA(3, ['tank', 'priest', 'assassin']);
    fillEnemyPvpTeam(3);
  } else if (mode === 'ARENA_5V5') {
    title = '5v5 PvP Arena';
    fillTeamA(5, ['tank', 'priest', 'assassin', 'archer', 'mage']);
    fillEnemyPvpTeam(5);
  } else if (mode === 'LEAGUE_BOSS') {
    title = 'League Boss — Winged God Altar (Non-Attacking Parse)';
    isLeagueBoss = true;
    teamB = [{
      id: 'boss_league', nickname: 'Winged God Idol (Non-Attacking)', icon: '🗿', isBoss: true, isNonAttackingBoss: true,
      hp: 50000000, curHp: 50000000, maxHp: 50000000, atk: 0, def: 800, crit: 0, hit: 0, eva: 0, critRes: 100,
      skills: [], cooldowns: {}
    }];
  } else if (mode === 'LEAGUE_WAR') {
    title = 'League War — 5v5 Crystal Conquest';
    isLeagueWar = true;
    fillTeamA(5, ['tank', 'priest', 'assassin', 'archer', 'mage']);
    fillEnemyPvpTeam(5);
  }

  const battle = {
    id: roomId,
    mode,
    title,
    isLeagueBoss,
    isLeagueWar,
    teamA,
    teamB,
    threatTable: {},
    totalHostDamage: 0,
    hostSocketId: hostPlayer.id,
    startedAt: Date.now(),
    maxDurationMs: isLeagueBoss ? 25000 : 60000,
    logs: [`⚔️ ${title} started!`]
  };

  hostPlayer.currentBattleId = roomId;
  activeBattles.set(roomId, battle);
  return battle;
}

// 500ms Authoritative Combat Loop for all active instances + Open World Boss
setInterval(() => {
  const now = Date.now();

  // 1. Tick Instanced Battles
  for (const [roomId, b] of activeBattles.entries()) {
    const aliveA = b.teamA.filter(u => u.curHp > 0);
    const aliveB = b.teamB.filter(u => u.curHp > 0);
    const elapsed = now - b.startedAt;

    if (aliveA.length === 0 || aliveB.length === 0 || elapsed >= b.maxDurationMs) {
      finishBattle(b, aliveA.length > 0 && (aliveB.length === 0 || b.isLeagueBoss));
      activeBattles.delete(roomId);
      continue;
    }

    // Team A acts
    for (const actor of aliveA) {
      const skills = CLASSES[actor.classId].skills;
      const readySkill = skills.find(s => !actor.cooldowns[s.id] || now >= actor.cooldowns[s.id]) || skills[0];
      actor.cooldowns[readySkill.id] = now + readySkill.cdMs;

      if (readySkill.type === 'shield') {
        const sh = Math.round(actor.maxHp * readySkill.shieldPctHp);
        actor.shield += sh;
        b.logs.unshift(`${actor.icon} ${actor.nickname} casts ${readySkill.name} (+${sh.toLocaleString()} Shield)`);
      } else if (readySkill.type === 'heal' || readySkill.type === 'party_heal') {
        const targets = readySkill.aoeAlly
          ? aliveA
          : [aliveA.slice().sort((x, y) => x.curHp / x.maxHp - y.curHp / y.maxHp)[0]];
        for (const t of targets) {
          const h = calculateHeal(actor, readySkill);
          t.curHp = Math.min(t.maxHp, t.curHp + h.amount);
          if (readySkill.atkBuffPct) t.tempAtkBuffPct = readySkill.atkBuffPct;
        }
        b.logs.unshift(`${actor.icon} ${actor.nickname} heals allies with ${readySkill.name}!`);
      } else {
        const targets = readySkill.aoe ? aliveB : [aliveB[0]];
        for (const target of targets) {
          if (target.curHp <= 0) continue;
          const hit = calculateHit(actor, target, readySkill);
          applyDamageWithShield(target, hit.amount);
          b.threatTable[actor.id] = (b.threatTable[actor.id] || 0) + hit.threat;
          if (actor.socketId === b.hostSocketId) b.totalHostDamage += hit.amount;
          if (!hit.isMiss) {
            b.logs.unshift(
              `${actor.icon} ${actor.nickname} [${readySkill.name}] → ${target.nickname}: ${hit.amount.toLocaleString()}${hit.isCrit ? ' 💥CRIT!' : ''}`
            );
          }
        }
      }
    }

    // Team B acts (unless Non-Attacking League Boss!)
    for (const enemy of aliveB) {
      if (enemy.isNonAttackingBoss || enemy.curHp <= 0) continue;
      const skills = enemy.isBoss ? enemy.skills : CLASSES[enemy.classId].skills;
      const readySkill = skills.find(s => !enemy.cooldowns[s.id] || now >= enemy.cooldowns[s.id]) || skills[0];
      enemy.cooldowns[readySkill.id] = now + readySkill.cdMs;

      if (readySkill.type === 'heal' || readySkill.type === 'party_heal') {
        const low = aliveB.slice().sort((x, y) => x.curHp / x.maxHp - y.curHp / y.maxHp)[0];
        const h = calculateHeal(enemy, readySkill);
        low.curHp = Math.min(low.maxHp, low.curHp + h.amount);
      } else {
        // Bosses target highest threat (Tank!), PvP enemies target lowest HP or frontliner
        const orderedTargets = aliveA.slice().sort(
          (x, y) => (b.threatTable[y.id] || 0) - (b.threatTable[x.id] || 0)
        );
        const targets = readySkill.aoe ? aliveA : [orderedTargets[0]];
        for (const target of targets) {
          if (target.curHp <= 0) continue;
          const hit = calculateHit(enemy, target, readySkill);
          applyDamageWithShield(target, hit.amount);
        }
      }
    }

    b.logs = b.logs.slice(0, 14);
    io.to(b.hostSocketId).emit('battle:tick', {
      id: b.id,
      title: b.title,
      mode: b.mode,
      isLeagueBoss: b.isLeagueBoss,
      totalHostDamage: b.totalHostDamage,
      timeLeftSec: Math.max(0, Math.ceil((b.maxDurationMs - elapsed) / 1000)),
      teamA: b.teamA.map(u => ({ nickname: u.nickname, icon: u.icon, curHp: u.curHp, maxHp: u.maxHp, shield: u.shield })),
      teamB: b.teamB.map(u => ({ nickname: u.nickname, icon: u.icon, curHp: u.curHp, maxHp: u.maxHp, shield: u.shield })),
      logs: b.logs
    });
  }

  // 2. Tick Global Open World Boss
  tickOpenWorldBoss(now);
}, 600);

function applyDamageWithShield(unit, dmg) {
  if (unit.shield > 0) {
    const absorbed = Math.min(unit.shield, dmg);
    unit.shield -= absorbed;
    dmg -= absorbed;
  }
  unit.curHp = Math.max(0, unit.curHp - dmg);
}

function finishBattle(b, victory) {
  const host = players.get(b.hostSocketId);
  if (!host) return;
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
    rewardText = `League Boss Parse Complete! Total Damage: ${b.totalHostDamage.toLocaleString()} (+3 Reroll Stones)`;
  } else if (victory) {
    if (b.mode.startsWith('ARENA_')) {
      const key = b.mode === 'ARENA_1V1' ? 'v1' : b.mode === 'ARENA_3V3' ? 'v3' : 'v5';
      host.elo[key] += 25;
      host.gold += 350;
      rewardText = `Victory in ${b.title}! +25 ELO & +350 Gold`;
    } else if (b.isLeagueWar) {
      const lg = leagues.get(host.leagueId);
      if (lg) lg.warScore += 100;
      droppedItem = generateGearDrop('War', 8, 'artifact_node');
      host.inventory.unshift(droppedItem);
      rewardText = `League War Victory! +100 League War Points & Artifact Node Drop!`;
    } else {
      // Solo / 3-Man / 5-Man Dungeons drop gear!
      const bonus = b.mode === 'GROUP_DUNGEON' ? 10 : b.mode === 'TRIO_DUNGEON' ? 5 : 0;
      droppedItem = generateGearDrop('Dungeon', bonus);
      host.inventory.unshift(droppedItem);
      host.rerollStones += 2;
      rewardText = `Cleared ${b.title}! Looted ${droppedItem.name} + 2 Reroll Stones`;
    }
  } else {
    rewardText = `Defeated in ${b.title}. Upgrade or equip stronger gear & Mastery buckets!`;
  }

  io.to(host.id).emit('battle:end', { victory, rewardText, droppedItem, player: serializePlayer(host) });
  broadcastWorldState();
}

function tickOpenWorldBoss(now) {
  if (!worldBoss.alive) {
    if (now >= worldBoss.respawnAt) {
      worldBoss = createWorldBoss(worldBoss.tier + 1);
      io.emit('worldboss:chat', `🔥 ${worldBoss.name} has spawned in the Open World!`);
    }
    broadcastWorldBoss();
    return;
  }

  for (const sid of Array.from(worldBoss.participants)) {
    const p = players.get(sid);
    if (!p) {
      worldBoss.participants.delete(sid);
      continue;
    }
    const actor = createCombatantFromPlayer(p);
    const skills = CLASSES[p.classId].skills.filter(s => s.type === 'damage');
    const skill = skills[Math.floor(Math.random() * skills.length)] || CLASSES[p.classId].skills[0];
    const hit = calculateHit(actor, worldBoss, skill);

    worldBoss.hp = Math.max(0, worldBoss.hp - hit.amount);
    const rec = worldBoss.damageTable.get(p.id) || { nickname: p.nickname, classId: p.classId, damage: 0 };
    rec.damage += hit.amount;
    worldBoss.damageTable.set(p.id, rec);

    if (worldBoss.hp <= 0) break;
  }

  if (worldBoss.hp <= 0 && worldBoss.alive) {
    worldBoss.alive = false;
    worldBoss.respawnAt = now + 12000;

    // Sort contributors and drop gear to ALL participants!
    const ranked = Array.from(worldBoss.damageTable.entries())
      .sort((a, b) => b[1].damage - a[1].damage);

    ranked.forEach(([sid, info], idx) => {
      const p = players.get(sid);
      if (!p) return;
      const rankBonus = idx === 0 ? 16 : idx < 3 ? 10 : 4;
      const gear = generateGearDrop('WorldBoss', rankBonus);
      p.inventory.unshift(gear);
      p.rerollStones += 4;
      io.to(sid).emit('worldboss:loot', {
        rank: idx + 1,
        damage: info.damage,
        item: gear,
        player: serializePlayer(p)
      });
    });

    io.emit('worldboss:chat', `🏆 ${worldBoss.name} slain! Top DPS: ${ranked[0]?.[1]?.nickname || 'Hero'} — Gear distributed!`);
  }

  broadcastWorldBoss();
}

function broadcastWorldBoss() {
  const leaderboard = Array.from(worldBoss.damageTable.values())
    .sort((a, b) => b.damage - a.damage)
    .slice(0, 8);

  io.emit('worldboss:state', {
    name: worldBoss.name,
    hp: worldBoss.hp,
    maxHp: worldBoss.maxHp,
    alive: worldBoss.alive,
    respawnInSec: worldBoss.respawnAt ? Math.max(0, Math.ceil((worldBoss.respawnAt - Date.now()) / 1000)) : 0,
    activeFighters: worldBoss.participants.size,
    leaderboard
  });
}

function broadcastWorldState() {
  const leagueList = Array.from(leagues.values()).map(l => ({
    id: l.id,
    name: l.name,
    tag: l.tag,
    memberCount: l.members.size,
    warScore: l.warScore,
    bossBoard: Array.from(l.bossDamage.entries())
      .map(([nickname, damage]) => ({ nickname, damage }))
      .sort((a, b) => b.damage - a.damage)
      .slice(0, 5)
  }));

  const onlineList = Array.from(players.values()).map(p => ({
    nickname: p.nickname,
    classId: p.classId,
    icon: CLASSES[p.classId].icon,
    elo1v1: p.elo.v1
  }));

  io.emit('world:overview', { leagues: leagueList, onlinePlayers: onlineList });
}

io.on('connection', (socket) => {
  socket.on('player:join', ({ nickname, classId }) => {
    const cleanNick = String(nickname || 'Hero_' + socket.id.slice(0, 4)).trim().slice(0, 18);
    const validClass = CLASSES[classId] ? classId : 'assassin';

    const starterWeapon = generateGearDrop('Starter', 2, 'weapon');
    const starterArtifact = generateGearDrop('Starter', 6, 'artifact_node');

    const player = {
      id: socket.id,
      nickname: cleanNick,
      classId: validClass,
      level: 80,
      gold: 1000,
      rerollStones: 10,
      leagueId: 'lg_nemesis',
      elo: { v1: 1000, v3: 1000, v5: 1000 },
      equipped: {
        weapon: starterWeapon,
        helm: null,
        chest: null,
        boots: null,
        ring: null,
        artifact_node: starterArtifact
      },
      inventory: [],
      currentBattleId: null
    };

    leagues.get('lg_nemesis').members.add(cleanNick);
    players.set(socket.id, player);

    socket.emit('player:ready', serializePlayer(player));
    broadcastWorldState();
    broadcastWorldBoss();
  });

  socket.on('player:switchClass', (newClassId) => {
    const p = players.get(socket.id);
    if (!p || !CLASSES[newClassId]) return;
    p.classId = newClassId;
    socket.emit('player:update', serializePlayer(p));
    broadcastWorldState();
  });

  socket.on('gear:equip', (itemId) => {
    const p = players.get(socket.id);
    if (!p) return;
    const idx = p.inventory.findIndex(i => i.id === itemId);
    if (idx === -1) return;
    const item = p.inventory.splice(idx, 1)[0];
    if (p.equipped[item.slot]) {
      p.inventory.push(p.equipped[item.slot]);
    }
    p.equipped[item.slot] = item;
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
    if (p.leagueId && leagues.get(p.leagueId)) {
      leagues.get(p.leagueId).members.delete(p.nickname);
    }
    if (leagueId && leagues.get(leagueId)) {
      p.leagueId = leagueId;
      leagues.get(leagueId).members.add(p.nickname);
    } else if (name && tag) {
      const id = 'lg_' + Math.random().toString(36).slice(2, 8);
      leagues.set(id, {
        id,
        name: String(name).slice(0, 22),
        tag: String(tag).toUpperCase().slice(0, 4),
        members: new Set([p.nickname]),
        bossDamage: new Map(),
        warScore: 0
      });
      p.leagueId = id;
    }
    socket.emit('player:update', serializePlayer(p));
    broadcastWorldState();
  });

  socket.on('battle:start', (mode) => {
    const p = players.get(socket.id);
    if (!p || p.currentBattleId) return;
    startBattleInstance(p, mode);
  });

  socket.on('worldboss:toggle', (join) => {
    const p = players.get(socket.id);
    if (!p) return;
    if (join) worldBoss.participants.add(socket.id);
    else worldBoss.participants.delete(socket.id);
    broadcastWorldBoss();
  });

  socket.on('disconnect', () => {
    const p = players.get(socket.id);
    if (p) {
      if (p.leagueId && leagues.get(p.leagueId)) {
        leagues.get(p.leagueId).members.delete(p.nickname);
      }
      worldBoss.participants.delete(socket.id);
      players.delete(socket.id);
      broadcastWorldState();
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Realm Adventures Server running on port ${PORT}`);
});
