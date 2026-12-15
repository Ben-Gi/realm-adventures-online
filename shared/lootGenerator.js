const SLOTS = ['weapon', 'helm', 'chest', 'boots', 'ring', 'artifact_node'];
const MASTERY_POOL = ['wound_control', 'rapid_strike', 'fierce_assault', 'tenacity', 'bastion', 'taming'];

const RARITIES = [
  { id: 'mythic',    color: '#ff4d6d', weight: 6,  mult: 2.2, lines: 2 },
  { id: 'legendary', color: '#ff9f1c', weight: 18, mult: 1.65, lines: 2 },
  { id: 'epic',      color: '#9b5de5', weight: 36, mult: 1.3, lines: 2 },
  { id: 'rare',      color: '#00bbf9', weight: 40, mult: 1.0, lines: 1 }
];

const ARTIFACT_NAMES = [
  'Hydra Venom - Crippling',
  "Thief's Key - Cruelty",
  '20-Sided Die - Trick',
  'Aegis Core - Bastion'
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
    baseStats.atk = Math.round((450 + Math.random() * 250) * mult);
    baseStats.crit = Math.round((180 + Math.random() * 140) * mult);
    baseStats.pen = Math.round((160 + Math.random() * 140) * mult);
  } else if (slot === 'ring') {
    baseStats.atk = Math.round((260 + Math.random() * 160) * mult);
    baseStats.crit = Math.round((220 + Math.random() * 150) * mult);
    baseStats.hit = Math.round((150 + Math.random() * 100) * mult);
  } else if (slot === 'artifact_node') {
    baseStats.atk = Math.round((300 + Math.random() * 180) * mult);
    baseStats.hp = Math.round((1800 + Math.random() * 900) * mult);
  } else {
    baseStats.hp = Math.round((2200 + Math.random() * 1200) * mult);
    baseStats.def = Math.round((140 + Math.random() * 90) * mult);
    baseStats.atk = Math.round((140 + Math.random() * 80) * mult);
  }

  const rolledLines = [];
  for (let i = 0; i < rarity.lines; i++) {
    const stat = MASTERY_POOL[Math.floor(Math.random() * MASTERY_POOL.length)];
    const base = Math.round((55 + Math.random() * 65) * (mult / 1.4));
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
    : `${rarity.id.toUpperCase()} ${sourceName}${slot.toUpperCase()}`;

  return {
    id: 'item_' + Math.random().toString(36).slice(2, 10),
    slot,
    name: itemName,
    rarity: rarity.id,
    color: rarity.color,
    baseStats,
    rolledLines,
    durability: 1400 + Math.floor(Math.random() * 600)
  };
}

function rerollItemLines(item) {
  const tier = RARITIES.find(r => r.id === item.rarity) || RARITIES[2];
  item.rolledLines = [];
  for (let i = 0; i < tier.lines; i++) {
    const stat = MASTERY_POOL[Math.floor(Math.random() * MASTERY_POOL.length)];
    const base = Math.round((55 + Math.random() * 65) * (tier.mult / 1.4));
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

module.exports = { generateGearDrop, rerollItemLines };
