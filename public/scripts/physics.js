export const REACTION = Object.freeze({
  projectileMass: 7,
  targetMass: 209,
  alphaMass: 4,
  residueMass: 212,
  projectileCharge: 3,
  targetCharge: 83,
  alphaCharge: 2,
  residueCharge: 84,
  labEnergy: 40.02,
  coulombConstant: 1.43996448,
  amu: 931.49410242
});

export const NUCLEAR_RADIUS_R0 = 1.2;

export const NUCLEAR_CHARGE_RADII = Object.freeze({
  3: 1.7591,
  4: 1.6785,
  7: 2.39,
  209: 5.51
});

export function nuclearRadius(massNumber) {
  return NUCLEAR_CHARGE_RADII[massNumber] ?? NUCLEAR_RADIUS_R0 * Math.cbrt(massNumber);
}

export function deriveGeometry(b, d) {
  const reducedMassIn = REACTION.projectileMass * REACTION.targetMass / (REACTION.projectileMass + REACTION.targetMass);
  const reducedMassOut = REACTION.alphaMass * REACTION.residueMass / (REACTION.alphaMass + REACTION.residueMass);
  const ki = REACTION.coulombConstant * REACTION.projectileCharge * REACTION.targetCharge;
  const kf = REACTION.coulombConstant * REACTION.alphaCharge * REACTION.residueCharge;
  const ei = REACTION.labEnergy * REACTION.targetMass / (REACTION.projectileMass + REACTION.targetMass);
  const ai = ki / (2 * ei);
  const di = ai + Math.sqrt(ai * ai + b * b);
  const df = di + d;
  const qOpt = kf / df - ki / di;
  const ef = ei + qOpt;
  const ti = ei - ki / di;
  const tf = ti;
  const eccentricityIn = Math.sqrt(1 + (b / ai) ** 2);
  const phiIn = Math.acos(1 / eccentricityIn);
  const psiPerihelion = b > 0 ? Math.PI - phiIn : b < 0 ? -Math.PI + phiIn : Math.PI;
  const lf = df * Math.sqrt(2 * reducedMassOut * tf);
  const eccentricityOut = Math.sqrt(1 + 2 * ef * lf * lf / (reducedMassOut * kf * kf));
  const phiOut = Math.acos(1 / eccentricityOut);
  const psiOut = psiPerihelion - Math.sign(b) * phiOut;
  const centerOfMassMomentum = Math.sqrt(2 * reducedMassOut * ef);
  const centerOfMassVelocity = Math.sqrt(2 * REACTION.projectileMass * REACTION.labEnergy) / (REACTION.projectileMass + REACTION.targetMass);
  const px = centerOfMassMomentum * Math.cos(psiOut) + REACTION.alphaMass * centerOfMassVelocity;
  const py = centerOfMassMomentum * Math.sin(psiOut);
  const labMomentum = Math.hypot(px, py);
  const alphaEnergy = labMomentum * labMomentum / (2 * REACTION.alphaMass);
  const referenceQ = kf / di - ki / di;
  const referenceEf = ei + referenceQ;
  const referenceLf = di * Math.sqrt(2 * reducedMassOut * ti);
  const referenceEccentricity = Math.sqrt(1 + 2 * referenceEf * referenceLf * referenceLf / (reducedMassOut * kf * kf));
  const referencePsiOut = psiPerihelion - Math.sign(b) * Math.acos(1 / referenceEccentricity);
  const referencePx = Math.sqrt(2 * reducedMassOut * referenceEf) * Math.cos(referencePsiOut) + REACTION.alphaMass * centerOfMassVelocity;
  const referencePy = Math.sqrt(2 * reducedMassOut * referenceEf) * Math.sin(referencePsiOut);
  const referenceAlphaEnergy = (referencePx * referencePx + referencePy * referencePy) / (2 * REACTION.alphaMass);

  return { b, d, ki, kf, ei, ai, di, df, qOpt, ef, ti, tf, alphaEnergy, referenceAlphaEnergy, amu: REACTION.amu };
}

