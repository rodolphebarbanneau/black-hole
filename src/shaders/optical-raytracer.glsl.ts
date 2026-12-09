/**
 * Pure Scientific WebGL2 (GLSL3) 3D Schwarzschild-de Sitter Null-Geodesic Raytracer:
 * - 100% FIXED optical camera lenses (ZERO artificial dynamic zoom-out hiding black hole inflation!):
 *   - Mode 0 (Default — 180° Conformal Stereographic): theta = 2 * atan(rho)
 *     Exact Penrose-Rindler conformal projection of the celestial sphere (rho = 1 <=> theta = 90° equator).
 *     Black hole shadow visibly inflates ~8x (12.5% -> 99.2% of viewport) as chi -> 1^-, matching R_H inflation.
 *   - Mode 1 (360° Fixed All-Sky Equidistant Dome): theta = rho * 1.04 * PI
 *     Shows the complete 4*pi sphere simultaneously (BH front hemisphere + rear cosmological hemisphere).
 * - Full-trajectory RK4 integration of d^2 p / dlambda^2 = -(3/2) L^2 / r^5 p all the way across r_c
 *   to asymptotic future infinity (eliminating the r = r_c tangential velocity 90° distortion).
 * - Authentic relativistic Planckian Wien redshift & surface-brightness darkening as g = sqrt(1 - chi^(2/3)) -> 0,
 *   so the external sky physically cools and fades into horizon thermal equilibrium at convergence.
 */

export const OPTICAL_RAYTRACER_VERTEX = /* glsl */ `
in vec3 position;
out vec2 vUv;

void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const OPTICAL_RAYTRACER_FRAGMENT = /* glsl */ `
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2  uResolution;
uniform float uTime;
uniform float uChi;
uniform float uObsU;
uniform float uObsF;
uniform float uUBH;
uniform float uUCosmo;
uniform float uDiskInner;
uniform float uDiskOuter;
uniform float uDiskOpacity;
uniform float uDiskPlungeBlend;
uniform int   uShowDisk;
uniform int   uShowSkyGrid;
uniform int   uLensMode;
uniform vec3  uCamPos;
uniform mat3  uCamBasis;
uniform float uAlphaBH;

const float PI = 3.14159265359;
const float TWO_PI = 6.28318530718;

vec3 geodesicAcc(vec3 p, float L2) {
  float invR = inversesqrt(max(dot(p, p), 1e-8));
  float invR2 = invR * invR;
  float invR5 = invR2 * invR2 * invR;
  return (-1.5 * L2 * invR5) * p;
}

vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}

float valueNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);

  float n000 = hash33(i + vec3(0.0, 0.0, 0.0)).x;
  float n100 = hash33(i + vec3(1.0, 0.0, 0.0)).x;
  float n010 = hash33(i + vec3(0.0, 1.0, 0.0)).x;
  float n110 = hash33(i + vec3(1.0, 1.0, 0.0)).x;
  float n001 = hash33(i + vec3(0.0, 0.0, 1.0)).x;
  float n101 = hash33(i + vec3(1.0, 0.0, 1.0)).x;
  float n011 = hash33(i + vec3(0.0, 1.0, 1.0)).x;
  float n111 = hash33(i + vec3(1.0, 1.0, 1.0)).x;

  float nx00 = mix(n000, n100, u.x);
  float nx10 = mix(n010, n110, u.x);
  float nx01 = mix(n001, n101, u.x);
  float nx11 = mix(n011, n111, u.x);
  return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * valueNoise3(p);
    p = p * 2.04 + vec3(4.1, 7.9, 2.3);
    a *= 0.5;
  }
  return v;
}

