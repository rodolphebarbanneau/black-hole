/**
 * CODATA physical and cosmological constants in SI units.
 */
export const PHYSICS_CONSTANTS = {
  /** Newtonian constant of gravitation (m^3 kg^-1 s^-2) */
  G: 6.67430e-11,
  /** Speed of light in vacuum (m s^-1) */
  C: 299_792_458,
  /** Reduced Planck constant (J s) */
  HBAR: 1.054571817e-34,
  /** Boltzmann constant (J K^-1) */
  K_B: 1.380649e-23,
  /** Solar mass (kg) */
  SOLAR_MASS: 1.98847e30,
  /** Present Hubble constant H_0 ~ 67.7 km/s/Mpc (s^-1) */
  H_0: 2.195e-18,
  /** Present dark-energy density fraction Omega_DE,0 */
  OMEGA_DE_0: 0.685,
  /** Current cosmic age (Gyr) */
  UNIVERSE_AGE_GYR: 13.787,
  /** Seconds in one gigayear (365.25-day Julian year) */
  SECONDS_PER_GYR: 3.15576e16,
  /** Planck time (s) */
  PLANCK_TIME: 5.391247e-44,
  /** Wien displacement factor for Planckian spectral radiance x^3 / (e^x - 1) */
  WIEN_PEAK_X: 2.821439372,
} as const;
