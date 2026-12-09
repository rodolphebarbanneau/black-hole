import type { ObservatoryFrameSnapshot, PaneRect } from '@/scene/observatory-engine';

/**
 * Pane-synced Flexbox HUD for Tab 01 Observatory.
 * - Zero manual coordinate collisions (headers & toolbars live inside pane-synced flex containers)
 * - Strict dirty-checking on rects, captions, 3D pins, and legends (zero 60fps DOM churn on static frames)
 * - Unified conformal asymptotic threshold driven strictly by frame.conformalTelemetry.isConverged
 */
export class ObservatoryHud {
  private readonly appRoot: HTMLElement;
  private readonly seam: HTMLElement;
  private readonly paneOptical: HTMLElement;
  private readonly paneGeometry: HTMLElement;

  private readonly figOpticalName: HTMLElement;
  private readonly footOptical: HTMLElement;

  private readonly figManifoldName: HTMLElement;
  private readonly markerSingularity: HTMLElement;
  private readonly markerHorizon: HTMLElement;
  private readonly obsLegend: HTMLElement;

  private lastSeamKey = '';
  private lastOpticalRectKey = '';
  private lastGeometryRectKey = '';
  private lastOpticalTitle = '';
  private lastOpticalFoot = '';
  private lastManifoldTitle = '';
  private lastSingularityKey = '';
  private lastHorizonKey = '';
  private lastLegendKey = '';
  private markedReady = false;

  constructor() {
    this.appRoot = document.getElementById('app') as HTMLElement;
    this.seam = document.getElementById('obs-seam') as HTMLElement;
    this.paneOptical = document.getElementById('pane-hud-optical') as HTMLElement;
    this.paneGeometry = document.getElementById('pane-hud-geometry') as HTMLElement;

    this.figOpticalName = document.getElementById('fig-optical-name') as HTMLElement;
    this.footOptical = document.getElementById('foot-optical') as HTMLElement;

    this.figManifoldName = document.getElementById('fig-manifold-name') as HTMLElement;
    this.markerSingularity = document.getElementById('marker-singularity') as HTMLElement;
    this.markerHorizon = document.getElementById('marker-horizon') as HTMLElement;
    this.obsLegend = document.getElementById('obs-legend') as HTMLElement;
  }