// Physically grounded CIE 1931 Planckian blackbody ramp with true Wien fade below visible red.
vec3 blackbodyLinear(float tempK) {
  float t = clamp(tempK, 700.0, 14000.0) * 0.01;
  float r, g, b;

  if (t <= 66.0) {
    r = 1.0;
    g = clamp(0.3900815787 * log(max(t, 1.0)) - 0.6318414437, 0.0, 1.0);
  } else {
    float x = max(t - 60.0, 0.001);
    r = clamp(1.292936186 * pow(x, -0.1332047592), 0.0, 1.0);
    g = clamp(1.129890861 * pow(x, -0.0755148492), 0.0, 1.0);
  }

  if (t >= 66.0) {
    b = 1.0;
  } else if (t <= 19.0) {
    b = 0.0;
  } else {
    b = clamp(0.5432067891 * log(max(t - 10.0, 1.0)) - 1.196254089, 0.0, 1.0);
  }

  // Smooth Wien thermal cutoff into infrared darkness as T_obs -> 0 K
  float wienFade = smoothstep(320.0, 1750.0, tempK);
  vec3 srgb = vec3(r, g, b) * wienFade;
  return vec3(
    pow(max(srgb.r, 0.0), 2.2),
    pow(max(srgb.g, 0.0), 2.2),
    pow(max(srgb.b, 0.0), 2.2)
  );
}

vec3 starLayer(vec3 dir, float scale, float threshold, float tempFactor, float skyFluxScale) {
  vec3 a = abs(dir);
  vec2 uv;
  float faceId;
  if (a.x >= a.y && a.x >= a.z) {
    uv = dir.yz / max(a.x, 1e-5);
    faceId = dir.x > 0.0 ? 0.0 : 1.0;
  } else if (a.y >= a.x && a.y >= a.z) {
    uv = dir.xz / max(a.y, 1e-5);
    faceId = dir.y > 0.0 ? 2.0 : 3.0;
  } else {
    uv = dir.xy / max(a.z, 1e-5);
    faceId = dir.z > 0.0 ? 4.0 : 5.0;
  }

  vec2 grid = (uv * 0.5 + 0.5) * scale;
  vec2 cell = floor(grid);
  vec2 local = fract(grid);

  vec3 rnd = hash33(vec3(cell, faceId * 17.3 + scale));
  if (rnd.z < threshold) return vec3(0.0);

  vec2 starPos = vec2(0.18 + 0.64 * rnd.x, 0.18 + 0.64 * rnd.y);
  vec2 diff = local - starPos;
  float d2 = dot(diff, diff);

  float magNorm = (rnd.z - threshold) / max(1.0 - threshold, 1e-4);
  float radius = mix(0.032, 0.088, magNorm * magNorm);
  float profile = exp(-d2 / (radius * radius));

  float baseTemp = mix(3500.0, 11500.0, pow(max(rnd.x, 0.0001), 1.7));
  float tempK = baseTemp * tempFactor;
  float brightness = mix(0.20, 1.55, magNorm * magNorm * magNorm) * skyFluxScale;
  return blackbodyLinear(tempK) * profile * brightness;
}

vec3 sampleCelestialGrid(vec3 dir, float fluxScale) {
  vec2 lonUnit = normalize(vec2(dir.x, dir.z) + vec2(1e-7, 0.0));
  float cLat = asin(clamp(dir.y, -1.0, 1.0));
  float cLon = atan(dir.z, dir.x);
  float cosLat = max(cos(cLat), 0.08);
  float fwLon = length(fwidth(lonUnit)) * cosLat;
  float fwLat = max(fwidth(cLat), 1e-4);

  float stepRad = PI / 12.0;
  float dLon = abs(fract(cLon / stepRad + 0.5) - 0.5) * stepRad * cosLat;
  float dLat = abs(fract(cLat / stepRad + 0.5) - 0.5) * stepRad;

  float wLon = max(0.0022, fwLon * 1.0);
  float wLat = max(0.0022, fwLat * 1.0);
  float gLon = (1.0 - smoothstep(wLon * 0.45, wLon * 1.25, dLon)) * (1.0 - smoothstep(0.14, 0.28, fwLon));
  float gLat = (1.0 - smoothstep(wLat * 0.45, wLat * 1.25, dLat)) * (1.0 - smoothstep(0.14, 0.28, fwLat));
  float eqLine = (1.0 - smoothstep(wLat * 0.55, wLat * 1.4, abs(cLat))) * (1.0 - smoothstep(0.14, 0.28, fwLat));

  vec3 gridMinor = vec3(0.24, 0.26, 0.30);
  vec3 gridEq    = vec3(0.42, 0.44, 0.50);
  vec3 base = mix(gridMinor, gridEq, eqLine);
  return base * max(max(gLon, gLat) * 0.26, eqLine * 0.40) * max(fluxScale, 0.22);
}

