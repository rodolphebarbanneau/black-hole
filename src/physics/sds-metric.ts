import { PHYSICS_CONSTANTS } from './constants';

export const PHOTON_SPHERE_U = 1.5;
export const CHI_MSCO = 0.08; // Exact Stuchlik-Hledik stability limit (2/25)
export const VACUUM_B_CRIT = (3 * Math.sqrt(3)) / 2; // 2.598076211353316

export interface HorizonSolution {
  /** Whether distinct static-patch horizons exist (chi < 1) */
  hasHorizons: boolean;
  /** Black hole event horizon u_BH = r_BH / r_s (1.5 when chi >= 1) */
  uBH: number;
  /** Cosmological horizon u_cosmo = r_cosmo / r_s (Infinity at chi = 0, 1.5 when chi >= 1) */
  uCosmo: number;
  /** Unphysical negative cubic root u_- = -(u_BH + u_cosmo) */
  uNeg: number;
}

export interface CircularOrbitBounds {
  hasStableOrbits: boolean;
  uISCO: number;
  uOSCO: number;
}

export interface ObservatoryParams {
  /** Dimensionless convergence chi = H / H_crit in [0, 1.15] */
  chi: number;
  /** User-requested observer distance u = r_obs / r_s */
  uObsUser: number;
  /** When true, observer rides the flattest equilibrium shell u_eq(chi) */
  lockToEquilibrium: boolean;
  /** Base-10 log of black hole mass in solar masses (default 6.6 ~ Sgr A*) */
  log10SolarMasses: number;
}

