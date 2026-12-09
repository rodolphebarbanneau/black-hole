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

/**
 * Exact Horizon Base Plane Shader (Y = 0, sqrt(max(0, f)) === 0):
 * Sits cleanly beneath the circular mouth as the trapped f <= 0 horizon floor, and seamlessly
 * becomes the single infinite flat converged spacetime grid when chi -> 1!
 */
export const HORIZON_BASE_VERTEX = /* glsl */ `
out vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const HORIZON_BASE_FRAGMENT = /* glsl */ `
precision highp float;

in vec3 vWorldPos;
out vec4 fragColor;

uniform float uFrontAlpha;   // 0 while chi < 0.90 (180-deg cutaway), smoothly -> 1 at chi -> 1 (360-deg flat plane!)
uniform float uMouthR;
uniform float uChi;
uniform float uFogStartR;
uniform float uFogScaleR;

const vec3 BG_SRGB = vec3(6.0 / 255.0, 7.0 / 255.0, 10.0 / 255.0);

float pristineGrid(vec2 uv, float lineWidth) {
  vec2 ddx = dFdx(uv);
  vec2 ddy = dFdy(uv);
  vec2 uvDeriv = vec2(length(vec2(ddx.x, ddy.x)), length(vec2(ddx.y, ddy.y)));
  vec2 drawWidth = clamp(vec2(lineWidth), uvDeriv, vec2(0.5));
  vec2 lineAA = uvDeriv * 1.5;
  vec2 gridUV = 1.0 - abs(fract(uv) * 2.0 - 1.0);
  vec2 grid2 = smoothstep(drawWidth + lineAA, drawWidth - lineAA, gridUV);
  grid2 *= clamp(lineWidth / max(drawWidth, vec2(1e-5)), 0.0, 1.0);
  grid2 = mix(grid2, vec2(lineWidth), clamp(uvDeriv * 2.0 - 1.0, 0.0, 1.0));
  return mix(grid2.x, 1.0, grid2.y);
}

float aaTargetLine(float val, float target, float thicknessPx) {
  float fw = max(fwidth(val), 1e-5);
  return 1.0 - clamp(abs(val - target) / (fw * thicknessPx), 0.0, 1.0);
}

void main() {
  float sideAlpha = 1.0;
  if (vWorldPos.z > 0.0) {
    if (uFrontAlpha < 0.004) discard;
    sideAlpha = uFrontAlpha;
  }

  float rH = length(vWorldPos.xz);
  // Deep slate horizon plane clearly readable under the circular mouth & completely uniform at chi >= 1
  vec3 baseCol = vec3(0.068, 0.078, 0.102); // #11141a

  // Crisp analytic box-filtered metric grid (1 unit = 1 r_s optical scale)
  vec2 uv = vWorldPos.xz / 1.5;
  float gMinor = pristineGrid(uv, 0.024);
  float gMajor = pristineGrid(uv * 0.25, 0.018);

  vec3 col = baseCol;
  col = mix(col, vec3(0.20, 0.23, 0.29), gMinor * 0.62);
  col = mix(col, vec3(0.35, 0.40, 0.50), gMajor * 0.80);

  // Subtle dashed circle marking the projected photon-sphere mouth footprint R = b_crit on Y = 0
  if (uChi < 0.995 && uMouthR < 65.0) {
    float phi = atan(vWorldPos.z, vWorldPos.x);
    float dash = step(0.45, fract(phi * (24.0 / 6.2831853)));
    float ring = aaTargetLine(rH, uMouthR, 1.45) * dash;
    col = mix(col, vec3(0.910, 0.722, 0.361), ring * 0.48);
  }

  float fR = max(0.0, rH - uFogStartR) / max(uFogScaleR, 0.1);
  float fog = 1.0 - exp(-(fR * fR));
  vec3 finalCol = mix(BG_SRGB, col, (1.0 - clamp(fog, 0.0, 1.0)) * sideAlpha);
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