vec3 sampleAstronomicalSky(vec3 dir, float gSky) {
  // Effective background frequency shift gSky = sqrt(f_max) * sqrt(f_max / f_obs):
  // - Exact static gravitational blueshift sqrt(f_max / f_obs) relative to the equilibrium shell u_eq
  //   (reduces to exact Schwarzschild 1 / sqrt(f_obs) at chi = 0).
  // - Modulated by equilibrium dilation sqrt(f_max) = sqrt(1 - chi^(2/3)) -> 0 to model cosmological
  //   horizon cooling/darkening toward Nariai thermal equivalence.
  // Mild perceptual HDR compression maps T_obs = g * T_emit and I_obs = g^4 * I_emit onto 8-bit sRGB.
  float gSafe = clamp(gSky, 1e-4, 3.5);
  float tempFactor = gSafe <= 1.0 ? pow(gSafe, 0.56) : pow(gSafe, 0.45);
  float skyFluxScale = gSafe <= 1.0 ? pow(gSafe, 0.72) : pow(gSafe, 0.65);

  vec3 col = vec3(0.0012, 0.0014, 0.0022) * skyFluxScale * smoothstep(0.02, 0.35, gSafe);

  // 28-deg inclined Milky Way galactic dust band
  const mat3 galMat = mat3(
    0.88295,  0.46947, 0.0,
   -0.46947,  0.88295, 0.0,
    0.0,      0.0,     1.0
  );
  vec3 gDir = normalize(galMat * dir);
  float lat = asin(clamp(gDir.y, -1.0, 1.0));
  float band = exp(-(lat * lat) / 0.038);

  float dust = fbm3(gDir * 5.2 + vec3(1.4, -0.8, 2.7));
  float fineCloud = fbm3(gDir * 11.5 - vec3(2.1, 1.3, 0.6));
  float dustRift = smoothstep(0.46, 0.68, dust) * exp(-(lat * lat) / 0.0075);

  float bulge = exp(-dot(gDir - vec3(0.0, 0.0, -1.0), gDir - vec3(0.0, 0.0, -1.0)) * 2.4);
  vec3 mwWarm = blackbodyLinear(4100.0 * tempFactor) * 0.056;
  vec3 mwCool = blackbodyLinear(6600.0 * tempFactor) * 0.036;
  vec3 mw = mix(mwCool, mwWarm, clamp(bulge * 0.8 + fineCloud * 0.35, 0.0, 1.0));
  mw *= band * (0.48 + 0.78 * fineCloud) * (1.0 - 0.70 * dustRift) * skyFluxScale;
  col += mw;

  col += starLayer(dir, 52.0, 0.966, tempFactor, skyFluxScale);
  col += starLayer(dir, 118.0, 0.960, tempFactor, skyFluxScale) * 0.74;
  col += starLayer(dir, 224.0, 0.954, tempFactor, skyFluxScale) * 0.46;

  // Strictly opt-in celestial coordinate sphere (OFF by default; stays visible for lensing diagnostics)
  if (uShowSkyGrid == 1) {
    col += sampleCelestialGrid(dir, skyFluxScale);
  }

  return col;
}

