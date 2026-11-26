const COULOMB_CONSTANT = 1.43996448;
const AMU_MEV = 931.49410242;
const HBARC_MEV_FM = 197.3269804;
const CLUSTER_BINDING_MEV = Object.freeze({
  "α + t": 2.467,
  "α + d": 1.474,
  "t + ³He": 15.795
});

function createChannel(spec) {
  const capturedMass = spec.projectileMass - spec.ejectileMass;
  const reducedClusterMass = (spec.ejectileMass * capturedMass) / spec.projectileMass;
  const clusterBindingEnergy = spec.clusterBindingEnergy ?? CLUSTER_BINDING_MEV[spec.clusterForm] ?? 2.5;
  const clusterKappa = Math.sqrt(2 * reducedClusterMass * AMU_MEV * clusterBindingEnergy) / HBARC_MEV_FM;
  return Object.freeze({
    ...spec,
    clusterBindingEnergy,
    clusterKappa,
    alphaMass: spec.ejectileMass,
    alphaCharge: spec.ejectileCharge,
    labEnergy: spec.defaultLabEnergy,
    coulombConstant: COULOMB_CONSTANT,
    amu: AMU_MEV
  });
}

export const REACTION_CHANNELS = Object.freeze([
  createChannel({
    id: "7Li_209Bi_t_alpha",
    label: "⁷Li + ²⁰⁹Bi → α + ²¹²Po*",
    projectile: "⁷Li",
    target: "²⁰⁹Bi",
    clusterForm: "α + t",
    captured: "t",
    ejectile: "α",
    residue: "²¹²Po",
    projectileMass: 7,
    targetMass: 209,
    ejectileMass: 4,
    residueMass: 212,
    projectileCharge: 3,
    targetCharge: 83,
    ejectileCharge: 2,
    residueCharge: 84,
    defaultLabEnergy: 40.02,
    minLabEnergy: 20,
    maxLabEnergy: 70
  }),
  createChannel({
    id: "7Li_232Th_t_alpha",
    label: "⁷Li + ²³²Th → α + ²³⁵Pa*",
    projectile: "⁷Li",
    target: "²³²Th",
    clusterForm: "α + t",
    captured: "t",
    ejectile: "α",
    residue: "²³⁵Pa",
    projectileMass: 7,
    targetMass: 232,
    ejectileMass: 4,
    residueMass: 235,
    projectileCharge: 3,
    targetCharge: 90,
    ejectileCharge: 2,
    residueCharge: 91,
    defaultLabEnergy: 42.0,
    minLabEnergy: 22,
    maxLabEnergy: 75
  }),
  createChannel({
    id: "6Li_209Bi_d_alpha",
    label: "⁶Li(α+d) + ²⁰⁹Bi → α + ²¹¹Po*",
    projectile: "⁶Li",
    target: "²⁰⁹Bi",
    clusterForm: "α + d",
    captured: "d",
    ejectile: "α",
    residue: "²¹¹Po",
    projectileMass: 6,
    targetMass: 209,
    ejectileMass: 4,
    residueMass: 211,
    projectileCharge: 3,
    targetCharge: 83,
    ejectileCharge: 2,
    residueCharge: 84,
    defaultLabEnergy: 38.0,
    minLabEnergy: 20,
    maxLabEnergy: 70
  }),
  createChannel({
    id: "6Li_232Th_d_alpha",
    label: "⁶Li(α+d) + ²³²Th → α + ²³⁴Pa*",
    projectile: "⁶Li",
    target: "²³²Th",
    clusterForm: "α + d",
    captured: "d",
    ejectile: "α",
    residue: "²³⁴Pa",
    projectileMass: 6,
    targetMass: 232,
    ejectileMass: 4,
    residueMass: 234,
    projectileCharge: 3,
    targetCharge: 90,
    ejectileCharge: 2,
    residueCharge: 91,
    defaultLabEnergy: 40.0,
    minLabEnergy: 22,
    maxLabEnergy: 75
  }),
  createChannel({
    id: "6Li_209Bi_t_3He",
    label: "⁶Li(t+³He) + ²⁰⁹Bi → ³He + ²¹²Po*",
    projectile: "⁶Li",
    target: "²⁰⁹Bi",
    clusterForm: "t + ³He",
    captured: "t",
    ejectile: "³He",
    residue: "²¹²Po",
    projectileMass: 6,
    targetMass: 209,
    ejectileMass: 3,
    residueMass: 212,
    projectileCharge: 3,
    targetCharge: 83,
    ejectileCharge: 2,
    residueCharge: 84,
    defaultLabEnergy: 38.0,
    minLabEnergy: 20,
    maxLabEnergy: 70
  }),
  createChannel({
    id: "6Li_232Th_t_3He",
    label: "⁶Li(t+³He) + ²³²Th → ³He + ²³⁵Pa*",
    projectile: "⁶Li",
    target: "²³²Th",
    clusterForm: "t + ³He",
    captured: "t",
    ejectile: "³He",
    residue: "²³⁵Pa",
    projectileMass: 6,
    targetMass: 232,
    ejectileMass: 3,
    residueMass: 235,
    projectileCharge: 3,
    targetCharge: 90,
    ejectileCharge: 2,
    residueCharge: 91,
    defaultLabEnergy: 40.0,
    minLabEnergy: 22,
    maxLabEnergy: 75
  }),
  createChannel({
    id: "6Li_209Bi_3He_t",
    label: "⁶Li(t+³He) + ²⁰⁹Bi → t + ²¹²At*",
    projectile: "⁶Li",
    target: "²⁰⁹Bi",
    clusterForm: "t + ³He",
    captured: "³He",
    ejectile: "t",
    residue: "²¹²At",
    projectileMass: 6,
    targetMass: 209,
    ejectileMass: 3,
    residueMass: 212,
    projectileCharge: 3,
    targetCharge: 83,
    ejectileCharge: 1,
    residueCharge: 85,
    defaultLabEnergy: 38.0,
    minLabEnergy: 20,
    maxLabEnergy: 70
  }),
  createChannel({
    id: "6Li_232Th_3He_t",
    label: "⁶Li(t+³He) + ²³²Th → t + ²³⁵U*",
    projectile: "⁶Li",
    target: "²³²Th",
    clusterForm: "t + ³He",
    captured: "³He",
    ejectile: "t",
    residue: "²³⁵U",
    projectileMass: 6,
    targetMass: 232,
    ejectileMass: 3,
    residueMass: 235,
    projectileCharge: 3,
    targetCharge: 90,
    ejectileCharge: 1,
    residueCharge: 92,
    defaultLabEnergy: 40.0,
    minLabEnergy: 22,
    maxLabEnergy: 75
  })
]);

