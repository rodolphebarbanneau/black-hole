import * as THREE from 'three';
import {
  BLIT_FRAGMENT,
  BLIT_VERTEX,
  OPTICAL_RAYTRACER_FRAGMENT,
  OPTICAL_RAYTRACER_VERTEX,
} from '@/shaders/optical-raytracer.glsl';
import {
  resolveObserverRadius,
  shadowHalfAngleRad,
  type ObservatoryMetrics,
} from '@/physics';
import type { OverlayFlags } from '@/config/observatory-config';

const REF_U_OBS = 10.0;
const VACUUM_REF_ALPHA = shadowHalfAngleRad(REF_U_OBS, 0);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Left Pane: Pure Photorealistic Relativistic Geodesic Raytracer.
 * - Clean optical pinhole camera at chi = 0, smoothly widening to a full 4*pi equidistant azimuthal dome as chi -> 1.
 * - Zero forced reticle or sky-grid overlays by default (both strictly opt-in).
 * - Physically exact Nariai limit (chi = 1) and analytical Kantowski-Sachs cosmology (chi > 1).
 */
export class OpticalRaytraceView {
  private readonly rayScene = new THREE.Scene();
  private readonly blitScene = new THREE.Scene();
  private readonly orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  private readonly rayMaterial: THREE.RawShaderMaterial;
  private readonly blitMaterial: THREE.RawShaderMaterial;
  private readonly quadGeo: THREE.PlaneGeometry;

  private renderTarget: THREE.WebGLRenderTarget;
  private rtScale = 0.88;
  private lastPaneWidth = 640;
  private lastPaneHeight = 480;

  private inclinationRad = (13 * Math.PI) / 180;
  private azimuthRad = 0;
  private fovDeg = 48;

  private targetInclinationRad = (13 * Math.PI) / 180;
  private targetAzimuthRad = 0;
  private targetFovDeg = 48;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private latestExposureEv = 0;
  private latestEdgeAngleRad = (24 * Math.PI) / 180;

  private readonly camPosVec = new THREE.Vector3();
  private readonly forwardVec = new THREE.Vector3();
  private readonly rightVec = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3();
  private readonly worldUp = new THREE.Vector3(0, 1, 0);
  private readonly basisMat = new THREE.Matrix3();

  private readonly hitElement: HTMLElement;
  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;
  private readonly onPointerUpBound: (e: PointerEvent) => void;
  private readonly onWheelBound: (e: WheelEvent) => void;
  private readonly onDblClickBound: () => void;
  private readonly onUserAdjustDistance?: (deltaU: number) => void;
  private readonly onUserResetDistance?: () => void;

  constructor(
    hitElement: HTMLElement,
    onUserAdjustDistance?: (deltaU: number) => void,
    onUserResetDistance?: () => void,
  ) {
    this.hitElement = hitElement;
    this.onUserAdjustDistance = onUserAdjustDistance;
    this.onUserResetDistance = onUserResetDistance;
    this.quadGeo = new THREE.PlaneGeometry(2, 2);

    this.renderTarget = new THREE.WebGLRenderTarget(512, 512, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: false,
      stencilBuffer: false,
    });