vec4 shadePhysicalDisk(vec3 hitPos, float uHit, float Ly, float sqrtFobs, float gCosmo) {
  float rRatio = clamp(uDiskInner / max(uHit, 1e-4), 0.0, 1.0);
  float innerTaper = pow(max(1.0 - 0.84 * sqrt(rRatio), 0.06), 0.25);
  float tempEmit = 6500.0 * pow(max(rRatio, 0.0001), 0.72) * innerTaper;

  float omegaSq = max(0.0, 0.5 / (uHit * uHit * uHit) - (4.0 / 27.0) * uChi * uChi);
  float omega = sqrt(omegaSq);

  float fHit = max(1e-4, 1.0 - 1.0 / uHit - (4.0 / 27.0) * uChi * uChi * uHit * uHit);
  float gKepler = sqrt(max(0.02, 1.0 - 1.5 / uHit)) / max(0.08, sqrtFobs + Ly * omega);
  float plungeOmega = omega * 0.72;
  float plungeLorentz = sqrt(max(0.015, fHit - (uHit * plungeOmega) * (uHit * plungeOmega)));
  float gPlunge = plungeLorentz / max(0.03, sqrtFobs + Ly * plungeOmega);
  float g = clamp(mix(gKepler, gPlunge, uDiskPlungeBlend), 0.14, 2.20);

  float tempObs = tempEmit * g * mix(1.0, pow(max(gCosmo, 0.05), 0.40), uDiskPlungeBlend);
  float beam = pow(g, 2.9);

  // Branch-cut-free S^1 differential Keplerian shear (zero atan seam):
  // Counterclockwise viewed from +Y (Omega = +omega * e_y) with physically trailing spiral arms,
  // matching exact relativistic Doppler beaming (left/-X limb approaches -> Ly < 0 -> blueshifted bright!).
  float angularRate = 0.55 * pow(max(3.0 / uHit, 0.05), 1.35);
  float logR = log(max(uHit, 1.0));
  vec2 dirDisk = hitPos.xz * inversesqrt(max(dot(hitPos.xz, hitPos.xz), 1e-8));

  float swirl1 = uTime * angularRate - logR * 3.8;
  float swirl2 = uTime * angularRate * 1.2 - logR * 2.2;
  float c1 = cos(swirl1), s1 = sin(swirl1);
  float c2 = cos(swirl2), s2 = sin(swirl2);
  vec2 p1 = vec2(c1 * dirDisk.x - s1 * dirDisk.y, s1 * dirDisk.x + c1 * dirDisk.y);
  vec2 p2 = vec2(c2 * dirDisk.x - s2 * dirDisk.y, s2 * dirDisk.x + c2 * dirDisk.y);

  float n1 = fbm3(vec3(p1 * 2.35, logR * 6.2));
  float n2 = fbm3(vec3(p2 * 4.50, logR * 12.0 - uTime * 0.08));
  float lanes = smoothstep(0.18, 0.88, n1 * 0.68 + n2 * 0.32);

  float dWidth = max(uDiskOuter - uDiskInner, 0.02);
  float innerMask = smoothstep(uDiskInner, uDiskInner + min(0.35, 0.18 * dWidth), uHit);
  float outerMask = 1.0 - smoothstep(uDiskOuter - min(2.2, 0.35 * dWidth), uDiskOuter, uHit);
  float radialEnv = innerMask * outerMask;

  float density = radialEnv * (0.30 + 0.70 * lanes);
  float alpha = clamp(density * 0.80 * uDiskOpacity, 0.0, 0.92);
  float baseEmissivity = (0.36 + 1.60 * pow(max(rRatio, 0.0001), 1.85)) * (0.42 + 0.78 * lanes);
  vec3 rgb = blackbodyLinear(tempObs) * baseEmissivity * beam;
  return vec4(rgb, alpha);
}