export const REACTION = REACTION_CHANNELS[0];

export function getReactionChannel(id) {
  return REACTION_CHANNELS.find((channel) => channel.id === id) ?? REACTION;
}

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

/**
 * Solve outgoing Coulomb hyperbola and laboratory kinematics for a given Df.
 * Returns null when Df <= 0, Ti < 0, Ef <= 0, or any derived quantity is non-finite.
 */
function solveOutgoingChannel({
  di,
  df,
  ti,
  ei,
  ki,
  kf,
  psiPerihelion,
  bSign,
  reducedMassOut,
  ejectileMass,
  centerOfMassVelocity
}) {
  if (!(di > 0 && df > 0 && ti >= 0 && ei > 0 && kf > 0)) {
    return null;
  }
  const qOpt = kf / df - ki / di;
  const ef = ei + qOpt;
  if (!(ef > 0)) {
    return null;
  }
  const lf = df * Math.sqrt(2 * reducedMassOut * ti);
  const eccentricityOut = Math.sqrt(1 + (2 * ef * lf * lf) / (reducedMassOut * kf * kf));
  const phiOut = Math.acos(Math.min(1, Math.max(-1, 1 / eccentricityOut)));
  const psiOut = psiPerihelion - bSign * phiOut;
  const centerOfMassMomentum = Math.sqrt(2 * reducedMassOut * ef);
  const px = centerOfMassMomentum * Math.cos(psiOut) + ejectileMass * centerOfMassVelocity;
  const py = centerOfMassMomentum * Math.sin(psiOut);
  const labMomentum = Math.hypot(px, py);
  const ejectileEnergy = (labMomentum * labMomentum) / (2 * ejectileMass);
  const thetaLab = Math.atan2(Math.abs(py), px) * (180 / Math.PI);

  if (![qOpt, ef, psiOut, ejectileEnergy, thetaLab].every(Number.isFinite)) {
    return null;
  }
  return { qOpt, ef, psiOut, ejectileEnergy, thetaLab };
}

