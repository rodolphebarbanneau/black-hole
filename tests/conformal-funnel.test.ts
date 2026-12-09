import { describe, expect, it } from 'vitest';
import {
  CONFORMAL_FUNNEL_CONSTANTS,
  buildConformalFunnelData,
  computeContinuousPolarStep,
  conformalDilatationFactor,
  conformalHorizonRadius,
  conformalSurfaceHeight,
  conformalSurfaceSlope,
  normalizedSurfaceGravity,
  sampleConformalFunnelAtR,
} from '@/physics';

describe('Exact Einstein-SdS 360-deg Stretched Polar Conformal Funnel', () => {
  it('matches exact SdS optical horizon radius b_crit(chi) and locks H(chi) to an exact grid ring at ALL chi < 1', () => {
    expect(conformalDilatationFactor(0)).toBeCloseTo(1.0, 12);
    expect(conformalHorizonRadius(0)).toBeCloseTo((3 * Math.sqrt(3)) / 2, 10);

    for (const chi of [0, 0.5, 0.75, 0.9, 0.96, 0.99, 0.999, 0.9999]) {
      const data = buildConformalFunnelData(chi);
      // Horizon H is ALWAYS pinned to an EXACT integer grid ring 3 * 2^m across the entire domain [0, 0.9999]!
      const ratio = data.horizonRadiusRs / data.ringStepOuterRs;
      expect(Math.abs(ratio - Math.round(ratio))).toBeLessThan(1e-9);
      expect(Math.round(ratio) % CONFORMAL_FUNNEL_CONSTANTS.HORIZON_RING_INDEX).toBe(0);
    }
  });

  it('hands off self-similar dyadic octaves smoothly with zero visual discontinuity across octave boundaries', () => {
    // At octave crossing dR_true = 2 * OCTAVE_MIN_STEP_RS = 3.70, blend transitions smoothly 1 -> 0 while stepA halves 3.70 -> 1.85
    const targetLam = (2 * CONFORMAL_FUNNEL_CONSTANTS.OCTAVE_MIN_STEP_RS) / (CONFORMAL_FUNNEL_CONSTANTS.R_H0_RS / 3);
    const chiCross = Math.sqrt(1 - 1 / (targetLam * targetLam));
    const justBefore = computeContinuousPolarStep(chiCross - 1e-7);
    const justAfter = computeContinuousPolarStep(chiCross + 1e-7);
    expect(justBefore.ringSubBlend).toBeGreaterThan(0.999);
    expect(justAfter.ringSubBlend).toBeLessThan(0.001);
    expect(justBefore.ringStepOuterRs * 0.5).toBeCloseTo(justAfter.ringStepOuterRs, 4);
  });

  it('pins the horizon plane at exact Y = 0 and sinks exterior smoothly to 0 as chi -> 1', () => {
    for (const chi of [0, 0.5, 0.75, 0.92]) {
      const rH = conformalHorizonRadius(chi);
      expect(Math.abs(conformalSurfaceHeight(rH, chi))).toBeLessThan(1e-12);
      expect(conformalSurfaceHeight(50, chi)).toBeGreaterThan(0);
      expect(conformalSurfaceHeight(0, chi)).toBeLessThan(0);
    }

    expect(conformalSurfaceHeight(60, 0)).toBeGreaterThan(conformalSurfaceHeight(60, 0.75));
    expect(conformalSurfaceHeight(60, 0.75)).toBeGreaterThan(conformalSurfaceHeight(60, 0.92));

    expect(normalizedSurfaceGravity(0)).toBeCloseTo(1.0, 10);
    expect(normalizedSurfaceGravity(0.75)).toBeCloseTo(0.6173, 3);
    expect(normalizedSurfaceGravity(1.0)).toBe(0);
  });

  it('matches analytical slope dY/dR against central finite differences everywhere', () => {
    for (const chi of [0, 0.65, 0.9]) {
      for (const R of [0.3, 1.5, 4.0, 15.0]) {
        const eps = 1e-5;
        const fd =
          (conformalSurfaceHeight(R + eps, chi) - conformalSurfaceHeight(R - eps, chi)) /
          (2 * eps);
        expect(conformalSurfaceSlope(R, chi)).toBeCloseTo(fd, 6);
      }
    }
  });

  it('stretches polar grid cells strongly inside the black hole and converges flat (stretch = 1.0) at chi = 1', () => {
    const d0 = buildConformalFunnelData(0);
    const d75 = buildConformalFunnelData(0.75);
    const d1 = buildConformalFunnelData(1.0);

    // Inside BH at chi = 0, polar cells stretch massively (> 2.8x average, > 6x deep in throat)
    expect(d0.interiorWallStretch).toBeGreaterThan(2.8);
    expect(sampleConformalFunnelAtR(d0, 0.4).wallStretch).toBeGreaterThan(5.0);
    // Exterior at chi = 0 is flat (wallStretch ~ 1.0)
    expect(sampleConformalFunnelAtR(d0, 20.0).wallStretch).toBeLessThan(1.05);

    // Stage 2 still stretched inside, less than vacuum
    expect(d75.interiorWallStretch).toBeGreaterThan(1.4);
    expect(d75.interiorWallStretch).toBeLessThan(d0.interiorWallStretch);

    // Asymptotic chi = 0.9999 (eta = 4): strictly continuous finite limit approaching flatness without premature snap
    const d9999 = buildConformalFunnelData(0.9999);
    expect(d9999.isConverged).toBe(false);
    expect(d9999.lambdaScale).toBeCloseTo(70.71, 1);
    expect(d9999.horizonRadiusRs).toBeCloseTo(183.72, 1);
    expect(d9999.apexY).toBeLessThan(0);
    expect(Math.abs(d9999.apexY)).toBeLessThan(0.1);

    // Converged theoretical limit chi = 1: exact flat plane Y === 0, uniform stretch === 1.0 everywhere
    expect(d1.isConverged).toBe(true);
    expect(d1.interiorWallStretch).toBeCloseTo(1.0, 10);
    expect(d1.apexY).toBe(0);
    expect(d1.exteriorY).toBe(0);
    for (const ring of d1.rings) {
      expect(ring.height).toBe(0);
      expect(ring.wallStretch).toBeCloseTo(1, 10);
    }
  });
});