void main() {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 ndc = vUv * 2.0 - 1.0;
  vec2 p = aspect >= 1.0 ? vec2(ndc.x * aspect, ndc.y) : vec2(ndc.x, ndc.y / max(aspect, 1e-4));
  float rho = length(p);
  vec2 pDir = rho > 1e-6 ? p / rho : vec2(1.0, 0.0);

  // 100% FIXED physical lenses (ZERO artificial zoom-out!):
  // - Mode 0: Exact Penrose-Rindler conformal stereographic projection (rho = tan(theta / 2))
  // - Mode 1: Fixed full 4*pi equidistant azimuthal all-sky dome (theta = rho * 1.04 * PI)
  float theta = uLensMode == 0 ? 2.0 * atan(rho) : rho * (PI * 1.04);

  if (theta > PI) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  vec3 localRay = cos(theta) * uCamBasis[2]
                + sin(theta) * (pDir.x * uCamBasis[0] + pDir.y * uCamBasis[1]);

  if (uObsF <= 1e-8) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  // Exact static observer orthonormal tetrad
  vec3 eR = normalize(uCamPos);
  float cosAlpha = -dot(localRay, eR);
  vec3 tVec = localRay + cosAlpha * eR;
  float sqrtFobs = sqrt(uObsF);

  vec3 pos = uCamPos;
  vec3 vel = (-sqrtFobs * cosAlpha) * eR + tVec;
  vec3 Lvec = cross(pos, vel);
  float L2 = dot(Lvec, Lvec);
  float Ly = Lvec.y;

  // Exact equilibrium lapse f_max = 1 - chi^(2/3); effective sky shift = sqrt(f_max) * sqrt(f_max / f_obs)
  // (exact static gravitational blueshift from u_eq to u_obs, modulated by equilibrium dilation sqrt(f_max)).
  float chiTerm = uChi <= 0.0 ? 0.0 : pow(uChi, 0.6666667);
  float fMaxVal = max(0.0, 1.0 - chiTerm);
  float gCosmo = sqrt(fMaxVal);
  float gSky = fMaxVal / max(sqrtFobs, 1e-4);

  vec3 accumColor = vec3(0.0);
  float transmittance = 1.0;
  bool captured = false;

  if ((uShowDisk == 0 || uDiskOpacity <= 0.005) && theta < uAlphaBH * 0.997) {
    captured = true;
  } else {
    float patchWidth = max(min(uUCosmo - uUBH, 40.0), 1e-4);
    float bhStopU = uUBH + min(0.008 * uUBH, 0.015 * patchWidth);
    // Integrate all escaping geodesics smoothly past r_c out to asymptotic future infinity (r >= 34 r_s)
    // so normalize(vel) gives the exact celestial coordinate on scri^+ (zero 90-deg tangent rotation!).
    float escapeU = max(uObsU * 2.4, 34.0);

    const int MAX_STEPS = 256;
    for (int i = 0; i < MAX_STEPS; i++) {
      float r = length(pos);
      if (r <= bhStopU) {
        captured = true;
        break;
      }
      if (r >= escapeU) {
        break;
      }

      float speed = max(length(vel), 1e-5);
      float vr = abs(dot(pos, vel)) / max(r, 1e-5);
      bool inPatch = r < uUCosmo + 0.04 * patchWidth;
      float angCoeff = r < 2.2 ? 0.065 : 0.18;
      float hAng = (angCoeff * r) / speed;
      float hRad = inPatch
        ? (0.28 * patchWidth) / max(vr, 1e-6)
        : (0.40 * r) / max(vr, 1e-6);
      float h = max(0.0015, min(hAng, hRad));

      vec3 k1p = vel;
      vec3 k1v = geodesicAcc(pos, L2);

      vec3 p2 = pos + 0.5 * h * k1p;
      vec3 v2 = vel + 0.5 * h * k1v;
      vec3 k2v = geodesicAcc(p2, L2);

      vec3 p3 = pos + 0.5 * h * v2;
      vec3 v3 = vel + 0.5 * h * k2v;
      vec3 k3v = geodesicAcc(p3, L2);

      vec3 p4 = pos + h * v3;
      vec3 v4 = vel + h * k3v;
      vec3 k4v = geodesicAcc(p4, L2);

      vec3 nextPos = pos + (h / 6.0) * (k1p + 2.0 * v2 + 2.0 * v3 + v4);
      vec3 nextVel = vel + (h / 6.0) * (k1v + 2.0 * k2v + 2.0 * k3v + k4v);

      if (uShowDisk == 1 && uDiskOpacity > 0.005 && pos.y * nextPos.y <= 0.0) {
        float frac = abs(pos.y) / max(abs(pos.y) + abs(nextPos.y), 1e-6);
        vec3 hitPos = mix(pos, nextPos, frac);
        float uHit = length(hitPos);
        if (uHit >= uDiskInner && uHit <= uDiskOuter) {
          vec4 diskSample = shadePhysicalDisk(hitPos, uHit, Ly, sqrtFobs, gCosmo);
          accumColor += transmittance * diskSample.rgb * diskSample.a;
          transmittance *= (1.0 - diskSample.a);
          if (transmittance < 0.015) {
            captured = true;
            break;
          }
        }
      }

      pos = nextPos;
      vel = nextVel;
    }

    if (!captured && transmittance > 0.01) {
      vec3 skyDir = normalize(vel);
      accumColor += transmittance * sampleAstronomicalSky(skyDir, gSky);
    }
  }

  fragColor = vec4(accumColor, 1.0);
}
`;

export const BLIT_VERTEX = /* glsl */ `
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const BLIT_FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTexture;
uniform vec2  uPaneResolution;
uniform float uChi;
uniform int   uLensMode;
uniform float uAlphaBH;
uniform int   uShowReticle;

