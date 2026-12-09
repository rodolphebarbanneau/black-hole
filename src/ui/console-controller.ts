import {
  PHOTON_SPHERE_U,
  conformalDilatationFactor,
  evaluateCurvatureInvariants,
  type ObservatoryMetrics,
  type ObservatoryParams,
} from '@/physics';
import {
  MAX_ASYMPTOTIC_CHI,
  chiToEta,
  etaToChi,
  type CameraPresetId,
  type GeometryMode,
  type OverlayFlags,
  type ViewMode,
  type WorkspaceTab,
} from '@/config/observatory-config';
import type { ObservatoryEngine, ObservatoryFrameSnapshot } from '@/scene/observatory-engine';
import { ObservatoryHud } from './observatory-hud';
import { MathPenroseView } from './math-penrose-view';
import { PaperView } from './paper-view';

/**
 * Unified Vercel/Geist Mono controller across:
 * - Header tabs (01 Observatory, 02 Math & Penrose, 03 Paper) + layout segmented control + PNG export
 * - Live physical status bar (regime badge, exact GR summary, live formula)
 * - Strictly physical parameter console (logarithmic χ → 1⁻, 4 layer toggles, 4 tabular KPIs)
 */
export class ConsoleController {
  private readonly engine: ObservatoryEngine;
  private readonly obsHud: ObservatoryHud;
  private readonly mathView: MathPenroseView;

  private activeTab: WorkspaceTab = 'observatory';

  private readonly appRoot: HTMLElement;
  private readonly viewModeGroup: HTMLElement;
  private readonly hdrRegimePill: HTMLElement;
  private readonly btnSnapshot: HTMLButtonElement;

  private readonly statusBadge: HTMLElement;
  private readonly statusText: HTMLElement;
  private readonly statusFormula: HTMLElement;

  private readonly btnPause: HTMLButtonElement;
  private readonly btnSweep: HTMLButtonElement;
  private readonly chiSlider: HTMLInputElement;
  private readonly chiReadout: HTMLElement;
  private readonly chiRegime: HTMLElement;

  private readonly kpiShadow: HTMLElement;
  private readonly kpiShadowSub: HTMLElement;
  private readonly kpiContrast: HTMLElement;
  private readonly kpiContrastFill: HTMLElement;
  private readonly kpiBcrit: HTMLElement;
  private readonly kpiBcritSub: HTMLElement;
  private readonly kpiClock: HTMLElement;
  private readonly kpiClockSub: HTMLElement;

  private readonly tabBtns = new Map<WorkspaceTab, HTMLButtonElement>();
  private readonly tabPanes = new Map<WorkspaceTab, HTMLElement>();
  private readonly viewBtns = new Map<ViewMode, HTMLButtonElement>();
  private readonly camBtns = new Map<CameraPresetId, HTMLButtonElement>();
  private readonly geomBtns = new Map<GeometryMode, HTMLButtonElement>();
  private readonly layerBtns = new Map<string, HTMLButtonElement>();

