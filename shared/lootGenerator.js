const SLOTS = ['weapon', 'armor', 'ring', 'artifact_node'];
const MASTERY_POOL = ['wound_control', 'rapid_strike', 'fierce_assault', 'tenacity', 'bastion', 'taming'];

const RARITIES = [
  { id: 'mythic', color: '#ef4444', weight: 6, mult: 2.3, lines: 2 },
  { id: 'legendary', color: '#f59e0b', weight: 20, mult: 1.75, lines: 2 },
  { id: 'epic', color: '#a855f7', weight: 34, mult: 1.35, lines: 2 },
  { id: 'rare', color: '#38bdf8', weight: 40, mult: 1.0, lines: 1 }
];

function generateGearDrop(sourceName, level = 80, rankBoost = 0) {
  const totalW = RARITIES.reduce((sum, r) => sum + r.weight, 0);
  let roll = Math.random() * totalW - rankBoost;
  let rarity = RARITIES[RARITIES.length - 1];
  for (const r of RARITIES) {
    if (roll < r.weight) { rarity = r; break; }
    roll -= r.weight;
  }

  const slot = SLOTS[Math.floor(Math.random() * SLOTS.length)];
  const scale = level * 4.5 * rarity.mult;

  const baseStats = {};
  if (slot === 'weapon') {
    baseStats.atk = Math.round(scale * 1.8);
    baseStats.crit = Math.round(scale * 0.65);
    baseStats.pen = Math.round(scale * 0.55);
  } else if (slot === 'armor') {
    baseStats.hp = Math.round(scale * 9.5);
    baseStats.def = Math.round(scale * 0.85);
  } else if (slot === 'ring') {
    baseStats.atk = Math.round(scale * 1.1);
    baseStats.crit = Math.round(scale * 0.8);
  } else {
    baseStats.atk = Math.round(scale * 0.9);
    baseStats.pen = Math.round(scale * 0.7);
  }

  const rolledLines = [];
  for (let i = 0; i < rarity.lines; i++) {
    const stat = MASTERY_POOL[Math.floor(Math.random() * MASTERY_POOL.length)];
    const base = Math.round((45 + Math.random() * 75) * (rarity.mult / 1.4));
    const bonus = Number((base * 0.7).toFixed(1));
    rolledLines.push({ stat, base, bonus, total: Number((base + bonus).toFixed(1)) });
  }

  const slotNames = {
    weapon: 'Blade of the Abyss',
    armor: 'Dragonscale Plate',
    ring: 'Signet of Eternity',
    artifact_node: 'Hydra Venom Node'
  };

  return {
    id: 'itm_' + Math.random().toString(36).slice(2, 10),
    slot,
    name: `[${rarity.id.toUpperCase()}] ${slotNames[slot]}`,
    source: sourceName,
    rarity: rarity.id,
    color: rarity.color,
    baseStats,
    rolledLines
  };
}

module.exports = { generateGearDrop, MASTERY_POOL };