    this.rayMaterial = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      vertexShader: OPTICAL_RAYTRACER_VERTEX,
      fragmentShader: OPTICAL_RAYTRACER_FRAGMENT,
      uniforms: {
        uResolution: { value: new THREE.Vector2(512, 512) },
        uTime: { value: 0 },
        uChi: { value: 0 },
        uObsU: { value: 10 },
        uObsF: { value: 0.9 },
        uUBH: { value: 1 },
        uUCosmo: { value: 1e5 },
        uDiskInner: { value: 3.0 },
        uDiskOuter: { value: 11.5 },
        uDiskOpacity: { value: 1.0 },
        uDiskPlungeBlend: { value: 0.0 },
        uShowDisk: { value: 1 },
        uShowSkyGrid: { value: 0 },
        uCamPos: { value: new THREE.Vector3(0, 2, 10) },
        uCamBasis: { value: new THREE.Matrix3() },
        uEdgeAngleRad: { value: (24 * Math.PI) / 180 },
        uProjKappa: { value: 0 },
        uAlphaBH: { value: 0.25 },
      },
    });

    this.blitMaterial = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      vertexShader: BLIT_VERTEX,
      fragmentShader: BLIT_FRAGMENT,
      uniforms: {
        uTexture: { value: this.renderTarget.texture },
        uPaneResolution: { value: new THREE.Vector2(640, 480) },
        uChi: { value: 0 },
        uEdgeAngleRad: { value: (24 * Math.PI) / 180 },
        uProjKappa: { value: 0 },
        uAlphaBH: { value: 0.25 },
        uShowReticle: { value: 0 },
      },
    });

    this.rayScene.add(new THREE.Mesh(this.quadGeo, this.rayMaterial));
    this.blitScene.add(new THREE.Mesh(this.quadGeo, this.blitMaterial));

    this.onPointerDownBound = this.onPointerDown.bind(this);
    this.onPointerMoveBound = this.onPointerMove.bind(this);
    this.onPointerUpBound = this.onPointerUp.bind(this);
    this.onWheelBound = this.onWheel.bind(this);
    this.onDblClickBound = this.onDblClick.bind(this);

    hitElement.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    hitElement.addEventListener('wheel', this.onWheelBound, { passive: false });
    hitElement.addEventListener('dblclick', this.onDblClickBound);
  }

  private onPointerDown(e: PointerEvent): void {
    if (e.button !== 0) return;
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.hitElement.setPointerCapture?.(e.pointerId);
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    this.targetAzimuthRad -= dx * 0.0055;
    this.targetInclinationRad = Math.max(
      -Math.PI * 0.47,
      Math.min(Math.PI * 0.47, this.targetInclinationRad + dy * 0.0055),
    );
  }

  private onPointerUp(e: PointerEvent): void {
    if (!this.isDragging) return;
    this.isDragging = false;
    if (this.hitElement.hasPointerCapture?.(e.pointerId)) {
      this.hitElement.releasePointerCapture(e.pointerId);
    }
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    this.onUserAdjustDistance?.(Math.sign(e.deltaY) * 0.55);
  }

  private onDblClick(): void {
    this.targetInclinationRad = (13 * Math.PI) / 180;
    this.targetAzimuthRad = 0;
    this.onUserResetDistance?.();
  }

  public adjustAdaptiveQuality(frameMs: number): void {
    if (frameMs > 22 && this.rtScale > 0.58) {
      this.rtScale = Math.max(0.58, this.rtScale - 0.06);
      this.resizeTarget(this.lastPaneWidth, this.lastPaneHeight);
    } else if (frameMs < 11 && this.rtScale < 0.94) {
      this.rtScale = Math.min(0.94, this.rtScale + 0.02);
      this.resizeTarget(this.lastPaneWidth, this.lastPaneHeight);
    }
  }

  private resizeTarget(paneWidthCss: number, paneHeightCss: number): void {
    this.lastPaneWidth = Math.max(1, paneWidthCss);
    this.lastPaneHeight = Math.max(1, paneHeightCss);
    (this.blitMaterial.uniforms.uPaneResolution!.value as THREE.Vector2).set(
      this.lastPaneWidth,
      this.lastPaneHeight,
    );

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let rtW = Math.max(64, Math.round(this.lastPaneWidth * dpr * this.rtScale));
    let rtH = Math.max(64, Math.round(this.lastPaneHeight * dpr * this.rtScale));

    const maxPixels = 1_100_000;
    const pixels = rtW * rtH;
    if (pixels > maxPixels) {
      const shrink = Math.sqrt(maxPixels / pixels);
      rtW = Math.max(64, Math.round(rtW * shrink));
      rtH = Math.max(64, Math.round(rtH * shrink));
    }

    if (this.renderTarget.width !== rtW || this.renderTarget.height !== rtH) {
      this.renderTarget.setSize(rtW, rtH);
      (this.rayMaterial.uniforms.uResolution!.value as THREE.Vector2).set(rtW, rtH);
    }
  }

  public updateUniforms(
    dt: number,
    elapsedTime: number,
    metrics: ObservatoryMetrics,
    overlays: OverlayFlags,
  ): void {
    const smooth = 1 - Math.exp(-9.0 * Math.max(dt, 0.016));
    this.inclinationRad += (this.targetInclinationRad - this.inclinationRad) * smooth;
    this.azimuthRad += (this.targetAzimuthRad - this.azimuthRad) * smooth;
    this.fovDeg += (this.targetFovDeg - this.fovDeg) * smooth;

    const uObs = metrics.uObs;
    const cosInc = Math.cos(this.inclinationRad);
    const sinInc = Math.sin(this.inclinationRad);

    this.camPosVec.set(
      uObs * cosInc * Math.sin(this.azimuthRad),
      uObs * sinInc,
      uObs * cosInc * Math.cos(this.azimuthRad),
    );

    this.forwardVec.copy(this.camPosVec).negate().normalize();
    this.rightVec.crossVectors(this.forwardVec, this.worldUp);
    if (this.rightVec.lengthSq() < 1e-6) {
      this.rightVec.set(1, 0, 0);
    } else {
      this.rightVec.normalize();
    }
    this.upVec.crossVectors(this.rightVec, this.forwardVec).normalize();

    this.basisMat.set(
      this.rightVec.x, this.upVec.x, this.forwardVec.x,
      this.rightVec.y, this.upVec.y, this.forwardVec.y,
      this.rightVec.z, this.upVec.z, this.forwardVec.z,
    );

    // Strictly monotonic equidistant azimuthal FOV tied to canonical u_ref = 10 shadow angle:
    // - Zero zoom-in / zoom-out oscillation across chi = 0 -> 1 (on-screen shadow grows smoothly 0.36 -> 0.47!)
    // - If the user scrolls close to/inside the photon sphere (alpha_BH > 0.72 * baseEdge), smoothly widens
    //   into the full 360-deg all-sky dome so the black hole wrapping >50% of the sky remains clearly visible!
    const refU = resolveObserverRadius(REF_U_OBS, metrics.chi, false);
    const refAlpha = Math.max(VACUUM_REF_ALPHA, shadowHalfAngleRad(refU, metrics.chi));
    const baseEdge = 2.0 * refAlpha + Math.PI * 0.06;
    const neededEdge = metrics.shadowHalfAngleRad / 0.72;
    const edgeAngleRad = Math.min(Math.PI * 1.06, Math.max(baseEdge, neededEdge));
    const projKappa = 1.0;
    this.latestEdgeAngleRad = edgeAngleRad;

    const alphaBH = metrics.shadowHalfAngleRad;
    const gCosmo = Math.max(metrics.dilationContrast, 0.08);
    const autoGain = 1 / Math.pow(gCosmo, 2.4);
    this.latestExposureEv = Math.log2(Math.max(1, autoGain));

    // Exact Stuchlik-Hledik (1999) accretion disk bounds:
    // - For chi < 0.08: stable circular orbits strictly inside [u_ISCO, min(11.5, u_OSCO)] (always inside u_eq!)
    // - For chi >= 0.08: NO bound circular orbits exist beyond u_eq; remaining transient plunging plasma stays
    //   strictly inside both u_eq (gravitational attraction zone) and 0.84*u_obs so the camera NEVER crashes into it!
    const diskBounds = metrics.diskBounds;
    const plungeBlend = smoothstep(0.08, 0.28, metrics.chi);
    let diskInner: number;
    let diskOuter: number;
    let diskOpacity: number;

    if (diskBounds.hasStableOrbits) {
      diskInner = diskBounds.uISCO;
      diskOuter = Math.min(11.5, diskBounds.uOSCO);
      diskOpacity = 1.0;
    } else {
      const maxBoundU = Math.min(uObs * 0.84, metrics.uEq * 0.90, 6.0);
      const innerTarget = Math.max(metrics.horizons.uBH * 1.08, 1.54);
      diskInner = Math.min(3.75 * (1 - plungeBlend) + innerTarget * plungeBlend, maxBoundU - 0.05);
      const outerTarget = Math.min(maxBoundU, 3.75 * (1 - plungeBlend) + (innerTarget + 0.65) * plungeBlend);
      diskOuter = Math.max(diskInner + 0.05, outerTarget);
      const clearance = smoothstep(0.10, 0.45, maxBoundU - diskInner);
      diskOpacity = (1 - smoothstep(0.08, 0.48, metrics.chi)) * 0.88 * clearance;
    }

    const u = this.rayMaterial.uniforms;
    u.uTime!.value = elapsedTime;
    u.uChi!.value = metrics.chi;
    u.uObsU!.value = uObs;
    u.uObsF!.value = metrics.fObs;
    u.uUBH!.value = metrics.horizons.uBH;
    u.uUCosmo!.value = Number.isFinite(metrics.horizons.uCosmo) ? metrics.horizons.uCosmo : 1e5;
    u.uDiskInner!.value = diskInner;
    u.uDiskOuter!.value = diskOuter;
    u.uDiskOpacity!.value = diskOpacity;
    u.uDiskPlungeBlend!.value = plungeBlend;
    u.uShowDisk!.value = overlays.accretionDisk ? 1 : 0;
    u.uShowSkyGrid!.value = overlays.skyGrid ? 1 : 0;
    (u.uCamPos!.value as THREE.Vector3).copy(this.camPosVec);
    (u.uCamBasis!.value as THREE.Matrix3).copy(this.basisMat);
    u.uEdgeAngleRad!.value = edgeAngleRad;
    u.uProjKappa!.value = projKappa;
    u.uAlphaBH!.value = alphaBH;

    const bu = this.blitMaterial.uniforms;
    bu.uChi!.value = metrics.chi;
    bu.uEdgeAngleRad!.value = edgeAngleRad;
    bu.uProjKappa!.value = projKappa;
    bu.uAlphaBH!.value = alphaBH;
    bu.uShowReticle!.value = overlays.reticle ? 1 : 0;
  }

  public render(
    renderer: THREE.WebGLRenderer,
    viewportX: number,
    viewportY: number,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    this.resizeTarget(viewportWidth, viewportHeight);

    renderer.setRenderTarget(this.renderTarget);
    renderer.setScissorTest(false);
    renderer.render(this.rayScene, this.orthoCam);

    renderer.setRenderTarget(null);
    renderer.setScissorTest(true);
    renderer.setViewport(viewportX, viewportY, viewportWidth, viewportHeight);
    renderer.setScissor(viewportX, viewportY, viewportWidth, viewportHeight);
    renderer.render(this.blitScene, this.orthoCam);
  }

  public getOpticalTelemetry(): {
    exposureEv: number;
    edgeAngleRad: number;
    isFullSkyDome: boolean;
  } {
    return {
      exposureEv: this.latestExposureEv,
      edgeAngleRad: this.latestEdgeAngleRad,
      isFullSkyDome: this.latestEdgeAngleRad >= Math.PI * 0.96,
    };
  }

  public dispose(): void {
    this.hitElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    this.hitElement.removeEventListener('wheel', this.onWheelBound);
    this.hitElement.removeEventListener('dblclick', this.onDblClickBound);
    this.quadGeo.dispose();
    this.rayMaterial.dispose();
    this.blitMaterial.dispose();
    this.renderTarget.dispose();
  }
}