export interface ObservatoryMetrics {
  chi: number;
  massKg: number;
  solarMasses: number;
  schwarzschildRadiusM: number;
  schwarzschildRadiusKm: number;
  criticalHubbleS: number;
  todayChi: number;
  hawkingTempVacuumK: number;
  boussoHawkingTempBHK: number;
  boussoHawkingTempCosmoK: number;
  horizons: HorizonSolution;
  uEq: number;
  uObs: number;
  fMax: number;
  fObs: number;
  /** Exterior-to-interior dilation contrast gamma(chi) = sqrt(max(0, 1 - chi^(2/3))) */
  dilationContrast: number;
  /** Local Einstein light-clock rate dtau / dt = sqrt(max(0, f(u_obs))) */
  localClockRate: number;
  /** Critical apparent shadow impact parameter b_crit / r_s */
  bCritRs: number;
  /** Optical circumference radius at observer R_opt(u_obs) / r_s */
  rOptObsRs: number;
  /** Apparent full shadow angular diameter in degrees (2 * alpha_shadow) */
  shadowDiameterDeg: number;
  /** Apparent shadow half-angle in radians */
  shadowHalfAngleRad: number;
  /** Exact fraction of the observer's full 4*pi sky subtended by the black hole horizon: (1 - cos(alpha_BH)) / 2 */
  bhSkyFraction: number;
  /** Exact fraction of the observer's full 4*pi sky subtended by the cosmological horizon/sky: 1 - bhSkyFraction */
  cosmoSkyFraction: number;
  /** Equilibrium observer shadow half-angle in degrees (0 -> 90 deg at Nariai) */
  eqShadowHalfAngleDeg: number;
  /** Christodoulou-Rovelli interior maximal 3-volume after 10 Gyr (km^3) */
  interiorVolumeKm3: number;
  /** Ratio of CR interior volume to apparent Euclidean sphere volume */
  interiorToApparentVolumeRatio: number;
  /** Number of Pluto-orbit Solar System spheres fitting inside the interior room */
  solarSystemsInside: number;
  /** Exact circular disk bounds (ISCO/OSCO) */
  diskBounds: CircularOrbitBounds;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Exact dimensionless Kottler / Schwarzschild-de Sitter lapse function:
 * f(u; chi) = 1 - 1/u - (4/27) * chi^2 * u^2, where u = r / r_s.
 */
export function metricLapse(u: number, chi: number): number {
  const safeU = Math.max(u, 1e-9);
  return 1 - 1 / safeU - (4 / 27) * chi * chi * safeU * safeU;
}

/**
 * Exact radial derivative df/du = 1/u^2 - (8/27) * chi^2 * u.
 * Preserves sign of u so negative unphysical root u_neg < 0 evaluates accurately for tortoise/Penrose partial fractions.
 */
export function metricLapseDerivative(u: number, chi: number): number {
  const safeU = Math.abs(u) < 1e-9 ? (u < 0 ? -1e-9 : 1e-9) : u;
  return 1 / (safeU * safeU) - (8 / 27) * chi * chi * safeU;
}

/**
 * Exact closed-form positive roots u_BH(chi) and u_cosmo(chi) of f(u; chi) = 0.
 * Uses Fuss-Catalan asymptotic expansion for chi < 1e-5 to avoid 0/0 cancellation.
 */
export function solveHorizons(chi: number): HorizonSolution {
  const c = Math.max(0, chi);
  if (c === 0) {
    return { hasHorizons: true, uBH: 1, uCosmo: Infinity, uNeg: -Infinity };
  }
  if (c >= 1) {
    return { hasHorizons: false, uBH: PHOTON_SPHERE_U, uCosmo: PHOTON_SPHERE_U, uNeg: -3 };
  }
  if (c < 1e-5) {
    const x = (4 / 27) * c * c;
    const uBH = 1 + x + 3 * x * x + 12 * x * x * x;
    const uCosmo = (3 * Math.sqrt(3)) / (2 * c) - 0.5 - (Math.sqrt(3) / 12) * c;
    return { hasHorizons: true, uBH, uCosmo, uNeg: -(uBH + uCosmo) };
  }

  const psi = Math.asin(c) / 3;
  const uBH = (3 / c) * Math.sin(psi);
  const uCosmo = (3 / c) * Math.sin(Math.PI / 3 - psi);
  return {
    hasHorizons: true,
    uBH,
    uCosmo,
    uNeg: -(uBH + uCosmo),
  };
}

/**
 * Exact gravitational-cosmological equilibrium radius u_eq(chi) = (3/2) * chi^(-2/3).
 * Equals Infinity at chi = 0 and 1.5 at chi = 1.
 */
export function equilibriumRadius(chi: number): number {
  const c = Math.max(0, chi);
  if (c < 1e-12) return Infinity;
  return 1.5 * Math.pow(c, -2 / 3);
}

/**
 * Exact peak lapse between the two horizons: f_max(chi) = 1 - chi^(2/3).
 * Strictly negative for chi > 1 (all of spacetime is in the f < 0 interior regime).
 */
export function maxLapse(chi: number): number {
  const c = Math.max(0, chi);
  return 1 - Math.pow(c, 2 / 3);
}

/**
 * Exterior-to-interior dilation contrast gamma(chi) = sqrt(max(0, 1 - chi^(2/3))) in [0, 1].
 * Equals the peak tangential light speed c_tan,max / c and maximum exterior light-clock rate.
 */
export function dilationContrast(chi: number): number {
  return Math.sqrt(Math.max(0, maxLapse(chi)));
}

/**
 * Exact critical shadow impact parameter b_crit / r_s = R_opt(1.5; chi) = 3*sqrt(3) / (2 * sqrt(1 - chi^2)).
 */
export function criticalImpactParameter(chi: number): number {
  const c = Math.max(0, chi);
  if (c >= 1) return Infinity;
  return VACUUM_B_CRIT / Math.sqrt(1 - c * c);
}

/**
 * Exact Abramowicz optical circumferential radius R_opt(u; chi) / r_s = u / sqrt(f(u; chi)).
 */
export function opticalRadius(u: number, chi: number): number {
  const f = metricLapse(u, chi);
  if (f <= 0) return Infinity;
  return u / Math.sqrt(f);
}

/**
 * Exact Perlick-Tsupko-Bisnovatyi-Kogan shadow angular half-angle (radians) for a static observer at uObs.
 * Returns pi/2 at the photon sphere u = 1.5 and at Nariai convergence chi >= 1.
 */
export function shadowHalfAngleRad(uObs: number, chi: number): number {
  const c = Math.max(0, chi);
  if (c >= 1) return Math.PI / 2;

  const f = metricLapse(uObs, c);
  if (f <= 0) return uObs < PHOTON_SPHERE_U ? Math.PI : uObs === PHOTON_SPHERE_U ? Math.PI / 2 : 0;

  const sinSq = clamp(((27 / 4) * f) / (uObs * uObs * (1 - c * c)), 0, 1);
  const base = Math.asin(Math.sqrt(sinSq));
  return uObs >= PHOTON_SPHERE_U ? base : Math.PI - base;
}

/**
 * Exact spherical-cap solid-angle fraction of the observer's full 4*pi sky:
 * Omega(alpha) / (4*pi) = (1 - cos(alpha)) / 2 in [0, 1].
 * Equals 0.5 at alpha = pi/2 (photon sphere u = 1.5 and Nariai limit chi -> 1^-),
 * and exceeds 0.5 strictly inside the photon sphere (u_BH < u_obs < 1.5).
 */
export function skySolidAngleFraction(halfAngleRad: number): number {
  return clamp(0.5 * (1 - Math.cos(clamp(halfAngleRad, 0, Math.PI))), 0, 1);
}

/**
 * Exact cancellation-free equilibrium observer shadow half-angle:
 * sin(alpha_eq) = sqrt(3) * chi^(2/3) / sqrt(1 + chi^(2/3) + chi^(4/3)).
 */
export function equilibriumShadowHalfAngleRad(chi: number): number {
  const c = Math.max(0, chi);
  if (c === 0) return 0;
  if (c >= 1) return Math.PI / 2;
  const x = Math.pow(c, 2 / 3);
  const sinVal = clamp((Math.sqrt(3) * x) / Math.sqrt(1 + x + x * x), 0, 1);
  return Math.asin(sinVal);
}

/**
 * Safely place the observer inside the active static patch (u_BH, u_cosmo)
 * so sliding chi -> 1 never pushes the observer outside the cosmological horizon.
 */
export function resolveObserverRadius(
  uObsUser: number,
  chi: number,
  lockToEquilibrium: boolean,
): number {
  const c = Math.max(0, chi);
  if (c >= 0.999999) return PHOTON_SPHERE_U;

  const { uBH, uCosmo } = solveHorizons(c);
  const uEq = equilibriumRadius(c);

  if (lockToEquilibrium) {
    return Number.isFinite(uEq) ? clamp(uEq, uBH + 1e-4, Math.min(uCosmo - 1e-4, 24)) : clamp(uObsUser, 1.05, 24);
  }

  const maxAllowed = Number.isFinite(uCosmo) ? Math.min(uEq, uCosmo - 0.06 * (uCosmo - uBH)) : 28;
  const minAllowed = uBH + Math.min(0.05, 0.08 * (Number.isFinite(uCosmo) ? uCosmo - uBH : 1));
  if (minAllowed >= maxAllowed) return uEq;
  return clamp(uObsUser, minAllowed, maxAllowed);
}

/**
 * Exact closed-form dimensionless tortoise optical radial coordinate r*(u) / r_s,
 * shifted so r*(1.5) = 0 for every chi in [0, 1).
 */
export function tortoiseCoordinate(u: number, chi: number): number {
  const c = Math.max(0, chi);
  if (c === 0) {
    if (u <= 1) return -Infinity;
    return u + Math.log(u - 1) - (1.5 + Math.log(0.5));
  }
  if (c >= 1) return 0;

  const { uBH, uCosmo, uNeg } = solveHorizons(c);
  if (u <= uBH) return -Infinity;
  if (u >= uCosmo) return Infinity;

  const fpBH = metricLapseDerivative(uBH, c);
  const fpCosmo = metricLapseDerivative(uCosmo, c); // negative
  const fpNeg = metricLapseDerivative(uNeg, c);

  const evalRaw = (val: number): number =>
    Math.log(val - uBH) / fpBH +
    Math.log(uCosmo - val) / fpCosmo +
    Math.log(val - uNeg) / fpNeg;

  return evalRaw(u) - evalRaw(PHOTON_SPHERE_U);
}

/**
 * Exact Stuchlik-Hledik (1999) circular geodesic stability polynomial:
 * S(u; chi) = u - 3 + (20/9)*chi^2*u^3 - (32/27)*chi^2*u^4 >= 0.
 * Stable circular orbits exist strictly for 0 <= chi < 0.08 (ISCO in [3, 3.75]).
 */
export function solveCircularOrbitBounds(chi: number): CircularOrbitBounds {
  const c = Math.max(0, chi);
  if (c === 0) {
    return { hasStableOrbits: true, uISCO: 3.0, uOSCO: Infinity };
  }
  if (c >= CHI_MSCO) {
    return { hasStableOrbits: false, uISCO: 3.75, uOSCO: 3.75 };
  }

  const c2 = c * c;
  const poly = (u: number): number =>
    u - 3 + (20 / 9) * c2 * u * u * u - (32 / 27) * c2 * u * u * u * u;

  // Locate peak of S(u) on [3, u_eq] where S(u) > 0, then bisect left (ISCO) and right (OSCO)
  const uEq = equilibriumRadius(c);
  let lo = 3.0;
  let hi = 3.75;
  for (let i = 0; i < 52; i++) {
    const mid = 0.5 * (lo + hi);
    if (poly(mid) < 0) lo = mid;
    else hi = mid;
  }
  const uISCO = 0.5 * (lo + hi);

  let loOut = Math.max(uISCO, 3.75);
  let hiOut = uEq;
  for (let i = 0; i < 84; i++) {
    const mid = 0.5 * (loOut + hiOut);
    if (poly(mid) > 0) loOut = mid;
    else hiOut = mid;
  }
  const uOSCO = 0.5 * (loOut + hiOut);

  return { hasStableOrbits: true, uISCO, uOSCO };
}

/**
 * Exact dimensionless circular orbital angular velocity Omega_tilde(u; chi) = sqrt(1/(2u^3) - (4/27)chi^2).
 */
export function circularOrbitOmega(u: number, chi: number): number {
  const safeU = Math.max(u, 1e-6);
  const val = 0.5 / (safeU * safeU * safeU) - (4 / 27) * chi * chi;
  return val > 0 ? Math.sqrt(val) : 0;
}

/**
 * Schwarzschild radius r_s = 2 G M / c^2 (meters).
 */
export function calculateSchwarzschildRadius(massKg: number): number {
  return (2 * PHYSICS_CONSTANTS.G * Math.max(massKg, 1e-30)) / (PHYSICS_CONSTANTS.C * PHYSICS_CONSTANTS.C);
}

/**
 * Vacuum Hawking temperature T_H = hbar * c^3 / (8 pi G M k_B) (Kelvin).
 */
export function calculateVacuumHawkingTempK(massKg: number): number {
  const c3 = PHYSICS_CONSTANTS.C * PHYSICS_CONSTANTS.C * PHYSICS_CONSTANTS.C;
  return (
    (PHYSICS_CONSTANTS.HBAR * c3) /
    (8 * Math.PI * PHYSICS_CONSTANTS.G * Math.max(massKg, 1e-30) * PHYSICS_CONSTANTS.K_B)
  );
}

/**
 * Physical Bousso-Hawking (1997) horizon temperatures normalized at the static equilibrium shell u_eq.
 * Both converge smoothly to (4/3) * T_H^Schw as chi -> 1^- (exact Nariai thermal equilibrium).
 */
export function calculateBoussoHawkingTempsK(
  massKg: number,
  chi: number,
): { tempBHK: number; tempCosmoK: number } {
  const tSchw = calculateVacuumHawkingTempK(massKg);
  const c = Math.max(0, chi);
  if (c === 0) return { tempBHK: tSchw, tempCosmoK: 0 };
  if (c >= 0.999999) {
    const tNariai = (4 / 3) * tSchw;
    return { tempBHK: tNariai, tempCosmoK: tNariai };
  }

  const { uBH, uCosmo } = solveHorizons(c);
  const sqrtFMax = Math.sqrt(Math.max(1e-15, maxLapse(c)));
  // Since kappa_Schw * r_s / c^2 = 0.5, T / T_Schw = |f'(u_i)| / sqrt(f_max)
  const tempBHK = tSchw * (Math.abs(metricLapseDerivative(uBH, c)) / sqrtFMax);
  const tempCosmoK = tSchw * (Math.abs(metricLapseDerivative(uCosmo, c)) / sqrtFMax);
  return { tempBHK, tempCosmoK };
}

/**
 * Christodoulou & Rovelli (2015) maximal interior 3-volume V_max(v) = (3*sqrt(3)*pi / 4) * r_s^2 * c * v.
 * Default age v = 10 Gyr (representative astrophysical black hole age).
 */
export function calculateChristodoulouRovelliVolume(
  massKg: number,
  ageGyr = 10,
): { volumeKm3: number; ratioToApparentSphere: number; solarSystemsInside: number } {
  const rsM = calculateSchwarzschildRadius(massKg);
  const ageSec = ageGyr * PHYSICS_CONSTANTS.SECONDS_PER_GYR;
  const volM3 = ((3 * Math.sqrt(3) * Math.PI) / 4) * rsM * rsM * PHYSICS_CONSTANTS.C * ageSec;
  const apparentSphereM3 = (4 / 3) * Math.PI * rsM * rsM * rsM;
  const volumeKm3 = volM3 * 1e-9;

  // Solar System sphere to Pluto aphelion (~40 AU ~ 6e12 m -> volume ~ 9e38 m^3 = 9e29 km^3)
  const solarSystemVolKm3 = (4 / 3) * Math.PI * Math.pow(6e9, 3);
  return {
    volumeKm3,
    ratioToApparentSphere: volM3 / Math.max(apparentSphereM3, 1e-30),
    solarSystemsInside: volumeKm3 / solarSystemVolKm3,
  };
}

/**
 * Compute all exact physical & observational readouts for the current observatory parameters.
 */
export function computeObservatoryMetrics(params: ObservatoryParams): ObservatoryMetrics {
  const chi = clamp(params.chi, 0, 1.15);
  const solarMasses = Math.pow(10, params.log10SolarMasses);
  const massKg = solarMasses * PHYSICS_CONSTANTS.SOLAR_MASS;
  const rsM = calculateSchwarzschildRadius(massKg);
  const rsKm = rsM / 1000;

  const criticalHubbleS = (2 * PHYSICS_CONSTANTS.C) / (3 * Math.sqrt(3) * rsM);
  const darkEnergyHubbleS = PHYSICS_CONSTANTS.H_0 * Math.sqrt(PHYSICS_CONSTANTS.OMEGA_DE_0);
  const todayChi = darkEnergyHubbleS / criticalHubbleS;

  const horizons = solveHorizons(chi);
  const uEq = equilibriumRadius(chi);
  const uObs = resolveObserverRadius(params.uObsUser, chi, params.lockToEquilibrium);
  const fMax = maxLapse(chi);
  const fObs = chi >= 1 ? fMax : Math.max(0, metricLapse(uObs, chi));
  const gamma = dilationContrast(chi);
  const localClockRate = Math.sqrt(Math.max(0, fObs));

  const bCritRs = criticalImpactParameter(chi);
  const rOptObsRs = opticalRadius(uObs, chi);
  const halfAngleRad = shadowHalfAngleRad(uObs, chi);
  const shadowDiameterDeg = (halfAngleRad * 2 * 180) / Math.PI;
  const bhSkyFraction = skySolidAngleFraction(halfAngleRad);
  const cosmoSkyFraction = 1 - bhSkyFraction;
  const eqShadowHalfAngleDeg = (equilibriumShadowHalfAngleRad(chi) * 180) / Math.PI;

  const hawkingTempVacuumK = calculateVacuumHawkingTempK(massKg);
  const { tempBHK, tempCosmoK } = calculateBoussoHawkingTempsK(massKg, chi);
  const cr = calculateChristodoulouRovelliVolume(massKg, 10);
  const diskBounds = solveCircularOrbitBounds(chi);

  return {
    chi,
    massKg,
    solarMasses,
    schwarzschildRadiusM: rsM,
    schwarzschildRadiusKm: rsKm,
    criticalHubbleS,
    todayChi,
    hawkingTempVacuumK,
    boussoHawkingTempBHK: tempBHK,
    boussoHawkingTempCosmoK: tempCosmoK,
    horizons,
    uEq,
    uObs,
    fMax,
    fObs,
    dilationContrast: gamma,
    localClockRate,
    bCritRs,
    rOptObsRs,
    shadowDiameterDeg,
    shadowHalfAngleRad: halfAngleRad,
    bhSkyFraction,
    cosmoSkyFraction,
    eqShadowHalfAngleDeg,
    interiorVolumeKm3: cr.volumeKm3,
    interiorToApparentVolumeRatio: cr.ratioToApparentSphere,
    solarSystemsInside: cr.solarSystemsInside,
    diskBounds,
  };
}
