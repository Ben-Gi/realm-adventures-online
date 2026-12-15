const CLASSES = {
  tank: {
    id: 'tank',
    name: 'Vanguard Tank',
    icon: '🛡️',
    color: '#38bdf8',
    role: 'TANK',
    threatMultiplier: 3.5,
    base: { hp: 12000, def: 850, atk: 1200, pen: 300, crit: 250, hit: 400, eva: 200, critRes: 400, wound_control: 90, rapid_strike: 60, fierce_assault: 60, tenacity: 240, bastion: 300, taming: 60 },
    skills: [
      { id: 'shield_slam', name: 'Shield Slam', cdMs: 2800, coeff: 1.45, threatBonus: 3500, type: 'damage' },
      { id: 'iron_taunt', name: 'Iron Bastion', cdMs: 8000, shieldPctHp: 0.25, type: 'taunt_shield' },
      { id: 'earth_shatter', name: 'Earth Shatter', cdMs: 13000, coeff: 2.7, aoe: true, type: 'damage' }
    ]
  },
  assassin: {
    id: 'assassin',
    name: 'Shadow Assassin',
    icon: '🗡️',
    color: '#f43f5e',
    role: 'MELEE_DPS',
    threatMultiplier: 1.0,
    base: { hp: 6800, def: 340, atk: 2350, pen: 780, crit: 950, hit: 550, eva: 380, critRes: 180, wound_control: 420, rapid_strike: 240, fierce_assault: 120, tenacity: 60, bastion: 60, taming: 90 },
    skills: [
      { id: 'bloodlust', name: 'Bloodlust', cdMs: 2200, coeff: 1.95, type: 'damage' },
      { id: 'toxic_mist', name: 'Toxic Mist', cdMs: 6500, coeff: 2.35, aoe: true, type: 'damage' },
      { id: 'reality_collapse', name: 'Reality Collapse', cdMs: 12000, coeff: 4.30, type: 'damage' }
    ]
  },
  archer: {
    id: 'archer',
    name: 'Windrunner Archer',
    icon: '🏹',
    color: '#22c55e',
    role: 'RANGED_DPS',
    threatMultiplier: 1.0,
    base: { hp: 6500, def: 310, atk: 2280, pen: 820, crit: 1080, hit: 620, eva: 320, critRes: 160, wound_control: 270, rapid_strike: 390, fierce_assault: 150, tenacity: 60, bastion: 60, taming: 120 },
    skills: [
      { id: 'piercing_arrow', name: 'Piercing Shot', cdMs: 2100, coeff: 1.85, bonusPenPct: 0.25, type: 'damage' },
      { id: 'arrow_rain', name: 'Volley of Stars', cdMs: 7000, coeff: 2.25, aoe: true, type: 'damage' },
      { id: 'deadeye_barrage', name: 'Deadeye Barrage', cdMs: 12500, coeff: 4.10, guaranteedCrit: true, type: 'damage' }
    ]
  },
  mage: {
    id: 'mage',
    name: 'Arcane Mage',
    icon: '🔮',
    color: '#a855f7',
    role: 'MAGIC_DPS',
    threatMultiplier: 1.0,
    base: { hp: 6200, def: 290, atk: 2520, pen: 920, crit: 760, hit: 560, eva: 240, critRes: 170, wound_control: 180, rapid_strike: 210, fierce_assault: 450, tenacity: 60, bastion: 60, taming: 60 },
    skills: [
      { id: 'arcane_bolt', name: 'Arcane Lance', cdMs: 2400, coeff: 1.95, type: 'damage' },
      { id: 'gravity_well', name: 'Gravity Singularity', cdMs: 7500, coeff: 2.50, aoe: true, type: 'damage' },
      { id: 'astral_cataclysm', name: 'Astral Cataclysm', cdMs: 14000, coeff: 4.75, aoe: true, type: 'damage' }
    ]
  },
  priest: {
    id: 'priest',
    name: 'Celestial Priest',
    icon: '✨',
    color: '#facc15',
    role: 'HEALER',
    threatMultiplier: 0.8,
    base: { hp: 8200, def: 460, atk: 1750, pen: 420, crit: 680, hit: 500, eva: 260, critRes: 310, wound_control: 120, rapid_strike: 210, fierce_assault: 90, tenacity: 180, bastion: 180, taming: 300 },
    skills: [
      { id: 'holy_smite', name: 'Radiant Smite', cdMs: 2500, coeff: 1.50, type: 'damage' },
      { id: 'holy_mend', name: 'Holy Mend', cdMs: 4200, healCoeff: 2.35, type: 'heal_lowest' },
      { id: 'divine_sanctuary', name: 'Divine Sanctuary', cdMs: 11000, healCoeff: 2.90, atkBuffPct: 0.15, type: 'party_heal' }
    ]
  }
};

module.exports = { CLASSES };
