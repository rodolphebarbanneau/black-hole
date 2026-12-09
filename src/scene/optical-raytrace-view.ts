import * as THREE from 'three';
import {
  BLIT_FRAGMENT,
  BLIT_VERTEX,
  OPTICAL_RAYTRACER_FRAGMENT,
  OPTICAL_RAYTRACER_VERTEX,
} from '@/shaders/optical-raytracer.glsl';
import type { ObservatoryMetrics } from '@/physics';
import type { OpticalLensMode, OverlayFlags } from '@/config/observatory-config';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Left Pane: Pure Photorealistic Relativistic Geodesic Raytracer with 100% FIXED Optical Lenses.
 * - Zero dynamic zoom-out tricks: the black hole shadow genuinely inflates across the fixed frame as chi -> 1^-.
 * - 'stereographic' (Default, 180°): Exact Penrose-Rindler conformal projection theta = 2*atan(rho)
 *   (inscribed circle rho = 1 is the exact 90° Nariai equator; zero circular bezel).
 * - 'allsky' (360°): Fixed full 4*pi equidistant azimuthal dome showing front BH & rear cosmological hemispheres.
 */
export class OpticalRaytraceView {
  private readonly rayScene = new THREE.Scene();
  private readonly blitScene = new THREE.Scene();
  private readonly orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  private readonly rayMaterial: THREE.RawShaderMaterial;
  private readonly blitMaterial: THREE.RawShaderMaterial;
  private readonly quadGeo: THREE.PlaneGeometry;

  private renderTarget: THREE.WebGLRenderTarget;
  private rtScale = 0.90;
  private lastPaneWidth = 640;
  private lastPaneHeight = 480;

  private lensMode: OpticalLensMode = 'stereographic';
  private inclinationRad = (13 * Math.PI) / 180;
  private azimuthRad = 0;

  private targetInclinationRad = (13 * Math.PI) / 180;
  private targetAzimuthRad = 0;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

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
    supportsHalfFloat = true,
  ) {
    this.hitElement = hitElement;
    this.onUserAdjustDistance = onUserAdjustDistance;
    this.onUserResetDistance = onUserResetDistance;
    this.quadGeo = new THREE.PlaneGeometry(2, 2);

    this.renderTarget = new THREE.WebGLRenderTarget(512, 512, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: supportsHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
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
        uDiskOuter: { value: 8.8 },
        uDiskOpacity: { value: 1.0 },
        uDiskPlungeBlend: { value: 0.0 },
        uShowDisk: { value: 1 },
        uShowSkyGrid: { value: 0 },
        uLensMode: { value: 0 },
        uCamPos: { value: new THREE.Vector3(0, 2, 10) },
        uCamBasis: { value: new THREE.Matrix3() },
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
        uLensMode: { value: 0 },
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
    window.addEventListener('pointercancel', this.onPointerUpBound);
    hitElement.addEventListener('wheel', this.onWheelBound, { passive: false });
    hitElement.addEventListener('dblclick', this.onDblClickBound);
  }

  public setLensMode(mode: OpticalLensMode): void {
    this.lensMode = mode;
  }

  public getLensMode(): OpticalLensMode {
    return this.lensMode;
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

  public resetView(): void {
    this.targetInclinationRad = (13 * Math.PI) / 180;
    this.targetAzimuthRad = 0;
    this.onUserResetDistance?.();
  }

  private onDblClick(): void {
    this.resetView();
  }

  public adjustAdaptiveQuality(frameMs: number): void {
    if (frameMs > 22 && this.rtScale > 0.60) {
      this.rtScale = Math.max(0.60, this.rtScale - 0.06);
      this.resizeTarget(this.lastPaneWidth, this.lastPaneHeight);
    } else if (frameMs < 11 && this.rtScale < 0.95) {
      this.rtScale = Math.min(0.95, this.rtScale + 0.02);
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

    const maxPixels = 1_250_000;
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

    // Exact Stuchlik-Hledik (1999) accretion disk bounds:
    // - chi < 0.08: stable circular orbits in [u_ISCO, min(8.8, u_OSCO)] (cleanly inside u_obs = 10)
    // - chi >= 0.08: bound orbits vanish; plunging plasma stays strictly inside u_eq & 0.84*u_obs
    const diskBounds = metrics.diskBounds;
    const plungeBlend = smoothstep(0.08, 0.28, metrics.chi);
    let diskInner: number;
    let diskOuter: number;
    let diskOpacity: number;

    if (diskBounds.hasStableOrbits) {
      diskInner = diskBounds.uISCO;
      diskOuter = Math.min(8.8, diskBounds.uOSCO);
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

    const lensInt = this.lensMode === 'allsky' ? 1 : 0;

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
    u.uLensMode!.value = lensInt;
    (u.uCamPos!.value as THREE.Vector3).copy(this.camPosVec);
    (u.uCamBasis!.value as THREE.Matrix3).copy(this.basisMat);
    u.uAlphaBH!.value = metrics.shadowHalfAngleRad;

    const bu = this.blitMaterial.uniforms;
    bu.uChi!.value = metrics.chi;
    bu.uLensMode!.value = lensInt;
    bu.uAlphaBH!.value = metrics.shadowHalfAngleRad;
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

  public dispose(): void {
    this.hitElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
    this.hitElement.removeEventListener('wheel', this.onWheelBound);
    this.hitElement.removeEventListener('dblclick', this.onDblClickBound);
    this.quadGeo.dispose();
    this.rayMaterial.dispose();
    this.blitMaterial.dispose();
    this.renderTarget.dispose();
  }
}