  public update(frame: ObservatoryFrameSnapshot): void {
    const { opticalPane, geometryPane, viewMode, geometryMode, metrics } = frame;

    // 1px Swiss seam divider
    const seamKey =
      viewMode === 'split'
        ? geometryPane.x > 0
          ? `v:${opticalPane.width}`
          : `h:${opticalPane.height}`
        : '0';
    if (seamKey !== this.lastSeamKey) {
      this.lastSeamKey = seamKey;
      if (viewMode === 'split') {
        this.seam.style.display = 'block';
        if (geometryPane.x > 0) {
          this.seam.style.left = `${opticalPane.width}px`;
          this.seam.style.top = '0px';
          this.seam.style.width = '1px';
          this.seam.style.height = '100%';
        } else {
          this.seam.style.left = '0px';
          this.seam.style.top = `${opticalPane.height}px`;
          this.seam.style.width = '100%';
          this.seam.style.height = '1px';
        }
      } else {
        this.seam.style.display = 'none';
      }
    }

    // Sync pane-local Flexbox overlay bounding boxes ONLY when rects change
    this.lastOpticalRectKey = this.syncPaneRect(this.paneOptical, opticalPane, this.lastOpticalRectKey);
    this.lastGeometryRectKey = this.syncPaneRect(this.paneGeometry, geometryPane, this.lastGeometryRectKey);

    // Left Pane (Fixed-Lens Relativistic Sky Raytracer)
    if (opticalPane.visible) {
      const opticalTitle =
        frame.opticalLensMode === 'allsky'
          ? metrics.chi > 0.005
            ? '360° All-Sky Dome · Rim = 180° Behind (toward r_c)'
            : '360° All-Sky Dome · Rim = 180° Behind'
          : `180° Stereographic · 2α_BH ${metrics.shadowDiameterDeg.toFixed(1)}°`;
      if (opticalTitle !== this.lastOpticalTitle) {
        this.lastOpticalTitle = opticalTitle;
        this.figOpticalName.textContent = opticalTitle;
      }

      const opticalFoot =
        metrics.chi < 0.01
          ? `r_obs ${metrics.uObs.toFixed(2)} r_s · Drag to orbit · Scroll to zoom`
          : `r_obs ${metrics.uObs.toFixed(2)} r_s · γ_eq ${(1 / Math.max(metrics.dilationContrast, 1e-4)).toFixed(1)}×`;
      if (opticalFoot !== this.lastOpticalFoot) {
        this.lastOpticalFoot = opticalFoot;
        this.footOptical.textContent = opticalFoot;
      }
    }

    // Right Pane (3D Geometric Manifold)
    if (geometryPane.visible) {
      const ct = frame.conformalTelemetry;
      let manifoldTitle: string;

      if (geometryMode === 'conformal') {
        if (ct.isConverged) {
          manifoldTitle = 'Converged Horizon Plane · b_crit → ∞ · Flat Y = 0';
        } else {
          const bCritStr = metrics.bCritRs >= 100 ? metrics.bCritRs.toFixed(1) : metrics.bCritRs.toFixed(2);
          const lamStr = ct.lambdaScale >= 100 ? ct.lambdaScale.toFixed(1) : ct.lambdaScale.toFixed(2);
          manifoldTitle = `Conformal Funnel · λ = ${lamStr}× · b_crit = ${bCritStr} r_s`;
        }
      } else if (frame.isKantowskiSachs) {
        manifoldTitle = `Kantowski–Sachs Equatorial Cylinder (R = ${metrics.uEq.toFixed(2)} r_s · K_2D = 0)`;
      } else if (geometryMode === 'optical') {
        const scaleStr = Number.isFinite(frame.scaleUnitRs)
          ? `E³ / E²·¹ · 1 unit = ${frame.scaleUnitRs.toFixed(2)} r_s`
          : 'Nariai H² Catenoid';
        manifoldTitle = `Abramowicz Optical Embedding (${scaleStr})`;
      } else {
        const lenStr = Number.isFinite(frame.patchProperLengthRs)
          ? `L_prop = ${frame.patchProperLengthRs.toFixed(2)} r_s`
          : 'L_prop = ∞';
        manifoldTitle = `Flamm–Kottler Proper Spatial Slice (${lenStr})`;
      }

      if (manifoldTitle !== this.lastManifoldTitle) {
        this.lastManifoldTitle = manifoldTitle;
        this.figManifoldName.textContent = manifoldTitle;
      }

      // 3D-projected vector annotations in local pane coordinates inside #pane-hud-geometry
      const { singularity, horizon } = frame.markers;
      if (geometryMode === 'conformal' && singularity.visible) {
        const isAsympFlat = ct.isConverged;
        const label = isAsympFlat ? 'H, S → ∞' : 'S (→ −∞)';
        const sx = (singularity.x + (isAsympFlat ? 0 : 12)).toFixed(1);
        const sy = (singularity.y + (isAsympFlat ? -14 : 0)).toFixed(1);
        const singKey = `1:${isAsympFlat ? 1 : 0}:${label}:${sx}:${sy}`;
        if (singKey !== this.lastSingularityKey) {
          this.lastSingularityKey = singKey;
          this.markerSingularity.style.display = 'inline-flex';
          this.markerSingularity.textContent = label;
          this.markerSingularity.classList.toggle('is-converged', isAsympFlat);
          this.markerSingularity.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(${isAsympFlat ? '-50%' : '0%'}, -50%)`;
        }
      } else if (this.lastSingularityKey !== '0') {
        this.lastSingularityKey = '0';
        this.markerSingularity.style.display = 'none';
      }

      if (geometryMode === 'conformal' && horizon.visible) {
        const bStr = metrics.bCritRs >= 100 ? metrics.bCritRs.toFixed(1) : metrics.bCritRs.toFixed(2);
        const label = `b_crit · ${bStr} r_s`;
        const hx = (horizon.x + 10).toFixed(1);
        const hy = (horizon.y - 10).toFixed(1);
        const horKey = `1:${label}:${hx}:${hy}`;
        if (horKey !== this.lastHorizonKey) {
          this.lastHorizonKey = horKey;
          this.markerHorizon.style.display = 'inline-flex';
          this.markerHorizon.textContent = label;
          this.markerHorizon.style.transform = `translate3d(${hx}px, ${hy}px, 0) translate(0%, -50%)`;
        }
      } else if (this.lastHorizonKey !== '0') {
        this.lastHorizonKey = '0';
        this.markerHorizon.style.display = 'none';
      }

      const legendKey =
        geometryMode === 'conformal'
          ? ct.isConverged
            ? 'conformal-flat'
            : 'conformal'
          : frame.isKantowskiSachs
            ? 'ks'
            : geometryMode;
      if (legendKey !== this.lastLegendKey) {
        this.lastLegendKey = legendKey;
        this.renderLegend(legendKey);
      }
    }

    if (!this.markedReady) {
      this.markedReady = true;
      this.appRoot.dataset.ready = 'true';
    }
  }

  private syncPaneRect(el: HTMLElement, rect: PaneRect, lastKey: string): string {
    const key = rect.visible ? `1:${rect.x},${rect.y},${rect.width},${rect.height}` : '0';
    if (key === lastKey) return lastKey;
    if (rect.visible) {
      el.style.display = 'flex';
      el.style.left = `${rect.x}px`;
      el.style.top = `${rect.y}px`;
      el.style.width = `${rect.width}px`;
      el.style.height = `${rect.height}px`;
    } else {
      el.style.display = 'none';
    }
    return key;
  }

  private renderLegend(mode: string): void {
    if (mode === 'conformal') {
      this.obsLegend.innerHTML = `
        <span class="leg-item"><i class="leg-line leg-photon-dashed"></i><span class="leg-full">Optical Mouth b_crit(χ) (Y = 0)</span><span class="leg-short">b_crit(χ)</span></span>
        <span class="leg-item"><i class="leg-line leg-photon"></i><span class="leg-full">Stretched Core (R &lt; b_crit)</span><span class="leg-short">R &lt; b_crit</span></span>
        <span class="leg-item"><i class="leg-line leg-dashed"></i><span class="leg-full">Dashed Core → S (−∞)</span><span class="leg-short">→ S (−∞)</span></span>
      `;
      return;
    }

    if (mode === 'conformal-flat') {
      this.obsLegend.innerHTML = `
        <span class="leg-item"><i class="leg-line leg-photon"></i><span class="leg-full">Asymptotic Horizon Plane (b_crit → ∞ · Y → 0)</span><span class="leg-short">Y → 0 (b_crit → ∞)</span></span>
      `;
      return;
    }

    if (mode === 'ks') {
      this.obsLegend.innerHTML = `
        <span class="leg-item"><i class="leg-line leg-light"></i><span class="leg-full">Z = 0 Section</span><span class="leg-short">Z = 0</span></span>
        <span class="leg-item"><i class="leg-line leg-dashed"></i><span class="leg-full">u_eq Equatorial Slice (K_2D = 0)</span><span class="leg-short">u_eq (K_2D = 0)</span></span>
      `;
      return;
    }

    if (mode === 'optical') {
      this.obsLegend.innerHTML = `
        <span class="leg-item"><i class="leg-line leg-photon"></i><span class="leg-full">Photon Waist (1.5 r_s)</span><span class="leg-short">1.5 r_s</span></span>
        <span class="leg-item"><i class="leg-line leg-dashed"></i><span class="leg-full">E³ / E²·¹ Rim</span><span class="leg-short">Rim</span></span>
        <span class="leg-item"><i class="leg-line leg-light"></i><span class="leg-full">Observer r_obs</span><span class="leg-short">r_obs</span></span>
      `;
      return;
    }

    this.obsLegend.innerHTML = `
      <span class="leg-item"><i class="leg-line leg-horizon"></i><span class="leg-full">BH Horizon (r_BH)</span><span class="leg-short">r_BH</span></span>
      <span class="leg-item"><i class="leg-line leg-photon"></i><span class="leg-full">Photon Sphere (1.5 r_s)</span><span class="leg-short">1.5 r_s</span></span>
      <span class="leg-item"><i class="leg-line leg-cosmo"></i><span class="leg-full">Cosmic Horizon (r_c)</span><span class="leg-short">r_c</span></span>
    `;
  }
}
