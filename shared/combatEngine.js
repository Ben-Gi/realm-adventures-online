function getMasteryBuckets(points) {
  return Math.floor(Math.max(0, Number(points) || 0) / 30);
}

function calculateHit(attacker, defender, skill, rng = Math.random) {
  const atkBonusPct = (attacker.atkBonus || 0) / 100;
  const buffPct = attacker.tempAtkBuffPct || 0;
  const effectiveAtk = attacker.atk * (1 + atkBonusPct + buffPct);

  // Layer 2: Penetration vs Defense (never subtracts from ATK; caps at 0 residual armor)
  const skillPenMult = 1 + (skill.bonusPenPct || 0);
  const effectivePen = (attacker.pen || 0) * skillPenMult;
  const residualDef = Math.max(0, (defender.def || 0) - effectivePen);
  const armorFactor = 6000 / (6000 + residualDef);
  const dmgRedFactor = Math.max(0.2, 1 - ((defender.dmgRed || 0) / 100));
  const mitigationLayer = armorFactor * dmgRedFactor;

  // Layer 3: Hit vs Evasion
  const netHit = Math.max(0, (attacker.hit || 500) - (defender.eva || 0) * 0.5);
  const hitChance = Math.min(1.0, 0.78 + netHit / (netHit + 3000));
  if (!defender.isNonAttackingBoss && rng() > hitChance) {
    return { amount: 0, isCrit: false, isMiss: true, threat: 0 };
  }

  // Layer 4: Crit vs Crit Res
  const netCrit = Math.max(0, (attacker.crit || 0) - (defender.critRes || 0) * 0.5);
  const critChance = skill.guaranteedCrit ? 1.0 : Math.min(0.95, 0.08 + netCrit / (netCrit + 3500));
  const isCrit = rng() < critChance;
  const critBonusMult = 1.65 + ((attacker.critBonus || 0) / 100);
  const critLayer = isCrit ? critBonusMult : 1.0;

  // Layer 5: 30-Point Mastery Buckets (+1% per 30 points)
  const offBuckets =
    getMasteryBuckets(attacker.wound_control) +
    getMasteryBuckets(attacker.rapid_strike) +
    getMasteryBuckets(attacker.fierce_assault);

  const defBuckets = defender.isNonAttackingBoss
    ? 0
    : Math.floor((getMasteryBuckets(defender.tenacity) + getMasteryBuckets(defender.bastion)) * 0.5);

  const masteryLayer = Math.max(0.5, 1 + (offBuckets - defBuckets) * 0.01);

  const rawDamage = effectiveAtk * mitigationLayer * critLayer * masteryLayer * (skill.coeff || 1.0);
  const finalDamage = Math.max(1, Math.round(rawDamage));
  const threat = Math.round(finalDamage * (attacker.threatMultiplier || 1.0) + (skill.threatBonus || 0));

  return { amount: finalDamage, isCrit, isMiss: false, threat, offBuckets };
}

function calculateHeal(caster, skill, rng = Math.random) {
  const isCrit = rng() < Math.min(0.75, 0.1 + (caster.crit || 0) / 5000);
  const buckets = getMasteryBuckets(caster.taming) + getMasteryBuckets(caster.rapid_strike);
  const amount = Math.round(
    caster.atk * (skill.healCoeff || 1.8) * (1 + buckets * 0.01) * (isCrit ? 1.5 : 1.0)
  );
  return { amount, isCrit };
}

module.exports = { getMasteryBuckets, calculateHit, calculateHeal };
