function getMasteryBuckets(points) {
  return Math.floor(Math.max(0, Number(points) || 0) / 30);
}

function computeTotalStats(char) {
  const s = { ...char.baseStats };
  for (const item of Object.values(char.equipped || {})) {
    if (!item) continue;
    for (const [k, v] of Object.entries(item.baseStats || {})) {
      s[k] = (s[k] || 0) + v;
    }
    for (const line of item.rolledLines || []) {
      s[line.stat] = Number(((s[line.stat] || 0) + line.total).toFixed(1));
    }
  }
  return s;
}

function calculateHit(attacker, defender, skill) {
  // Layer 1: Base ATK
  const buffMult = 1 + (attacker.tempAtkBuffPct || 0);
  const effectiveAtk = (attacker.atk || 500) * buffMult;

  // Layer 2: PEN vs Target DEF (No deduction from ATK; excess PEN caps residual armor at 0)
  const penMult = 1 + (skill.bonusPenPct || 0);
  const effectivePen = (attacker.pen || 0) * penMult;
  const residualDef = Math.max(0, (defender.def || 0) - effectivePen);
  const mitigationLayer = 4000 / (4000 + residualDef);

  // Layer 3: Crit Layer (Crit vs Crit Res)
  const netCrit = Math.max(0, (attacker.crit || 0) - (defender.critRes || 0) * 0.5);
  const critChance = skill.guaranteedCrit ? 1.0 : Math.min(0.90, 0.08 + netCrit / (netCrit + 1800));
  const isCrit = Math.random() < critChance;
  const critBonusPct = (attacker.critBonus || 65) / 100;
  const critLayer = isCrit ? (1 + critBonusPct) : 1.0;

  // Layer 4: 30-Point Mastery Buckets (+1% per 30 points)
  const offBuckets =
    getMasteryBuckets(attacker.wound_control) +
    getMasteryBuckets(attacker.rapid_strike) +
    getMasteryBuckets(attacker.fierce_assault);
  const defBuckets = defender.isNonAttackingBoss
    ? 0
    : Math.floor((getMasteryBuckets(defender.tenacity) + getMasteryBuckets(defender.bastion)) * 0.5);
  const masteryLayer = Math.max(0.5, 1 + (offBuckets - defBuckets) * 0.01);

  // Layer 5: Skill Coefficient
  const raw = effectiveAtk * mitigationLayer * critLayer * masteryLayer * (skill.coeff || 1.0);
  const amount = Math.max(1, Math.round(raw));
  const threat = Math.round(amount * (attacker.threatMultiplier || 1.0) + (skill.threatBonus || 0));

  return { amount, isCrit, threat, offBuckets };
}

function calculateHeal(caster, skill) {
  const buckets = getMasteryBuckets(caster.taming) + getMasteryBuckets(caster.rapid_strike);
  const isCrit = Math.random() < Math.min(0.75, 0.1 + (caster.crit || 0) / 3000);
  const amount = Math.round(
    (caster.atk || 500) * (skill.healCoeff || 2.0) * (1 + buckets * 0.01) * (isCrit ? 1.5 : 1.0)
  );
  return { amount, isCrit };
}

module.exports = { getMasteryBuckets, computeTotalStats, calculateHit, calculateHeal };
