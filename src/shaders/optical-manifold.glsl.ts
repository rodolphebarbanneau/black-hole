/**
 * High-Contrast Architectural General Relativity Manifold Shaders (GLSL3):
 * - Direct perceptual sRGB shading (NO dark-crushing ACES filmic on architectural surfaces!)
 *   guaranteeing crisp sculptural 3D legibility against exact #06070a obsidian background.
 * - Ben Golus analytic box-filtered Pristine Grid + analytic fwidth mathematical isolines
 *   (exact optical distance r*, proper distance l, phi meridians, brass u = 1.5 photon sphere,
 *    sky-blue equilibrium crest u_eq, crimson BH horizon, ivory u_obs).
 * - Seamless squared-Gaussian fog dissolving infinite sheets cleanly into #06070a with zero rim.
 */

export const GR_MANIFOLD_VERTEX = /* glsl */ `
in float aPhysicalU;
in float aLapseF;
in float aCoordDist;
in float aIsHyperbolic;

out vec3  vWorldPos;
out vec3  vNormalWorld;
out float vPhysicalU;
out float vLapseF;
out float vCoordDist;
out float vIsHyperbolic;
out vec2  vUv;

void main() {
  vUv           = uv;
  vPhysicalU    = aPhysicalU;
  vLapseF       = aLapseF;
  vCoordDist    = aCoordDist;
  vIsHyperbolic = aIsHyperbolic;

  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const GR_MANIFOLD_FRAGMENT = /* glsl */ `
precision highp float;

in vec3  vWorldPos;
in vec3  vNormalWorld;
in float vPhysicalU;
in float vLapseF;
in float vCoordDist;
in float vIsHyperbolic;
in vec2  vUv;

out vec4 fragColor;

uniform float uChi;
uniform float uObsU;
uniform float uUEq;
uniform float uUBH;
uniform float uUCosmo;
uniform float uUE1;
uniform float uUE2;
uniform int   uMode;          // 0 = Optical-Lapse (R_opt, sqrt(f)), 1 = Isometric Trumpet, 2 = Flamm-Kottler
uniform int   uIsKS;          // 1 = Homogeneous Kantowski-Sachs cylinder (modes 1/2 at chi > 1)
uniform float uSurfaceAlpha;
uniform float uFogStartR;
uniform float uFogScaleR;
uniform float uFogStartY;
uniform float uFogScaleY;

// Exact 8-bit sRGB match to scene.background (#06070a) -> zero fog seam!
const vec3 BG_SRGB = vec3(6.0 / 255.0, 7.0 / 255.0, 10.0 / 255.0);

float aaScalarLine(float coord, float thicknessPx) {
  float fw = max(fwidth(coord), 1e-5);
  float d = abs(fract(coord - 0.5) - 0.5) / fw;
  float nyquist = 1.0 - smoothstep(0.24, 0.48, fw);
  return (1.0 - clamp(d / thicknessPx, 0.0, 1.0)) * nyquist;
}

float aaTargetLine(float val, float target, float thicknessPx) {
  float fw = max(fwidth(val), 1e-5);
  return 1.0 - clamp(abs(val - target) / (fw * thicknessPx), 0.0, 1.0);
}