  constructor(engine: ObservatoryEngine) {
    this.engine = engine;
    this.obsHud = new ObservatoryHud();
    this.mathView = new MathPenroseView();
    new PaperView((chi) => {
      this.setChiFromUi(chi);
      this.selectTab('observatory');
    });

    this.appRoot = document.getElementById('app') as HTMLElement;
    this.viewModeGroup = document.getElementById('view-mode-group') as HTMLElement;
    this.hdrRegimePill = document.getElementById('hdr-regime-pill') as HTMLElement;
    this.btnSnapshot = document.getElementById('btn-snapshot') as HTMLButtonElement;

    this.statusBadge = document.getElementById('status-badge') as HTMLElement;
    this.statusText = document.getElementById('status-text') as HTMLElement;
    this.statusFormula = document.getElementById('status-formula') as HTMLElement;

    this.btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
    this.btnSweep = document.getElementById('btn-sweep') as HTMLButtonElement;
    this.chiSlider = document.getElementById('slider-chi') as HTMLInputElement;
    this.chiReadout = document.getElementById('readout-chi') as HTMLElement;
    this.chiRegime = document.getElementById('chi-regime') as HTMLElement;

    this.kpiShadow = document.getElementById('kpi-shadow') as HTMLElement;
    this.kpiShadowSub = document.getElementById('kpi-shadow-sub') as HTMLElement;
    this.kpiContrast = document.getElementById('kpi-contrast') as HTMLElement;
    this.kpiContrastFill = document.getElementById('kpi-contrast-fill') as HTMLElement;
    this.kpiBcrit = document.getElementById('kpi-bcrit') as HTMLElement;
    this.kpiBcritSub = document.getElementById('kpi-bcrit-sub') as HTMLElement;
    this.kpiClock = document.getElementById('kpi-clock') as HTMLElement;
    this.kpiClockSub = document.getElementById('kpi-clock-sub') as HTMLElement;

    this.wireHeader();
    this.wireInlineManifoldControls();
    this.wireConsole();
    this.syncControlsFromParams(this.engine.getParams());
    this.syncOverlayButtons(this.engine.getOverlays());
    this.refreshMetrics(this.engine.getMetrics());
  }

