import type { ObservatoryFrameSnapshot } from '@/scene/ObservatoryEngine';

/**
 * Minimal edge-pinned typographic HUD for Tab 01 Observatory.
 * Zero floating cards, zero collisions, strictly mode-accurate physical captions.
 */
export class ObservatoryHud {
  private readonly seam: HTMLElement;
  private readonly figOptical: HTMLElement;
  private readonly footOptical: HTMLElement;
  private readonly figManifold: HTMLElement;
  private readonly figManifoldName: HTMLElement;
  private readonly obsLegend: HTMLElement;
  private readonly obsInlineCtrl: HTMLElement;

  private lastLegendKey = '';

  constructor() {
    this.seam = document.getElementById('obs-seam') as HTMLElement;
    this.figOptical = document.getElementById('fig-optical') as HTMLElement;
    this.footOptical = document.getElementById('foot-optical') as HTMLElement;
    this.figManifold = document.getElementById('fig-manifold') as HTMLElement;
    this.figManifoldName = document.getElementById('fig-manifold-name') as HTMLElement;
    this.obsLegend = document.getElementById('obs-legend') as HTMLElement;
    this.obsInlineCtrl = document.getElementById('obs-inline-ctrl') as HTMLElement;
  }

  public update(frame: ObservatoryFrameSnapshot): void {
    const { opticalPane, geometryPane, viewMode, geometryMode, metrics } = frame;

    // 1px Swiss seam divider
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

    // Left Pane (Apparent Optical Reality)
    if (opticalPane.visible) {
      this.figOptical.style.display = 'flex';
      this.figOptical.style.left = `${opticalPane.x + 14}px`;
      this.figOptical.style.top = `${opticalPane.y + 12}px`;

      this.footOptical.style.display = 'block';
      this.footOptical.style.left = `${opticalPane.x + 14}px`;
      this.footOptical.style.top = `${opticalPane.y + opticalPane.height - 24}px`;

      if (metrics.chi > 1.002) {
        this.footOptical.textContent =
          'f(u) < 0 EVERYWHERE · NO HORIZONS · KANTOWSKI–SACHS ANISOTROPIC SKY';
      } else if (metrics.chi >= 0.994) {
        this.footOptical.textContent =
          'NARIAI LIMIT (dS₂ × S²) · 2α = 180.0° · T_BH = T_c = 4/3 T_H';
      } else {
        const expPart = frame.exposureEv > 0.2 ? ` · +${frame.exposureEv.toFixed(1)} EV` : '';
        this.footOptical.textContent = `2α_shadow ${metrics.shadowDiameterDeg.toFixed(1)}° · b_crit ${metrics.bCritRs.toFixed(2)} r_s · r_obs ${metrics.uObs.toFixed(2)} r_s${expPart}`;
      }
    } else {
      this.figOptical.style.display = 'none';
      this.footOptical.style.display = 'none';
    }

    // Right Pane (Exact GR Isometric Embedding)
    if (geometryPane.visible) {
      this.figManifold.style.display = 'flex';
      this.figManifold.style.left = `${geometryPane.x + 14}px`;
      this.figManifold.style.top = `${geometryPane.y + 12}px`;

      if (geometryMode === 'lapse') {
        if (metrics.chi >= 0.999) {
          this.figManifoldName.textContent =
            'CONVERGED HORIZON PLANE · √max(0, f) ≡ 0 EVERYWHERE (FLAT Y = 0)';
        } else {
          this.figManifoldName.textContent =
            `OPTICAL-LAPSE MANIFOLD · R = u/√f, Y = √f(u; χ) · R_mouth = ${metrics.bCritRs.toFixed(2)} r_s`;
        }
      } else if (frame.isKantowskiSachs) {
        this.figManifoldName.textContent =
          `KANTOWSKI–SACHS HOMOGENEOUS CYLINDER (Σ = ℝ × S² · R = ${metrics.uEq.toFixed(2)} r_s · K = 0)`;
      } else if (geometryMode === 'optical') {
        const scaleStr = Number.isFinite(frame.scaleUnitRs)
          ? `1 UNIT = ${frame.scaleUnitRs.toFixed(2)} r_s`
          : 'NARIAI H² CATENOID · K_opt = 0';
        this.figManifoldName.textContent = `ABRAMOWICZ ISOMETRIC EMBEDDING (${scaleStr})`;
      } else {
        const lenStr = Number.isFinite(frame.patchProperLengthRs)
          ? `L_prop = ${frame.patchProperLengthRs.toFixed(2)} r_s`
          : 'L_prop = ∞';
        this.figManifoldName.textContent = `FLAMM–KOTTLER PROPER SPATIAL EMBEDDING (${lenStr})`;
      }

      const legendKey =
        geometryMode === 'lapse'
          ? metrics.chi >= 0.999
            ? 'lapse-flat'
            : 'lapse'
          : frame.isKantowskiSachs
            ? 'ks'
            : geometryMode;
      if (legendKey !== this.lastLegendKey) {
        this.lastLegendKey = legendKey;
        this.renderLegend(legendKey);
      }

      this.obsLegend.style.display = 'flex';
      if (geometryPane.width >= 580) {
        this.obsLegend.style.left = `${geometryPane.x + 14}px`;
        this.obsLegend.style.top = `${geometryPane.y + geometryPane.height - 24}px`;
      } else {
        this.obsLegend.style.left = `${geometryPane.x + 14}px`;
        this.obsLegend.style.top = `${geometryPane.y + 30}px`;
      }

      this.obsInlineCtrl.style.display = 'inline-flex';
      const rightEdgeInset = Math.max(
        12,
        frame.totalWidth - (geometryPane.x + geometryPane.width) + 12,
      );
      const bottomEdgeInset = Math.max(
        10,
        frame.totalHeight - (geometryPane.y + geometryPane.height) + 10,
      );
      this.obsInlineCtrl.style.right = `${rightEdgeInset}px`;
      this.obsInlineCtrl.style.bottom = `${bottomEdgeInset}px`;
    } else {
      this.figManifold.style.display = 'none';
      this.obsLegend.style.display = 'none';
      this.obsInlineCtrl.style.display = 'none';
    }
  }