void main() {
  if (uSurfaceAlpha < 0.004) discard;

  vec3 N = normalize(vNormalWorld);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorldPos);

  // Crisp 3-point architectural ceramic studio lighting (direct perceptual sRGB -> zero black crush!)
  vec3 keyDir   = normalize(vec3(0.38, 0.86, 0.46));
  vec3 fillDir  = normalize(vec3(-0.60, 0.35, 0.52));
  vec3 underDir = normalize(vec3(0.05, -0.82, 0.32));
  float diffKey   = max(dot(N, keyDir), 0.0);
  float diffFill  = max(dot(N, fillDir), 0.0);
  float diffUnder = max(dot(N, underDir), 0.0);
  float ndotv     = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel   = pow(max(1.0 - ndotv, 0.0001), 3.0) * 0.16;

  float shade = 0.52 + 0.56 * diffKey + 0.22 * diffFill + 0.18 * diffUnder;

  // High-legibility architectural graphite-to-slate ceramic palette driven strictly by exact sqrt(f)
  float clockRate = sqrt(clamp(vLapseF, 0.0, 1.0));
  vec3 colHorizon  = vec3(0.105, 0.118, 0.148); // #1b1e26 (clearly distinct from #06070a!)
  vec3 colExterior = vec3(0.205, 0.232, 0.285); // #343b49 (sculpted slate)
  vec3 baseCol = mix(colHorizon, colExterior, clockRate);

  if (uMode == 1 && vIsHyperbolic > 0.5) {
    baseCol *= 0.84;
  }
  if (uIsKS == 1) {
    baseCol = vec3(0.145, 0.162, 0.200);
  }

  vec3 col = baseCol * shade + vec3(0.24, 0.27, 0.34) * fresnel;

  // 1. Exact azimuth meridians (vUv.x spans 180 deg = pi rad -> 12 minor = 15 deg, 4 major = 45 deg)
  float phiMinor = aaScalarLine(vUv.x * 12.0, 0.90);
  float phiMajor = aaScalarLine(vUv.x * 4.0, 1.15);

  // 2. Exact optical/proper distance circles (aCoordDist = r_hat* in modes 0/1, proper dist l in mode 2)
  float distFreqMinor = (uMode == 2) ? 1.00 : 1.75;
  float distFreqMajor = (uMode == 2) ? 0.25 : 0.4375;
  float distMinor = aaScalarLine(vCoordDist * distFreqMinor, 0.90);
  float distMajor = aaScalarLine(vCoordDist * distFreqMajor, 1.15);

  vec3 inkMinor = vec3(0.36, 0.40, 0.48); // #5c667a
  vec3 inkMajor = vec3(0.60, 0.65, 0.75); // #99a6bf

  col = mix(col, inkMinor, max(phiMinor, distMinor) * 0.58);
  col = mix(col, inkMajor, max(phiMajor, distMajor) * 0.78);

  // 3. Exact physical landmark contours (derived directly from f(u; chi))
  if (uIsKS == 0) {
    // Razor-sharp warm brass photon-sphere mouth waist at exact u = 1.50
    if (uChi < 0.999) {
      float phLine = aaTargetLine(vPhysicalU, 1.5, 2.0);
      col = mix(col, vec3(0.910, 0.722, 0.361), phLine * 0.95); // #e8b85c
    } else if (uMode == 1) {
      float eqLine = aaTargetLine(vCoordDist, 0.0, 2.0);
      col = mix(col, vec3(0.910, 0.722, 0.361), eqLine * 0.90);
    }

    if (uMode == 0) {
      // Static equilibrium crest ring u = u_eq(chi) where light-clock rate reaches f_max = 1 - chi^(2/3)
      if (uChi > 0.04 && uUEq < 80.0) {
        float eqCrest = aaTargetLine(vPhysicalU, uUEq, 1.55);
        col = mix(col, vec3(0.478, 0.702, 0.910), eqCrest * 0.86); // #7ab3e8
      }
    } else if (uMode == 1) {
      // Dashed E^3 / E^{2,1} signature transition rims (N(u; chi) = 0 at uE1 and uE2)
      float dash = step(0.45, fract(vUv.x * 20.0));
      float seam1 = aaTargetLine(vPhysicalU, uUE1, 1.35);
      float seam2 = (uUE2 < 1e4) ? aaTargetLine(vPhysicalU, uUE2, 1.35) : 0.0;
      col = mix(col, vec3(0.68, 0.72, 0.80), max(seam1, seam2) * dash * 0.82);
    } else {
      // Flamm-Kottler horizons: crimson BH throat (l = 0) & steel-blue cosmological horizon
      float bhRim = aaTargetLine(vCoordDist, 0.0, 2.0);
      col = mix(col, vec3(0.92, 0.34, 0.31), bhRim * 0.92);
      if (uUCosmo < 41.5 && uChi < 0.999) {
        float cosmoRim = aaTargetLine(vPhysicalU, uUCosmo, 1.75);
        col = mix(col, vec3(0.478, 0.702, 0.910), cosmoRim * 0.88);
      }
    }

    // Hairline white observer shell u = u_obs
    if (uChi < 0.996) {
      float obsRing = aaTargetLine(vPhysicalU, uObsU, 1.45);
      float branchMask = (uMode == 2) ? step(-0.001, vWorldPos.y) : 1.0;
      col = mix(col, vec3(0.96, 0.97, 0.99), obsRing * branchMask * 0.75);
    }
  } else {
    float ksEq = aaTargetLine(vWorldPos.y, 0.0, 1.35) * step(0.45, fract(vUv.x * 20.0));
    col = mix(col, vec3(0.65, 0.69, 0.78), ksEq * 0.70);
  }

  // Seamless squared-Gaussian radial + vertical fog dissolving cleanly into exact #06070a
  float rH = length(vWorldPos.xz);
  float fR = max(0.0, rH - uFogStartR) / max(uFogScaleR, 0.1);
  float fY = max(0.0, abs(vWorldPos.y) - uFogStartY) / max(uFogScaleY, 0.1);
  float fog = 1.0 - exp(-(fR * fR + fY * fY));

  vec3 finalCol = mix(BG_SRGB, clamp(col, 0.0, 1.0), (1.0 - clamp(fog, 0.0, 1.0)) * uSurfaceAlpha);
  fragColor = vec4(finalCol, 1.0);
}
`;

export const CUTAWAY_RIBBON_VERTEX = /* glsl */ `
in float aRibbonV;