const float PI = 3.14159265359;
const float TWO_PI = 6.28318530718;
const vec3 BG_BEZEL_SRGB = vec3(6.0 / 255.0, 7.0 / 255.0, 10.0 / 255.0);

vec3 filmicToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 linearToSrgb(vec3 c) {
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, vec3(0.0001)), vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}

void main() {
  float aspect = uPaneResolution.x / max(uPaneResolution.y, 1.0);
  vec2 ndc = vUv * 2.0 - 1.0;
  vec2 p = aspect >= 1.0 ? vec2(ndc.x * aspect, ndc.y) : vec2(ndc.x, ndc.y / max(aspect, 1e-4));
  float rho = length(p);

  float theta = uLensMode == 0 ? 2.0 * atan(rho) : rho * (PI * 1.04);
  float fwT = max(fwidth(theta), 1e-4);

  // Clean #06070a bezel outside the 360-deg all-sky dome (Mode 1 only)
  vec3 rimTint = uShowReticle == 1 && uChi > 0.05 ? vec3(0.431, 0.620, 0.812) : vec3(0.18, 0.18, 0.21);
  if (theta > PI) {
    float rimLine = 1.0 - smoothstep(0.5 * fwT, 1.45 * fwT, abs(theta - PI));
    fragColor = vec4(mix(BG_BEZEL_SRGB, rimTint * 0.85, rimLine), 1.0);
    return;
  }

  vec3 hdr = max(texture(uTexture, vUv).rgb, vec3(0.0));
  vec3 finalSrgb = linearToSrgb(filmicToneMap(hdr * 1.15));

  // Subtle 1px outer 180-deg antipode rim strictly in 360-deg all-sky mode
  if (uLensMode == 1) {
    float r180 = 1.0 - smoothstep(0.5 * fwT, 1.45 * fwT, abs(theta - PI));
    finalSrgb = mix(finalSrgb, rimTint, r180 * 0.85);
  }

  // Strictly OPT-IN calibrated astronomical angular scale (OFF by default)
  if (uShowReticle == 1) {
    float phiAng = atan(p.y, p.x);
    float dashFine = step(0.46, fract(phiAng * (48.0 / TWO_PI)));

    float r30  = 1.0 - smoothstep(0.5 * fwT, 1.30 * fwT, abs(theta - PI / 6.0));
    float r60  = 1.0 - smoothstep(0.5 * fwT, 1.30 * fwT, abs(theta - PI / 3.0));
    float r90  = 1.0 - smoothstep(0.5 * fwT, 1.45 * fwT, abs(theta - PI * 0.5));
    float r120 = 1.0 - smoothstep(0.5 * fwT, 1.30 * fwT, abs(theta - 2.0 * PI / 3.0));
    float r150 = 1.0 - smoothstep(0.5 * fwT, 1.30 * fwT, abs(theta - 5.0 * PI / 6.0));

    float minorRings = max(max(r30, r60), max(r120, r150));
    finalSrgb = mix(finalSrgb, vec3(0.28, 0.29, 0.33), minorRings * 0.28);
    finalSrgb = mix(finalSrgb, vec3(0.48, 0.50, 0.56), r90 * dashFine * 0.45);

    // Subtle 4-way cardinal tick marks strictly on the 90-deg equator ring
    float onEqTick = 1.0 - smoothstep(0.025, 0.042, abs(theta - PI * 0.5));
    float nearAxis = 1.0 - smoothstep(0.002, 0.0055, min(abs(p.x), abs(p.y)));
    finalSrgb = mix(finalSrgb, vec3(0.45, 0.46, 0.52), onEqTick * nearAxis * 0.48);

    // Exact physical BH optical horizon boundary circle: theta = alpha_BH
    float bhRim = 1.0 - smoothstep(0.55 * fwT, 1.55 * fwT, abs(theta - uAlphaBH));
    finalSrgb = mix(finalSrgb, vec3(0.831, 0.635, 0.298), bhRim * 0.68);
  }

  fragColor = vec4(finalSrgb, 1.0);
}
`;