  private renderLegend(mode: string): void {
    if (mode === 'lapse') {
      this.obsLegend.innerHTML = `
        <span class="leg-item"><i class="leg-line leg-photon"></i><span class="leg-full">Photon Mouth (u = 1.5, b_crit)</span><span class="leg-short">u = 1.5</span></span>
        <span class="leg-item"><i class="leg-line leg-cosmo"></i><span class="leg-full">Equilibrium Crest (u_eq)</span><span class="leg-short">u_eq</span></span>
        <span class="leg-item"><i class="leg-line leg-light"></i><span class="leg-full">Observer u_obs</span><span class="leg-short">u_obs</span></span>
      `;
      return;
    }

    if (mode === 'lapse-flat') {
      this.obsLegend.innerHTML = `
        <span class="leg-item"><i class="leg-line leg-light"></i><span>Flat Horizon Plane (√f ≡ 0, R → ∞)</span></span>
      `;
      return;
    }

    if (mode === 'ks') {
      this.obsLegend.innerHTML = `
        <span class="leg-item"><i class="leg-line leg-light"></i><span>Z = 0 Section</span></span>
        <span class="leg-item"><i class="leg-line leg-dashed"></i><span>u_eq Bounce Slice (K = 0)</span></span>
      `;
      return;
    }

    if (mode === 'optical') {
      this.obsLegend.innerHTML = `
        <span class="leg-item"><i class="leg-line leg-photon"></i><span class="leg-full">Photon Waist (u = 1.5)</span><span class="leg-short">u = 1.5</span></span>
        <span class="leg-item"><i class="leg-line leg-dashed"></i><span class="leg-full">E³ / E²·¹ Rim (N = 0)</span><span class="leg-short">N = 0</span></span>
        <span class="leg-item"><i class="leg-line leg-light"></i><span class="leg-full">Observer u_obs</span><span class="leg-short">u_obs</span></span>
      `;
      return;
    }

    this.obsLegend.innerHTML = `
      <span class="leg-item"><i class="leg-line leg-horizon"></i><span class="leg-full">BH Horizon (u_BH)</span><span class="leg-short">u_BH</span></span>
      <span class="leg-item"><i class="leg-line leg-photon"></i><span class="leg-full">Photon Sphere (1.5)</span><span class="leg-short">1.5 r_s</span></span>
      <span class="leg-item"><i class="leg-line leg-cosmo"></i><span class="leg-full">Cosmo Horizon (u_c)</span><span class="leg-short">u_c</span></span>
    `;
  }
}