out vec3  vWorldPos;
out float vRibbonV;

void main() {
  vRibbonV = aRibbonV;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const CUTAWAY_RIBBON_FRAGMENT = /* glsl */ `
precision highp float;

in vec3  vWorldPos;
in float vRibbonV;
out vec4 fragColor;

uniform float uSurfaceAlpha;
uniform float uFogStartR;
uniform float uFogScaleR;
uniform float uFogStartY;
uniform float uFogScaleY;

void main() {
  if (uSurfaceAlpha < 0.004) discard;
  float edgeAA = 1.0 - smoothstep(0.16, 0.50, abs(vRibbonV - 0.5));
  if (edgeAA < 0.01) discard;

  float rH = length(vWorldPos.xz);
  float fR = max(0.0, rH - uFogStartR) / max(uFogScaleR, 0.1);
  float fY = max(0.0, abs(vWorldPos.y) - uFogStartY) / max(uFogScaleY, 0.1);
  float fog = 1.0 - exp(-(fR * fR + fY * fY));

  vec3 alabaster = vec3(0.975, 0.980, 0.992); // #f8f9fc razor-sharp white profile curve
  float alpha = edgeAA * (1.0 - clamp(fog, 0.0, 1.0)) * uSurfaceAlpha * 0.95;
  if (alpha < 0.01) discard;
  fragColor = vec4(alabaster, alpha);
}
`;

/**
 * Exact Full 360-deg Distorted Polar Conformal Funnel Shaders (GLSL3):
 * - Complete 360-deg polar flat surface distorted downward at the center by the singularity S.
 * - Concentric polar rings at uniform flat radius R_k = k * Delta_R(chi) (Horizon H === ring k = 3):
 *   outside H rings stay evenly spaced (expanding 1:1 with R_H), while inside H every polar cell
 *   VISIBLY STRETCHES down the vertical funnel wall by exact sqrt(1 + (dY/dR)^2) -> infinity!
 * - Smooth solid -> dashed mathematical ellipsis transition in the deep core approaching singularity S.
 * - Continuous C^1 dyadic octave glide through chi -> 1 (zero snap, zero dual-model merging).
 */
export const CONFORMAL_FUNNEL_VERTEX = /* glsl */ `
in float aRadius;
in float aArcLength;
in float aWallStretch;

out vec3  vWorldPos;
out vec3  vNormalWorld;
out vec2  vUv;
out float vRadius;
out float vArcLength;
out float vWallStretch;

void main() {
  vUv          = uv;
  vRadius      = aRadius;
  vArcLength   = aArcLength;
  vWallStretch = aWallStretch;

  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const CONFORMAL_FUNNEL_FRAGMENT = /* glsl */ `
precision highp float;

in vec3  vWorldPos;
in vec3  vNormalWorld;
in vec2  vUv;
in float vRadius;
in float vArcLength;
in float vWallStretch;

out vec4 fragColor;

uniform float uChi;
uniform float uKappaHat;
uniform float uHorizonR;
uniform float uRingStepOuter;
uniform float uRingSubBlend;
uniform float uDashStartRatio;
uniform float uPassSurfaceAlpha;
uniform float uPassLineAlpha;
uniform float uFogStartR;
uniform float uFogScaleR;

float aaScalarLine(float coord, float thicknessPx) {
  float fw = max(fwidth(coord), 1e-5);
  float d = abs(fract(coord - 0.5) - 0.5) / fw;
  float nyquist = 1.0 - smoothstep(0.24, 0.48, fw);
  return (1.0 - clamp(d / thicknessPx, 0.0, 1.0)) * nyquist;
}

float aaTargetLine(float val, float target, float thicknessPx) {
  float fw = max(fwidth(val), 1e-5);
  return 1.0 - clamp(abs(val - target) / (fw * thicknessPx), 0.0, 1.0);
}

void main() {
  vec3 N = normalize(vNormalWorld);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorldPos);

  // Crisp 3-point architectural studio lighting (direct perceptual sRGB, zero dark crush)
  vec3 keyDir   = normalize(vec3(0.36, 0.88, 0.44));
  vec3 fillDir  = normalize(vec3(-0.62, 0.36, 0.48));
  vec3 underDir = normalize(vec3(0.06, -0.84, 0.30));
  float diffKey   = max(dot(N, keyDir), 0.0);
  float diffFill  = max(dot(N, fillDir), 0.0);
  float diffUnder = max(dot(N, underDir), 0.0);
  float ndotv     = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel   = pow(max(1.0 - ndotv, 0.0001), 2.8) * 0.18;
  float shade     = 0.48 + 0.54 * diffKey + 0.22 * diffFill + 0.16 * diffUnder;

  // Distinguish interior region (R < R_H) from exterior (R > R_H): as R_H -> inf, vRadius / R_H -> 0 (everything is inside!)
  float rNorm = uHorizonR < 1e5 ? (vRadius / max(uHorizonR, 1e-4)) : 0.0;
  float insideMask = 1.0 - smoothstep(0.96, 1.04, rNorm);
  float stretchHint = clamp((vWallStretch - 1.0) / 3.5, 0.0, 1.0);
  // Smooth convergence factor driven solely by exact (1 - kappa_hat) -> 100% continuous into chi = 1!
  float convFactor = smoothstep(0.65, 1.0, 1.0 - uKappaHat);

  vec3 colInterior  = vec3(0.082, 0.090, 0.115);
  vec3 colExterior  = vec3(0.118, 0.135, 0.172);
  vec3 colConverged = vec3(0.088, 0.092, 0.104);
  vec3 surfCol = mix(mix(colExterior, colInterior, insideMask), colConverged, convFactor);
  surfCol = surfCol * shade + vec3(0.24, 0.27, 0.35) * fresnel;

  // Singularity ellipsis zone: dashes ONLY appear where the throat genuinely plunges steeply toward S = -infinity,
  // smoothly becoming solid as the funnel flattens out (kappa_hat -> 0, wallStretch -> 1)!
  float plungeActivity = smoothstep(0.05, 0.32, uKappaHat);
  float coreDashMask = (1.0 - smoothstep(uDashStartRatio * 0.40, uDashStartRatio, rNorm)) * plungeActivity;
  float tipSurfaceFade = mix(1.0, smoothstep(0.04, 0.22, rNorm), plungeActivity);

  // 1. Radial polar spokes: 24 minor (15 deg) + 8 major (45 deg), continuous 360 deg (zero atan seam)
  float spokeMinor = aaScalarLine(vUv.x * 24.0, 0.85);
  float spokeMajor = aaScalarLine(vUv.x * 8.0, 1.15);
  float spokeDash = smoothstep(0.40, 0.48, fract(vArcLength * 1.95));
  float spokeMask = mix(1.0, spokeDash, coreDashMask);
  // Fixed world-radius core anti-crowding (never jumps when R_H -> inf!)
  float minorCoreFade = smoothstep(0.35, 1.25, vRadius);
  float majorCoreFade = smoothstep(0.14, 0.55, vRadius);
  spokeMinor *= spokeMask * minorCoreFade;
  spokeMajor *= spokeMask * majorCoreFade;

  // 2. Exact Self-Similar 1:1 Horizon-Locked Polar Concentric Rings:
  //    R_H(chi) / uRingStepOuter === 3 * 2^m (EXACT INTEGER!), so H(chi) ALWAYS lies dead-on a grid circle
  //    while rings inflate endlessly outward at the exact horizon dilatation rate lambda(chi) = 1/sqrt(1-chi^2)!
  float ringOuter = aaScalarLine(vRadius / max(uRingStepOuter, 1e-4), 1.18);
  float ringInner = uRingSubBlend > 0.001
    ? aaScalarLine(vRadius / max(uRingStepOuter * 0.5, 1e-4), 1.08) * uRingSubBlend
    : 0.0;
  float ringLine = max(ringOuter, ringInner);
  ringLine *= smoothstep(0.06, 0.18, vRadius / max(uRingStepOuter, 1e-4));
  // Clear solid ink strictly on the exact horizon circle so the dashed brass H(chi) replaces that ring cleanly
  if (uHorizonR < 68.0) {
    ringLine *= smoothstep(0.04, 0.14, abs(vRadius - uHorizonR) / max(uRingStepOuter, 1e-4));
  }

  float ringDash = smoothstep(0.40, 0.48, fract(vUv.x * 44.0));
  ringLine *= mix(1.0, ringDash, coreDashMask);

  // Ink palette: crisp silver-slate outside -> warm gold-ivory inside stretched BH -> calm brass as R_H -> inf
  vec3 inkExtMinor = vec3(0.44, 0.50, 0.62);
  vec3 inkExtMajor = vec3(0.72, 0.78, 0.90);
  vec3 inkIntLine  = vec3(0.90, 0.75, 0.48);
  vec3 inkConv     = vec3(0.84, 0.68, 0.39);

  vec3 spokeColMinor = mix(mix(inkExtMinor, inkIntLine * 0.72, insideMask), inkConv * 0.72, convFactor);
  vec3 spokeColMajor = mix(mix(inkExtMajor, inkIntLine * 0.92, insideMask), inkConv * 0.95, convFactor);
  vec3 ringCol       = mix(mix(inkExtMajor, inkIntLine, insideMask), inkConv, convFactor);

  float lineWeight = 0.0;
  vec3 lineCol = surfCol;

  float wSpokeMin = spokeMinor * 0.52;
  if (wSpokeMin > lineWeight) { lineWeight = wSpokeMin; lineCol = spokeColMinor; }
  float wSpokeMaj = spokeMajor * 0.78;
  if (wSpokeMaj > lineWeight) { lineWeight = wSpokeMaj; lineCol = spokeColMajor; }
  float wRing = ringLine * mix(0.80, 0.95, max(insideMask, stretchHint));
  if (wRing > lineWeight) { lineWeight = wRing; lineCol = ringCol; }

  // 3. Exact Dashed Brass Horizon Ring H(chi) at R = R_H(chi) -> glides smoothly out into radial fog as R_H -> inf!
  if (uHorizonR < 68.0) {
    float hLine = aaTargetLine(vRadius, uHorizonR, 2.35);
    float hDash = smoothstep(0.36, 0.46, fract(vUv.x * 56.0));
    float horizonMask = hLine * hDash;
    if (horizonMask > 0.01) {
      lineCol = mix(lineCol, vec3(0.950, 0.765, 0.395), horizonMask);
      lineWeight = max(lineWeight, horizonMask);
    }
  }

  // Squared-Gaussian radial fog dissolving smoothly in ALPHA (zero darkening halo on transparent passes!)
  float fR = max(0.0, vRadius - uFogStartR) / max(uFogScaleR, 0.1);
  float fogVis = exp(-(fR * fR));
  if (fogVis < 0.008) discard;

  float baseA = uPassSurfaceAlpha * tipSurfaceFade;
  float inkA  = clamp(lineWeight * uPassLineAlpha, 0.0, 1.0);
  float outAlpha = max(baseA, inkA) * fogVis;
  if (outAlpha < 0.008) discard;

  vec3 outCol = mix(surfCol, lineCol, clamp(lineWeight, 0.0, 1.0));
  fragColor = vec4(clamp(outCol, 0.0, 1.0), outAlpha);
}
`;


