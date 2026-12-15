const CLASSES = {
  tank: {
    id: 'tank',
    name: 'Vanguard Tank',
    icon: '🛡️',
    role: 'TANK',
    threatMultiplier: 4.0,
    base: { hp: 28000, def: 1400, atk: 2400, pen: 500, crit: 450, hit: 900, eva: 300, critRes: 650, bastion: 240, tenacity: 240, wound_control: 60, rapid_strike: 60, fierce_assault: 60, taming: 60 },
    skills: [
      { id: 'shield_slam', name: 'Shield Slam', cdMs: 2500, coeff: 1.45, threatBonus: 4000, type: 'damage' },
      { id: 'iron_taunt', name: 'Iron Bastion', cdMs: 7000, shieldPctHp: 0.22, type: 'shield' },
      { id: 'earth_shatter', name: 'Earth Shatter', cdMs: 11000, coeff: 2.70, aoe: true, type: 'damage' }
    ]
  },
  assassin: {
    id: 'assassin',
    name: 'Shadow Assassin',
    icon: '🗡️',
    role: 'MELEE_DPS',
    threatMultiplier: 1.0,
    base: { hp: 14500, def: 520, atk: 4200, pen: 1200, crit: 1650, hit: 1100, eva: 550, critRes: 280, wound_control: 450, rapid_strike: 240, fierce_assault: 120, bastion: 30, tenacity: 30, taming: 90 },
    skills: [
      { id: 'bloodlust', name: 'Bloodlust', cdMs: 2200, coeff: 1.95, type: 'damage' },
      { id: 'toxic_mist', name: 'Toxic Mist', cdMs: 5500, coeff: 2.35, aoe: true, type: 'damage' },
      { id: 'reality_collapse', name: 'Reality Collapse', cdMs: 10000, coeff: 4.30, type: 'damage' }
    ]
  },
  archer: {
    id: 'archer',
    name: 'Windrunner Archer',
    icon: '🏹',
    role: 'RANGED_DPS',
    threatMultiplier: 1.0,
    base: { hp: 13800, def: 480, atk: 4050, pen: 1350, crit: 1850, hit: 1250, eva: 450, critRes: 250, rapid_strike: 420, wound_control: 270, fierce_assault: 150, bastion: 30, tenacity: 30, taming: 90 },
    skills: [
      { id: 'piercing_arrow', name: 'Piercing Shot', cdMs: 2000, coeff: 1.80, bonusPenPct: 0.25, type: 'damage' },
      { id: 'arrow_rain', name: 'Volley of Stars', cdMs: 6000, coeff: 2.30, aoe: true, type: 'damage' },
      { id: 'deadeye_barrage', name: 'Deadeye Barrage', cdMs: 10500, coeff: 4.10, guaranteedCrit: true, type: 'damage' }
    ]
  },
  mage: {
    id: 'mage',
    name: 'Arcane Mage',
    icon: '🔮',
    role: 'MAGIC_DPS',
    threatMultiplier: 1.0,
    base: { hp: 13200, def: 450, atk: 4450, pen: 1500, crit: 1350, hit: 1150, eva: 350, critRes: 260, fierce_assault: 480, rapid_strike: 210, wound_control: 150, bastion: 30, tenacity: 30, taming: 60 },
    skills: [
      { id: 'arcane_bolt', name: 'Arcane Lance', cdMs: 2300, coeff: 1.90, type: 'damage' },
      { id: 'gravity_well', name: 'Gravity Singularity', cdMs: 6500, coeff: 2.50, aoe: true, type: 'damage' },
      { id: 'astral_cataclysm', name: 'Astral Cataclysm', cdMs: 11500, coeff: 4.70, aoe: true, type: 'damage' }
    ]
  },
  priest: {
    id: 'priest',
    name: 'Celestial Priest',
    icon: '✨',
    role: 'HEALER',
    threatMultiplier: 0.7,
    base: { hp: 18500, def: 780, atk: 3200, pen: 650, crit: 1100, hit: 1050, eva: 380, critRes: 480, taming: 360, tenacity: 180, bastion: 150, rapid_strike: 180, wound_control: 90, fierce_assault: 60 },
    skills: [
      { id: 'smite_ray', name: 'Radiant Smite', cdMs: 2400, coeff: 1.45, type: 'damage' },
      { id: 'holy_mend', name: 'Holy Mend', cdMs: 4200, healCoeff: 2.25, type: 'heal' },
      { id: 'divine_sanctuary', name: 'Divine Sanctuary', cdMs: 9500, healCoeff: 1.85, aoeAlly: true, atkBuffPct: 0.15, type: 'party_heal' }
    ]
  }
};

module.exports = { CLASSES };