/**
 * Derive pure semiclassical Coulomb matching kinematics for impact parameter b (fm)
 * and recoil shift d (fm) on a specified reaction channel.
 */
export function deriveGeometry(b, d, reactionInput = REACTION) {
  const projectileMass = reactionInput.projectileMass ?? REACTION.projectileMass;
  const targetMass = reactionInput.targetMass ?? REACTION.targetMass;
  const ejectileMass = reactionInput.ejectileMass ?? reactionInput.alphaMass ?? REACTION.ejectileMass;
  const residueMass = reactionInput.residueMass ?? REACTION.residueMass;
  const projectileCharge = reactionInput.projectileCharge ?? REACTION.projectileCharge;
  const targetCharge = reactionInput.targetCharge ?? REACTION.targetCharge;
  const ejectileCharge = reactionInput.ejectileCharge ?? reactionInput.alphaCharge ?? REACTION.ejectileCharge;
  const residueCharge = reactionInput.residueCharge ?? REACTION.residueCharge;
  const labEnergy = reactionInput.labEnergy ?? reactionInput.defaultLabEnergy ?? REACTION.labEnergy;
  const coulombConstant = reactionInput.coulombConstant ?? COULOMB_CONSTANT;
  const amu = reactionInput.amu ?? AMU_MEV;

  const totalMassIn = projectileMass + targetMass;
  const reducedMassOut = (ejectileMass * residueMass) / (ejectileMass + residueMass);
  const ki = coulombConstant * projectileCharge * targetCharge;
  const kf = coulombConstant * ejectileCharge * residueCharge;
  const ei = (labEnergy * targetMass) / totalMassIn;
  const ai = ki / (2 * ei);
  const di = ai + Math.sqrt(ai * ai + b * b);
  const df = di + d;
  const ti = ei - ki / di;
  const tf = ti;

  const eccentricityIn = Math.sqrt(1 + (b / ai) ** 2);
  const phiIn = Math.acos(Math.min(1, Math.max(-1, 1 / eccentricityIn)));
  const bSign = Math.sign(b);
  const psiPerihelion = b > 0 ? Math.PI - phiIn : b < 0 ? -Math.PI + phiIn : Math.PI;
  const centerOfMassVelocity = Math.sqrt(2 * projectileMass * labEnergy) / totalMassIn;

  const outgoing = solveOutgoingChannel({
    di,
    df,
    ti,
    ei,
    ki,
    kf,
    psiPerihelion,
    bSign,
    reducedMassOut,
    ejectileMass,
    centerOfMassVelocity
  });
  const reference = solveOutgoingChannel({
    di,
    df: di,
    ti,
    ei,
    ki,
    kf,
    psiPerihelion,
    bSign,
    reducedMassOut,
    ejectileMass,
    centerOfMassVelocity
  });

  const valid = Boolean(outgoing && reference);
  const qOpt = outgoing ? outgoing.qOpt : NaN;
  const ef = outgoing ? outgoing.ef : NaN;
  const ejectileEnergy = outgoing ? outgoing.ejectileEnergy : NaN;
  const thetaLab = outgoing ? outgoing.thetaLab : NaN;
  const psiOut = outgoing ? outgoing.psiOut : NaN;
  const referenceEjectileEnergy = reference ? reference.ejectileEnergy : NaN;
  const referenceThetaLab = reference ? reference.thetaLab : NaN;

  return {
    b,
    d,
    valid,
    ki,
    kf,
    ei,
    ai,
    di,
    df,
    qOpt,
    ef,
    ti,
    tf,
    psiOut,
    thetaLab,
    ejectileEnergy,
    alphaEnergy: ejectileEnergy,
    referenceThetaLab,
    referenceEjectileEnergy,
    referenceAlphaEnergy: referenceEjectileEnergy,
    amu
  };
}