  private wireHeader(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-tab-btn]').forEach((btn) => {
      const tab = btn.dataset.tabBtn as WorkspaceTab;
      this.tabBtns.set(tab, btn);
      btn.addEventListener('click', () => this.selectTab(tab));
    });

    document.querySelectorAll<HTMLElement>('[data-tab-pane]').forEach((pane) => {
      const tab = pane.dataset.tabPane as WorkspaceTab;
      this.tabPanes.set(tab, pane);
    });

    document.querySelectorAll<HTMLButtonElement>('[data-view-mode]').forEach((btn) => {
      const mode = btn.dataset.viewMode as ViewMode;
      this.viewBtns.set(mode, btn);
      btn.addEventListener('click', () => {
        this.engine.setViewMode(mode);
        this.appRoot.dataset.view = mode;
        for (const [k, b] of this.viewBtns) b.classList.toggle('active', k === mode);
      });
    });

    this.btnSnapshot.addEventListener('click', () => this.engine.captureSnapshot());

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '1') this.selectTab('observatory');
      if (e.key === '2') this.selectTab('math');
      if (e.key === '3') this.selectTab('paper');
      if (e.key === ' ') {
        e.preventDefault();
        this.btnPause.click();
      }
    });
  }

  private wireInlineManifoldControls(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-cam-preset]').forEach((btn) => {
      const id = btn.dataset.camPreset as CameraPresetId;
      this.camBtns.set(id, btn);
      btn.addEventListener('click', () => {
        this.engine.applyCameraPreset(id);
        for (const [k, b] of this.camBtns) b.classList.toggle('active', k === id);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-geom-mode]').forEach((btn) => {
      const mode = btn.dataset.geomMode as GeometryMode;
      this.geomBtns.set(mode, btn);
      btn.addEventListener('click', () => {
        this.engine.setGeometryMode(mode, 'canonical');
        for (const [k, b] of this.geomBtns) b.classList.toggle('active', k === mode);
        for (const [k, b] of this.camBtns) b.classList.toggle('active', k === 'canonical');
      });
    });
  }

  private wireConsole(): void {
    this.btnPause.addEventListener('click', () => {
      const next = !this.engine.isPaused();
      this.engine.setPaused(next);
      this.btnPause.classList.toggle('active', next);
      this.btnPause.textContent = next ? 'PLAY' : 'PAUSE';
    });

    this.btnSweep.addEventListener('click', () => {
      const next = !this.engine.isSweepingChi();
      this.engine.setSweepingChi(next);
      this.btnSweep.classList.toggle('active', next);
      this.btnSweep.textContent = next ? 'STOP' : 'SWEEP';
      if (next && this.engine.isPaused()) {
        this.engine.setPaused(false);
        this.btnPause.classList.remove('active');
        this.btnPause.textContent = 'PAUSE';
      }
    });

    this.chiSlider.addEventListener('input', () => {
      const eta = parseFloat(this.chiSlider.value);
      this.setChiFromUi(etaToChi(eta));
    });

    document.querySelectorAll<HTMLButtonElement>('[data-chi-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setChiFromUi(parseFloat(btn.dataset.chiJump ?? '0'));
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-layer]').forEach((btn) => {
      const key = btn.dataset.layer ?? '';
      this.layerBtns.set(key, btn);
      btn.addEventListener('click', () => {
        const cur = this.engine.getOverlays();
        if (key === 'disk') {
          this.engine.updateOverlays({ accretionDisk: !cur.accretionDisk });
        } else if (key === 'geodesics') {
          this.engine.updateOverlays({ geodesics: !cur.geodesics });
        } else if (key === 'grid') {
          this.engine.updateOverlays({ skyGrid: !cur.skyGrid });
        } else if (key === 'reticle') {
          this.engine.updateOverlays({ reticle: !cur.reticle });
        }
        this.syncOverlayButtons(this.engine.getOverlays());
      });
    });
  }

  public selectTab(tab: WorkspaceTab): void {
    this.activeTab = tab;
    this.appRoot.dataset.tab = tab;

    for (const [k, btn] of this.tabBtns) {
      const isAct = k === tab;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    }
    for (const [k, pane] of this.tabPanes) {
      pane.classList.toggle('active', k === tab);
    }

    const isObs = tab === 'observatory';
    this.viewModeGroup.classList.toggle('hidden', !isObs);
    this.btnSnapshot.classList.toggle('hidden', !isObs);
    this.hdrRegimePill.classList.toggle('hidden', isObs);

    this.engine.setActive(isObs);
    this.mathView.setActive(tab === 'math', this.engine.getMetrics());
  }

  private setChiFromUi(chi: number): void {
    if (this.engine.isSweepingChi()) {
      this.engine.setSweepingChi(false);
      this.btnSweep.classList.remove('active');
      this.btnSweep.textContent = 'SWEEP';
    }
    const clamped = Math.max(0, Math.min(MAX_ASYMPTOTIC_CHI, chi));
    this.chiSlider.value = chiToEta(clamped).toFixed(3);
    this.engine.updateParams({ chi: clamped });
    this.refreshMetrics(this.engine.getMetrics());
  }

  private syncControlsFromParams(params: ObservatoryParams): void {
    this.chiSlider.value = chiToEta(params.chi).toFixed(3);
  }

  private syncOverlayButtons(ov: OverlayFlags): void {
    const map: Record<string, boolean> = {
      disk: ov.accretionDisk,
      geodesics: ov.geodesics,
      grid: ov.skyGrid,
      reticle: ov.reticle,
    };
    for (const [k, btn] of this.layerBtns) {
      const on = Boolean(map[k]);
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    }
  }

  private refreshMetrics(m: ObservatoryMetrics): void {
    this.chiReadout.textContent = m.chi.toFixed(4);

    // Regime label, plain-English physical status sentence & exact formula
    const kOptPh = evaluateCurvatureInvariants(PHOTON_SPHERE_U, m.chi).opticalGaussianK;
    const bhPct = (m.bhSkyFraction * 100).toFixed(1);
    const cosmoPct = (m.cosmoSkyFraction * 100).toFixed(1);
    let regime = 'SCHWARZSCHILD';
    this.chiRegime.classList.remove('is-warn', 'is-crit');
    this.statusBadge.className = 'ep-tag';

    if (m.chi >= 0.99) {
      regime = 'ASYMPTOTIC → 1⁻';
      this.chiRegime.classList.add('is-crit');
      this.statusBadge.classList.add('ep-interp');
      this.statusBadge.textContent = 'NARIAI ASYMPTOTE';
      this.statusText.textContent =
        `Approaching χ → 1⁻: r_BH (${m.horizons.uBH.toFixed(2)}) and r_c (${m.horizons.uCosmo.toFixed(2)} r_s) converge toward 1.50 r_s, BH/Cosmo sky nears 50/50 (${bhPct}% / ${cosmoPct}%), and R_H → ∞.`;
      this.statusFormula.textContent = `f_max = ${m.fMax.toFixed(5)} · K_opt(1.5) = ${kOptPh.toExponential(1)}`;
    } else if (m.chi >= 0.005) {
      regime = 'SdS STATIC PATCH';
      if (m.chi >= 0.72) this.chiRegime.classList.add('is-warn');
      this.statusBadge.classList.add('ep-gr');
      this.statusBadge.textContent = 'KOTTLER / SdS';
      this.statusText.textContent =
        `Static patch bounded by BH horizon r_BH = ${m.horizons.uBH.toFixed(2)} r_s and cosmic horizon r_c = ${m.horizons.uCosmo.toFixed(2)} r_s; sky splits ${bhPct}% BH vs. ${cosmoPct}% Cosmo.`;
      this.statusFormula.textContent = `f(u) = 1 − 1/u − (4/27)χ²u² · K_opt(1.5) = ${kOptPh.toFixed(3)}`;
    } else {
      this.statusBadge.classList.add('ep-gr');
      this.statusBadge.textContent = 'SCHWARZSCHILD';
      this.statusText.textContent =
        m.uObs < PHOTON_SPHERE_U
          ? `Inside photon sphere (r_obs = ${m.uObs.toFixed(2)} r_s < 1.50 r_s): BH horizon wraps past 90° and covers ${bhPct}% of the 4π sky (larger than the cosmic sky).`
          : `Vacuum static black hole: photon sphere at 1.50 r_s creates a 2.60 r_s apparent mouth while interior optical geometry diverges without bound.`;
      this.statusFormula.textContent = 'f(u) = 1 − 1/u · K_opt(1.5) = −0.148';
    }

    this.chiRegime.textContent = regime;
    this.hdrRegimePill.textContent = `${regime} · χ=${m.chi.toFixed(4)}`;

    // 4 Crisp, Plainly Labeled Physical Readouts
    this.kpiShadow.textContent = `${bhPct}% / ${cosmoPct}%`;
    this.kpiShadowSub.textContent = `2α_BH ${m.shadowDiameterDeg.toFixed(1)}°`;

    this.kpiContrast.textContent = m.fMax < 0.001 ? m.fMax.toExponential(1) : m.fMax.toFixed(4);
    this.kpiContrastFill.style.width = `${Math.max(0, Math.min(1, m.fMax)) * 100}%`;
    this.kpiContrastFill.style.background =
      m.chi >= 0.99 ? '#e5534b' : m.chi >= 0.72 ? '#d4a24c' : '#f4f4f5';

    const lam = conformalDilatationFactor(m.chi);
    const bCritStr = m.bCritRs >= 100 ? m.bCritRs.toFixed(1) : m.bCritRs.toFixed(2);
    const lamStr = !Number.isFinite(lam) ? '∞' : lam >= 100 ? `${lam.toFixed(1)}×` : `${lam.toFixed(2)}×`;
    this.kpiBcrit.textContent = `${bCritStr} r_s`;
    this.kpiBcritSub.textContent = `λ = ${lamStr}`;

    const uCosmoStr = Number.isFinite(m.horizons.uCosmo) ? m.horizons.uCosmo.toFixed(2) : '∞';
    this.kpiClock.textContent = `${m.horizons.uBH.toFixed(2)} / ${uCosmoStr}`;
    this.kpiClockSub.textContent = `clock √f ${m.localClockRate.toFixed(3)}`;

    if (this.activeTab === 'math') {
      this.mathView.render(m);
    }
  }

  public onFrame(snapshot: ObservatoryFrameSnapshot): void {
    if (this.activeTab === 'observatory') {
      this.obsHud.update(snapshot);
    }
  }

  public onParamsExternalChange(params: ObservatoryParams): void {
    this.syncControlsFromParams(params);
    this.refreshMetrics(this.engine.getMetrics());
  }
}
