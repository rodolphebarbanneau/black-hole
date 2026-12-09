import katex from 'katex';
import {
  PHOTON_SPHERE_U,
  canonicalTortoise,
  evaluateCurvatureInvariants,
  metricLapse,
  opticalRadius,
  penroseCosmoExteriorPoint,
  penroseInteriorPoint,
  penroseStaticPatchPoint,
  superCriticalConformalTime,
  type ObservatoryMetrics,
} from '@/physics';
import { formatSci } from '@/config/observatory-config';

interface LegendSwatchItem {
  label: string;
  color: string;
  kind: 'solid' | 'dashed' | 'dotted' | 'dot';
}

const MONO_FONT = '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/**
 * Tab 02: Full-Screen 2x2 Swiss Mathematical & Penrose-Carter Conformal Workbench.
 *  - FIG 2.1: Exact Penrose-Carter Conformal Diagram (full i- to i+ worldlines, zero collisions)
 *  - FIG 2.2: Exact Metric Lapse f(u; chi) & Clock Rate sqrt(f) with multi-color swatch legend
 *  - FIG 2.3: Exact Optical Circumference R_opt(u; chi) / r_s (dynamic yMax & cosine-clustered trough)
 *  - FIG 2.4: Exact Weyl vs Ricci Curvature Decomposition + 4 Cached Live KaTeX Equations (zero hover lag)
 */
export class MathPenroseView {
  private readonly canvasPenrose: HTMLCanvasElement;
  private readonly canvasLapse: HTMLCanvasElement;
  private readonly canvasOptical: HTMLCanvasElement;
  private readonly canvasCurv: HTMLCanvasElement;

  private readonly metaPenrose: HTMLElement;
  private readonly metaLapse: HTMLElement;
  private readonly metaOptical: HTMLElement;
  private readonly metaCurv: HTMLElement;
  private readonly eqSheet: HTMLElement;

  private eqValEls: HTMLElement[] = [];
  private lastEqKey = '';

  private hoverU = -1;
  private uMinAxis = 0.55;
  private uMaxAxis = 12.0;
  private active = false;
  private latestMetrics?: ObservatoryMetrics;

  constructor() {
    this.canvasPenrose = document.getElementById('canvas-penrose') as HTMLCanvasElement;
    this.canvasLapse = document.getElementById('canvas-lapse') as HTMLCanvasElement;
    this.canvasOptical = document.getElementById('canvas-optical') as HTMLCanvasElement;
    this.canvasCurv = document.getElementById('canvas-curvature') as HTMLCanvasElement;

    this.metaPenrose = document.getElementById('meta-penrose') as HTMLElement;
    this.metaLapse = document.getElementById('meta-lapse') as HTMLElement;
    this.metaOptical = document.getElementById('meta-optical') as HTMLElement;
    this.metaCurv = document.getElementById('meta-curv') as HTMLElement;
    this.eqSheet = document.getElementById('live-equations-sheet') as HTMLElement;

    this.initLiveEquations();

    for (const c of [this.canvasLapse, this.canvasOptical, this.canvasCurv]) {
      this.attachRadialHover(c);
    }

    const gridEl = document.querySelector('#pane-math .math-grid');
    if (gridEl && typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => {
        if (this.active && this.latestMetrics) {
          this.render(this.latestMetrics);
        }
      }).observe(gridEl);
    }
  }

  /** Build the 4 KaTeX equation rows ONCE in constructor so pointermove never invokes KaTeX. */
  private initLiveEquations(): void {
    const tex = (s: string): string =>
      katex.renderToString(s, { displayMode: false, throwOnError: false, strict: 'ignore' });

    const specs = [
      { eq: tex('f(u;\\chi) = 1 - u^{-1} - \\tfrac{4}{27}\\chi^2 u^2'), prefix: 'f_max = ' },
      { eq: tex('\\tilde{b}_{\\text{crit}} = \\tfrac{3\\sqrt{3}}{2\\sqrt{1-\\chi^2}}'), prefix: 'b_crit = ' },
      { eq: tex('\\tilde{K}_{\\text{opt}}(1.5) = -\\tfrac{4}{27}(1 - \\chi^2)'), prefix: 'r_s² K_opt = ' },
      { eq: tex('r_s^4 K = \\tfrac{12}{u^6} + \\tfrac{128}{243}\\chi^4'), prefix: 'r_s⁴ K(u_obs) = ' },
    ];

    this.eqSheet.innerHTML = specs
      .map(
        (s, idx) => `
          <div class="eq-live-row">
            <div class="eq-live-tex">${s.eq}</div>
            <div class="eq-live-val">${s.prefix}<strong data-eq-val="${idx}">—</strong></div>
          </div>
        `,
      )
      .join('');

    this.eqValEls = Array.from(this.eqSheet.querySelectorAll<HTMLElement>('[data-eq-val]'));
  }

  private attachRadialHover(canvas: HTMLCanvasElement): void {
    const padL = 44;
    const padR = 16;
    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const t = (e.clientX - rect.left - padL) / Math.max(1, rect.width - padL - padR);
      this.hoverU = t >= 0 && t <= 1 ? this.uMinAxis + t * (this.uMaxAxis - this.uMinAxis) : -1;
      if (this.active && this.latestMetrics) this.renderPlotsOnly(this.latestMetrics);
    });
    canvas.addEventListener('pointerleave', () => {
      this.hoverU = -1;
      if (this.active && this.latestMetrics) this.renderPlotsOnly(this.latestMetrics);
    });
  }

  public setActive(active: boolean, metrics: ObservatoryMetrics): void {
    this.active = active;
    this.latestMetrics = metrics;
    if (active) {
      requestAnimationFrame(() => this.render(metrics));
    }
  }

  public render(metrics: ObservatoryMetrics): void {
    this.latestMetrics = metrics;
    if (!this.active) return;

    this.computeRadialAxis(metrics);
    this.drawCanvas(this.canvasPenrose, (ctx, w, h) => this.drawPenroseDiagram(ctx, w, h, metrics));
    this.drawCanvas(this.canvasLapse, (ctx, w, h) => this.drawLapsePlot(ctx, w, h, metrics));
    this.drawCanvas(this.canvasOptical, (ctx, w, h) => this.drawOpticalPlot(ctx, w, h, metrics));
    this.drawCanvas(this.canvasCurv, (ctx, w, h) => this.drawCurvaturePlot(ctx, w, h, metrics));
    this.updateLiveEquations(metrics);
  }

  /** Fast hover repaint: redraws only the 3 radial plots without touching Penrose or KaTeX DOM. */
  private renderPlotsOnly(metrics: ObservatoryMetrics): void {
    this.computeRadialAxis(metrics);
    this.drawCanvas(this.canvasLapse, (ctx, w, h) => this.drawLapsePlot(ctx, w, h, metrics));
    this.drawCanvas(this.canvasOptical, (ctx, w, h) => this.drawOpticalPlot(ctx, w, h, metrics));
    this.drawCanvas(this.canvasCurv, (ctx, w, h) => this.drawCurvaturePlot(ctx, w, h, metrics));
  }

  private computeRadialAxis(metrics: ObservatoryMetrics): void {
    this.uMinAxis = 0.55;
    this.uMaxAxis =
      metrics.chi < 0.05
        ? 12.0
        : metrics.chi < 1.0
          ? Math.max(3.6, Math.min(12.0, metrics.horizons.uCosmo * 1.24))
          : 4.5;
  }

  private drawCanvas(
    canvas: HTMLCanvasElement,
    painter: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tw = Math.round(rect.width * dpr);
    const th = Math.round(rect.height * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, rect.width, rect.height);
    painter(ctx, rect.width, rect.height);
    ctx.restore();
  }

  private toTypoMinus(text: string): string {
    return text.replace(/-/g, '−');
  }

  private formatSigned(val: number, fixedDigits = 3): string {
    if (!Number.isFinite(val)) return val < 0 ? '−∞' : '∞';
    if (val === 0) return '0';
    const raw = Math.abs(val) < 1e-3 ? formatSci(val, 1) : val.toFixed(fixedDigits);
    return this.toTypoMinus(raw);
  }

  private formatCompactRadius(u: number): string {
    if (!Number.isFinite(u)) return '∞';
    if (u >= 1000) return formatSci(u, 1);
    if (u >= 100) return u.toFixed(0);
    return u.toFixed(2);
  }

  private niceOpticalAxis(rawMax: number): { yMax: number; yStep: number } {
    const steps = [2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000];
    for (const step of steps) {
      if (Math.ceil(rawMax / step) <= 5) {
        return { yMax: Math.ceil(rawMax / step) * step, yStep: step };
      }
    }
    const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1, rawMax / 4))));
    const norm = rawMax / (4 * mag);
    const step = norm <= 1 ? mag : norm <= 2 ? 2 * mag : 5 * mag;
    return { yMax: Math.ceil(rawMax / step) * step, yStep: step };
  }

  /** Draw a high-legibility dark plate behind interior canvas labels so curves never slice through text. */
  private drawLabelPlate(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    color: string,
    align: CanvasTextAlign = 'center',
  ): void {
    ctx.save();
    ctx.font = `10px ${MONO_FONT}`;
    const m = ctx.measureText(text);
    const padX = 5;
    const boxW = m.width + padX * 2;
    const boxH = 14;
    let bx = x - boxW * 0.5;
    if (align === 'left') bx = x - padX;
    else if (align === 'right') bx = x - boxW + padX;

    ctx.fillStyle = 'rgba(9, 9, 11, 0.88)';
    ctx.fillRect(bx, y - 10, boxW, boxH);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  /** Multi-color swatch legend plate (colored line/dot segment + crisp neutral label per series). */
  private drawLegendPlate(
    ctx: CanvasRenderingContext2D,
    items: LegendSwatchItem[],
    x: number,
    y: number,
    align: 'left' | 'center' | 'right' = 'right',
  ): void {
    if (items.length === 0) return;
    ctx.save();
    ctx.font = `9.5px ${MONO_FONT}`;

    const padX = 6;
    const itemGap = 10;
    const labelGap = 4;
    const widths = items.map((item) => {
      const swatchW = item.kind === 'dot' ? 6 : 12;
      return swatchW + labelGap + ctx.measureText(item.label).width;
    });
    const contentW = widths.reduce((acc, cw) => acc + cw, 0) + itemGap * (items.length - 1);
    const boxW = contentW + padX * 2;
    const boxH = 16;

    let bx = x - boxW;
    if (align === 'center') bx = x - boxW * 0.5;
    else if (align === 'left') bx = x;

    const by = y - 11;
    ctx.fillStyle = 'rgba(9, 9, 11, 0.90)';
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = 'rgba(31, 31, 35, 0.95)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);

    let curX = bx + padX;
    const midY = by + boxH * 0.5;
    ctx.textAlign = 'left';

    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      if (item.kind === 'dot') {
        ctx.beginPath();
        ctx.arc(curX + 3, midY, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = item.color;
        ctx.fill();
        curX += 6 + labelGap;
      } else {
        ctx.save();
        if (item.kind === 'dashed') ctx.setLineDash([3.5, 2]);
        else if (item.kind === 'dotted') ctx.setLineDash([1.5, 2.2]);
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(curX, midY);
        ctx.lineTo(curX + 12, midY);
        ctx.stroke();
        ctx.restore();
        curX += 12 + labelGap;
      }

      ctx.fillStyle = '#b4b4be';
      ctx.fillText(item.label, curX, y);
      curX += ctx.measureText(item.label).width + itemGap;
    }

    ctx.restore();
  }

  private drawPenroseDiagram(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    m: ObservatoryMetrics,
  ): void {
    const chi = m.chi;
    const isSdS = chi >= 1e-4 && chi < 0.99999;

    const qPi = Math.PI * 0.25;
    const hPi = Math.PI * 0.5;
    const tqPi = Math.PI * 0.75;

    const xDomainMin = -qPi;
    const xDomainMax = tqPi;
    const xDomainSpan = xDomainMax - xDomainMin;
    const xDomainCenter = 0.5 * (xDomainMin + xDomainMax);

    const padX = 28;
    const padY = 34;
    const availW = Math.max(40, w - padX * 2);
    const availH = Math.max(40, h - padY * 2 - 12);
    // Strict isotropic scale so ALL radial null rays & horizons remain EXACTLY ±45°
    const unitScale = Math.min(availW / xDomainSpan, availH / (Math.PI * 0.5));
    const cx = w * 0.5;
    const cy = h * 0.48;

    const toPx = (X: number, T: number): [number, number] => [
      cx + (X - xDomainCenter) * unitScale,
      cy - T * unitScale,
    ];

    const drawLine = (
      x0: number,
      t0: number,
      x1: number,
      t1: number,
      color: string,
      width = 1.4,
      dash: number[] = [],
    ): void => {
      const [px0, py0] = toPx(x0, t0);
      const [px1, py1] = toPx(x1, t1);
      ctx.save();
      ctx.setLineDash(dash);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.lineTo(px1, py1);
      ctx.stroke();
      ctx.restore();
    };

    const drawJaggedSingularity = (x0: number, x1: number, T: number): void => {
      const [px0, py0] = toPx(x0, T);
      const [px1] = toPx(x1, T);
      const teeth = 28;
      ctx.save();
      ctx.strokeStyle = '#e5534b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= teeth; i++) {
        const x = px0 + (i / teeth) * (px1 - px0);
        const y = py0 + (i % 2 === 0 ? -3 : 3);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    if (chi > 1.002) {
      // === REGIME 4: SUPER-CRITICAL KANTOWSKI-SACHS (f < 0 everywhere, ZERO horizons) ===
      this.metaPenrose.textContent = `KANTOWSKI–SACHS · χ = ${chi.toFixed(3)}`;

      const [lx, ty] = toPx(-qPi, qPi);
      const [rx, by] = toPx(tqPi, -qPi);
      ctx.fillStyle = 'rgba(229, 83, 75, 0.06)';
      ctx.fillRect(lx, ty, rx - lx, by - ty);

      for (const u of [0.5, 1.0, 1.5, 2.5, 5.0]) {
        const { normalizedT } = superCriticalConformalTime(u, chi);
        drawLine(-qPi, normalizedT, tqPi, normalizedT, 'rgba(161,161,170,0.22)', 1);
      }
      for (let k = -1; k <= 3; k++) {
        const xv = k * (qPi * 0.5);
        drawLine(xv, -qPi, xv, qPi, 'rgba(161,161,170,0.14)', 1);
      }

      drawLine(0, -qPi, hPi, qPi, 'rgba(244,244,245,0.55)', 1.2, [4, 3]);
      drawLine(hPi, -qPi, 0, qPi, 'rgba(244,244,245,0.55)', 1.2, [4, 3]);

      drawJaggedSingularity(-qPi, tqPi, -qPi);
      drawLine(-qPi, qPi, tqPi, qPi, '#6e9ecf', 1.8);

      const [topMidX, topMidY] = toPx(qPi, qPi);
      const [botMidX, botMidY] = toPx(qPi, -qPi);
      this.drawLabelPlate(ctx, 'ℐ⁺ (SPACELIKE FUTURE INFINITY, u → ∞)', topMidX, topMidY - 8, '#6e9ecf');
      this.drawLabelPlate(ctx, 'r = 0 (GLOBAL SPACELIKE SINGULARITY)', botMidX, botMidY + 15, '#e5534b');
      this.drawLabelPlate(ctx, 'NO HORIZONS · ALL LIGHT CONES POINT +u', topMidX, cy + 3, '#ededed');
      this.drawLegendPlate(
        ctx,
        [
          { label: 'r = 0', color: '#e5534b', kind: 'solid' },
          { label: 'ℐ⁺', color: '#6e9ecf', kind: 'solid' },
          { label: '±45° null', color: '#f4f4f5', kind: 'dashed' },
        ],
        w * 0.5,
        h - 6,
        'center',
      );
      return;
    }

    if (chi >= 0.99999) {
      // === REGIME 3: EXACT NARIAI LIMIT chi = 1 (dS_2 x S^2, Ginsparg-Perry rescaling) ===
      this.metaPenrose.textContent = 'NARIAI (dS₂ × S²) · L_prop = (3π/2) r_s';

      const [lx, ty] = toPx(-qPi, qPi);
      const [rx, by] = toPx(tqPi, -qPi);
      ctx.fillStyle = 'rgba(212, 162, 76, 0.05)';
      ctx.fillRect(lx, ty, rx - lx, by - ty);

      drawLine(-qPi, qPi, qPi, -qPi, '#d4a24c', 1.6);
      drawLine(-qPi, -qPi, qPi, qPi, '#d4a24c', 1.6);
      drawLine(qPi, -qPi, tqPi, qPi, '#d4a24c', 1.6);
      drawLine(qPi, qPi, tqPi, -qPi, '#d4a24c', 1.6);

      drawLine(-qPi, qPi, tqPi, qPi, '#6e9ecf', 1.8);
      drawLine(-qPi, -qPi, tqPi, -qPi, '#6e9ecf', 1.8);

      const [tx, ty2] = toPx(qPi, qPi);
      const [bx, by2] = toPx(qPi, -qPi);
      this.drawLabelPlate(ctx, 'ℐ⁺ (SPACELIKE dS₂ INFINITY)', tx, ty2 - 8, '#6e9ecf');
      this.drawLabelPlate(ctx, 'ℐ⁻ (SPACELIKE dS₂ INFINITY)', bx, by2 + 15, '#6e9ecf');
      this.drawLabelPlate(ctx, 'r_BH = r_ph = r_c = 1.50 r_s · T_N = 4/3 T_H', tx, cy + 3, '#d4a24c');
      this.drawLegendPlate(
        ctx,
        [
          { label: 'dS₂ horizons', color: '#d4a24c', kind: 'solid' },
          { label: 'ℐ± infinity', color: '#6e9ecf', kind: 'solid' },
        ],
        w * 0.5,
        h - 6,
        'center',
      );
      return;
    }

    // === REGIME 1 (Schwarzschild) & REGIME 2 (SdS 3-Block Extension across all 0 < chi < 1) ===
    this.metaPenrose.textContent = isSdS
      ? `r_BH = ${m.horizons.uBH.toFixed(2)} · r_c = ${this.formatCompactRadius(m.horizons.uCosmo)} r_s`
      : 'r_BH = 1.00 · r_c = ∞';

    const [p0x, p0y] = toPx(0, 0);
    const [p1x, p1y] = toPx(qPi, qPi);
    const [p2x, p2y] = toPx(hPi, 0);
    const [p3x, p3y] = toPx(qPi, -qPi);
    const [bLx, bLy] = toPx(-qPi, qPi);

    ctx.fillStyle = 'rgba(110, 158, 207, 0.05)';
    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    ctx.lineTo(p1x, p1y);
    ctx.lineTo(p2x, p2y);
    ctx.lineTo(p3x, p3y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(229, 83, 75, 0.06)';
    ctx.beginPath();
    ctx.moveTo(bLx, bLy);
    ctx.lineTo(p0x, p0y);
    ctx.lineTo(p1x, p1y);
    ctx.closePath();
    ctx.fill();

    if (isSdS) {
      const [cRx, cRy] = toPx(tqPi, qPi);
      ctx.fillStyle = 'rgba(110, 158, 207, 0.08)';
      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.lineTo(p2x, p2y);
      ctx.lineTo(cRx, cRy);
      ctx.closePath();
      ctx.fill();
    }

    // Per-curve tMaxCurve with 64 sinh-distributed samples so EVERY static worldline reaches i- to i+
    const kBH =
      chi === 0
        ? 0.5
        : 0.5 * (1 / (m.horizons.uBH * m.horizons.uBH) - (8 / 27) * chi * chi * m.horizons.uBH);
    const safeKBH = Math.max(kBH, 1e-5);
    const rStarPh = canonicalTortoise(PHOTON_SPHERE_U, chi);
    const sinhAlpha = 2.6;
    const sinhDenom = Math.sinh(sinhAlpha);

    const drawStaticWorldline = (
      uVal: number,
      stroke: string,
      lineWidth: number,
      dash: number[] = [],
    ): void => {
      const rStarCentered = canonicalTortoise(uVal, chi) - rStarPh;
      const tMaxCurve = (6.8 + Math.abs(kBH * rStarCentered)) / safeKBH;
      const samples = 64;

      ctx.save();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      if (dash.length > 0) ctx.setLineDash(dash);
      ctx.beginPath();
      for (let k = 0; k <= samples; k++) {
        const s = (k / samples) * 2 - 1;
        const tVal = tMaxCurve * (Math.sinh(sinhAlpha * s) / sinhDenom);
        const pt = penroseStaticPatchPoint(uVal, tVal, chi);
        const [px, py] = toPx(pt.x, pt.t);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    };

    const uSpan = isSdS ? m.horizons.uCosmo - m.horizons.uBH : 10;
    const sampleUs = isSdS
      ? [
          m.horizons.uBH + 0.14 * uSpan,
          PHOTON_SPHERE_U,
          m.horizons.uBH + 0.58 * uSpan,
          m.horizons.uBH + 0.86 * uSpan,
        ]
      : [1.18, PHOTON_SPHERE_U, 2.5, 5.0];

    for (const uVal of sampleUs) {
      const isPh = Math.abs(uVal - PHOTON_SPHERE_U) < 1e-4;
      drawStaticWorldline(
        uVal,
        isPh ? 'rgba(212, 162, 76, 0.78)' : 'rgba(161, 161, 170, 0.20)',
        isPh ? 1.25 : 1,
        isPh ? [4, 3] : [],
      );
    }

    // Live observer worldline u = uObs (full i- to i+) + local ±45° future light cone
    if (m.uObs > m.horizons.uBH + 1e-4 && m.uObs < (isSdS ? m.horizons.uCosmo - 1e-4 : 1e5)) {
      drawStaticWorldline(m.uObs, '#f4f4f5', 1.5);

      const obs0 = penroseStaticPatchPoint(m.uObs, 0, chi);
      const marginToHorizons = Math.min(obs0.x, hPi - obs0.x);
      const coneSize = Math.min(0.095, Math.max(0.0, marginToHorizons * 0.42));
      if (coneSize > 0.012) {
        drawLine(obs0.x, obs0.t, obs0.x - coneSize, obs0.t + coneSize, '#d4a24c', 1.25);
        drawLine(obs0.x, obs0.t, obs0.x + coneSize, obs0.t + coneSize, '#d4a24c', 1.25);
      }
      const [ox, oy] = toPx(obs0.x, obs0.t);
      ctx.beginPath();
      ctx.arc(ox, oy, 3.0, 0, Math.PI * 2);
      ctx.fillStyle = '#f4f4f5';
      ctx.fill();
    }

    // Region II constant-u curves
    const rStarZero = chi === 0 ? 0 : canonicalTortoise(0, chi);
    for (const frac of [0.38, 0.72]) {
      const uInt = m.horizons.uBH * frac;
      const deltaRStar =
        chi === 0
          ? uInt + Math.log(Math.max(1 - uInt, 1e-12))
          : canonicalTortoise(uInt, chi) - rStarZero;
      const tMaxInt = (6.8 + Math.abs(kBH * deltaRStar)) / safeKBH;
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(229, 83, 75, 0.24)';
      ctx.lineWidth = 1;
      for (let k = 0; k <= 48; k++) {
        const s = (k / 48) * 2 - 1;
        const tVal = tMaxInt * (Math.sinh(sinhAlpha * s) / sinhDenom);
        const pt = penroseInteriorPoint(uInt, tVal, chi);
        const [px, py] = toPx(pt.x, pt.t);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Region III constant-u curves
    if (isSdS) {
      const kCosmo = Math.abs(
        0.5 * (1 / (m.horizons.uCosmo * m.horizons.uCosmo) - (8 / 27) * chi * chi * m.horizons.uCosmo),
      );
      const safeKCosmo = Math.max(kCosmo, 1e-5);
      for (const mult of [1.28, 2.1]) {
        const uExt = m.horizons.uCosmo * mult;
        const rStarExt = canonicalTortoise(uExt, chi);
        const tMaxCosmo = (6.8 + Math.abs(kCosmo * rStarExt)) / safeKCosmo;
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(110, 158, 207, 0.26)';
        ctx.lineWidth = 1;
        for (let k = 0; k <= 48; k++) {
          const s = (k / 48) * 2 - 1;
          const tVal = tMaxCosmo * (Math.sinh(sinhAlpha * s) / sinhDenom);
          const pt = penroseCosmoExteriorPoint(uExt, tVal, chi);
          const [px, py] = toPx(pt.x, pt.t);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }

    // Exact ±45° horizons & conformal boundaries
    drawJaggedSingularity(-qPi, qPi, qPi);
    drawLine(-qPi, qPi, 0, 0, '#e5534b', 1.35);
    drawLine(0, 0, qPi, qPi, '#e5534b', 1.7);
    drawLine(0, 0, qPi, -qPi, 'rgba(229,83,75,0.6)', 1.25);

    if (isSdS) {
      drawLine(qPi, qPi, hPi, 0, '#6e9ecf', 1.7);
      drawLine(qPi, -qPi, hPi, 0, 'rgba(110,158,207,0.6)', 1.25);
      drawLine(hPi, 0, tqPi, qPi, '#6e9ecf', 1.35);
      drawLine(qPi, qPi, tqPi, qPi, '#6e9ecf', 1.85);
    } else {
      drawLine(qPi, qPi, hPi, 0, '#a1a1aa', 1.5);
      drawLine(qPi, -qPi, hPi, 0, '#a1a1aa', 1.5);
    }

    // Plated diagram annotations strictly clear of curves and observer dot
    const [bhTopX, bhTopY] = toPx(0, qPi);
    this.drawLabelPlate(ctx, 'r = 0 (II · BH)', bhTopX, bhTopY - 8, '#e5534b');

    const [bhEdgeX, bhEdgeY] = toPx(qPi * 0.48, qPi * 0.52);
    this.drawLabelPlate(ctx, 'H_BH⁺', bhEdgeX - 18, bhEdgeY, '#e5534b', 'right');

    const [statX, statY] = toPx(qPi, -qPi * 0.56);
    this.drawLabelPlate(ctx, 'I · STATIC', statX, statY, '#a1a1aa');

    if (isSdS) {
      const [cTopX, cTopY] = toPx(hPi, qPi);
      this.drawLabelPlate(ctx, 'ℐ⁺ (III · COSMO)', cTopX, cTopY - 8, '#6e9ecf');
      const [cEdgeX, cEdgeY] = toPx(qPi * 1.52, qPi * 0.52);
      this.drawLabelPlate(ctx, 'H_c⁺', cEdgeX + 18, cEdgeY, '#6e9ecf', 'left');
    } else {
      const [scPlusX, scPlusY] = toPx(qPi * 1.54, qPi * 0.54);
      const [scMinusX, scMinusY] = toPx(qPi * 1.54, -qPi * 0.54);
      this.drawLabelPlate(ctx, 'ℐ⁺', scPlusX + 10, scPlusY, '#a1a1aa', 'left');
      this.drawLabelPlate(ctx, 'i⁰', p2x + 12, p2y + 3, '#a1a1aa', 'left');
      this.drawLabelPlate(ctx, 'ℐ⁻', scMinusX + 10, scMinusY + 6, '#a1a1aa', 'left');

      // Place Λ = 0 (r_c = ∞) cleanly to the right of Region I & i⁰, safely clear of ℐ⁺
      const noteX = p2x + Math.max(38, 0.28 * unitScale);
      if (noteX + 96 <= w - 8) {
        this.drawLabelPlate(ctx, 'Λ = 0 (r_c = ∞)', noteX, p2y - 5, '#82828e', 'left');
        this.drawLabelPlate(ctx, 'No Region III', noteX, p2y + 11, '#686875', 'left');
      } else {
        this.drawLabelPlate(ctx, 'Λ = 0 (r_c = ∞)', w - 10, p2y - 18, '#82828e', 'right');
      }
    }

    // Multi-color bottom swatch legend
    const penroseLegend: LegendSwatchItem[] = isSdS
      ? [
          { label: 'u_obs', color: '#f4f4f5', kind: 'dot' },
          { label: 'u = 1.50', color: '#d4a24c', kind: 'dashed' },
          { label: 'H_BH', color: '#e5534b', kind: 'solid' },
          { label: 'H_c', color: '#6e9ecf', kind: 'solid' },
        ]
      : [
          { label: 'u_obs', color: '#f4f4f5', kind: 'dot' },
          { label: 'u = 1.50', color: '#d4a24c', kind: 'dashed' },
          { label: 'H_BH', color: '#e5534b', kind: 'solid' },
          { label: 'ℐ± (±45°)', color: '#a1a1aa', kind: 'solid' },
        ];
    this.drawLegendPlate(ctx, penroseLegend, w * 0.5, h - 6, 'center');
  }

  private drawLapsePlot(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    m: ObservatoryMetrics,
  ): void {
    this.metaLapse.textContent = `f_max = ${this.formatSigned(m.fMax, 3)} · u_obs = ${m.uObs.toFixed(2)}`;
    const padL = 44;
    const padR = 16;
    const padT = 18;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const yMin = -0.36;
    const yMax = 1.08;

    const mapX = (u: number): number => padL + ((u - this.uMinAxis) / (this.uMaxAxis - this.uMinAxis)) * plotW;
    const mapY = (y: number): number => padT + plotH - ((y - yMin) / (yMax - yMin)) * plotH;
    const zeroY = mapY(0);

    // Subtle trapped region wash
    ctx.fillStyle = 'rgba(229, 83, 75, 0.07)';
    ctx.fillRect(padL, zeroY, plotW, padT + plotH - zeroY);

    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 1;
    for (const tick of [-0.25, 0.25, 0.5, 0.75, 1.0]) {
      const gy = mapY(tick);
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(w - padR, gy);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(229, 83, 75, 0.50)';
    ctx.beginPath();
    ctx.moveTo(padL, zeroY);
    ctx.lineTo(w - padR, zeroY);
    ctx.stroke();

    // Clipped plot region
    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    this.drawVLine(ctx, mapX(PHOTON_SPHERE_U), padT, padT + plotH, 'rgba(212,162,76,0.45)', [3, 3]);
    if (m.horizons.hasHorizons) {
      this.drawVLine(ctx, mapX(m.horizons.uBH), padT, padT + plotH, 'rgba(229,83,75,0.55)', [2, 2]);
      if (m.horizons.uCosmo < this.uMaxAxis) {
        this.drawVLine(ctx, mapX(m.horizons.uCosmo), padT, padT + plotH, 'rgba(110,158,207,0.55)', [2, 2]);
      }
    }

    // Dashed steel-blue: sqrt(f)
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#6e9ecf';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= 180; i++) {
      const u = this.uMinAxis + (i / 180) * (this.uMaxAxis - this.uMinAxis);
      const f = metricLapse(u, m.chi);
      if (f >= 0) {
        const px = mapX(u);
        const py = mapY(Math.sqrt(f));
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else ctx.lineTo(px, py);
      } else {
        started = false;
      }
    }
    ctx.stroke();
    ctx.restore();

    // Solid white-ivory: exact f(u; chi)
    ctx.beginPath();
    ctx.strokeStyle = '#f4f4f5';
    ctx.lineWidth = 1.75;
    for (let i = 0; i <= 180; i++) {
      const u = this.uMinAxis + (i / 180) * (this.uMaxAxis - this.uMinAxis);
      const px = mapX(u);
      const py = mapY(metricLapse(u, m.chi));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    if (m.uObs >= this.uMinAxis && m.uObs <= this.uMaxAxis && m.chi < 1) {
      ctx.beginPath();
      ctx.arc(mapX(m.uObs), mapY(m.fObs), 3.3, 0, Math.PI * 2);
      ctx.fillStyle = '#f4f4f5';
      ctx.fill();
    }

    if (this.hoverU >= this.uMinAxis && this.hoverU <= this.uMaxAxis) {
      this.drawVLine(ctx, mapX(this.hoverU), padT, padT + plotH, 'rgba(244,244,245,0.42)', []);
    }
    ctx.restore();

    // Crisp axes & ticks
    ctx.font = `9.5px ${MONO_FONT}`;
    ctx.fillStyle = '#82828e';
    ctx.textAlign = 'right';
    ctx.fillText('1.0', padL - 6, mapY(1.0) + 3);
    ctx.fillText('0.5', padL - 6, mapY(0.5) + 3);
    ctx.fillText('0.0', padL - 6, zeroY + 3);
    ctx.fillText('−0.25', padL - 6, mapY(-0.25) + 3);
    ctx.textAlign = 'left';

    this.drawXAxisTicks(ctx, padL, w - padR, h - 7);

    // Top-right multi-color swatch legend + bottom-right trapped label
    this.drawLegendPlate(
      ctx,
      [
        { label: 'f(u)', color: '#f4f4f5', kind: 'solid' },
        { label: '√f(u)', color: '#6e9ecf', kind: 'dashed' },
        { label: '1.5 r_s', color: '#d4a24c', kind: 'dashed' },
      ],
      w - padR - 2,
      padT + 11,
      'right',
    );
    this.drawLabelPlate(ctx, 'f < 0 TRAPPED', w - padR - 4, padT + plotH - 5, '#e5534b', 'right');

    // Live hover readout
    if (this.hoverU >= this.uMinAxis && this.hoverU <= this.uMaxAxis) {
      const fh = metricLapse(this.hoverU, m.chi);
      const sf = fh >= 0 ? Math.sqrt(fh).toFixed(3) : '—';
      this.drawLabelPlate(
        ctx,
        `u=${this.hoverU.toFixed(2)} · f=${this.formatSigned(fh, 3)} · √f=${sf}`,
        padL + 6,
        padT + 11,
        '#ededed',
        'left',
      );
    }
  }

  private drawOpticalPlot(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    m: ObservatoryMetrics,
  ): void {
    this.metaOptical.textContent = Number.isFinite(m.bCritRs)
      ? `b_crit = ${m.bCritRs >= 100 ? m.bCritRs.toFixed(1) : m.bCritRs.toFixed(3)} r_s AT u = 1.50`
      : 'R_opt → ∞ EVERYWHERE (χ ≥ 1)';

    const padL = 44;
    const padR = 16;
    const padT = 18;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const bRef = Number.isFinite(m.bCritRs) ? m.bCritRs : 12;
    const { yMax, yStep } = this.niceOpticalAxis(Math.max(10, bRef * 2.6));

    const mapX = (u: number): number => padL + ((u - this.uMinAxis) / (this.uMaxAxis - this.uMinAxis)) * plotW;
    const mapY = (y: number): number => padT + plotH - (y / yMax) * plotH;

    // Horizontal gridlines & numeric y-ticks
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 1;
    for (let yv = yStep; yv <= yMax; yv += yStep) {
      const gy = mapY(yv);
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(w - padR, gy);
      ctx.stroke();
    }

    // Clipped plot region
    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    // Euclidean R = r dotted reference
    ctx.save();
    ctx.setLineDash([2, 3]);
    ctx.strokeStyle = '#3f3f46';
    ctx.beginPath();
    ctx.moveTo(mapX(this.uMinAxis), mapY(this.uMinAxis));
    ctx.lineTo(mapX(this.uMaxAxis), mapY(this.uMaxAxis));
    ctx.stroke();
    ctx.restore();

    if (m.horizons.hasHorizons) {
      this.drawVLine(ctx, mapX(m.horizons.uBH), padT, padT + plotH, 'rgba(229,83,75,0.55)', [2, 2]);
      if (m.horizons.uCosmo < this.uMaxAxis) {
        this.drawVLine(ctx, mapX(m.horizons.uCosmo), padT, padT + plotH, 'rgba(110,158,207,0.55)', [2, 2]);
      }
    }

    if (m.chi < 1) {
      if (m.bCritRs < yMax) {
        const yB = mapY(m.bCritRs);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(212, 162, 76, 0.48)';
        ctx.beginPath();
        ctx.moveTo(padL, yB);
        ctx.lineTo(w - padR, yB);
        ctx.stroke();
        ctx.restore();
      }

      // Cosine-clustered sampling inside (uBH, min(uCosmo, uMaxAxis)) so even narrow 0.9999 trough is silky-smooth
      const uStart = Math.max(this.uMinAxis, m.horizons.uBH);
      const uEnd = Math.min(this.uMaxAxis, m.horizons.uCosmo);
      if (uEnd > uStart + 1e-9) {
        const uMid = 0.5 * (uStart + uEnd);
        const uHalf = 0.5 * (uEnd - uStart);
        const samples = 220;

        ctx.beginPath();
        ctx.strokeStyle = '#d4a24c';
        ctx.lineWidth = 1.75;
        let started = false;
        for (let i = 0; i <= samples; i++) {
          const theta = (0.0005 + (i / samples) * 0.999) * Math.PI;
          const u = uMid - uHalf * Math.cos(theta);
          const rOpt = opticalRadius(u, m.chi);
          if (Number.isFinite(rOpt) && rOpt <= yMax * 4.0) {
            const px = mapX(u);
            const py = mapY(rOpt);
            if (!started) {
              ctx.moveTo(px, py);
              started = true;
            } else {
              ctx.lineTo(px, py);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }

      if (m.bCritRs < yMax) {
        ctx.beginPath();
        ctx.arc(mapX(PHOTON_SPHERE_U), mapY(m.bCritRs), 3.3, 0, Math.PI * 2);
        ctx.fillStyle = '#d4a24c';
        ctx.fill();
      }
    }

    if (this.hoverU >= this.uMinAxis && this.hoverU <= this.uMaxAxis) {
      this.drawVLine(ctx, mapX(this.hoverU), padT, padT + plotH, 'rgba(244,244,245,0.42)', []);
    }
    ctx.restore();

    if (m.chi >= 1) {
      this.drawLabelPlate(
        ctx,
        'R_opt(u) → ∞ FOR ALL u (NO STATIC PATCH)',
        padL + plotW * 0.5,
        padT + plotH * 0.5,
        '#e5534b',
      );
    }

    ctx.font = `9.5px ${MONO_FONT}`;
    ctx.fillStyle = '#82828e';
    ctx.textAlign = 'right';
    ctx.fillText('0', padL - 6, padT + plotH + 3);
    for (let yv = yStep; yv <= yMax; yv += yStep) {
      ctx.fillText(String(yv), padL - 6, mapY(yv) + 3);
    }
    ctx.textAlign = 'left';

    this.drawXAxisTicks(ctx, padL, w - padR, h - 7);
    this.drawLegendPlate(
      ctx,
      [
        { label: 'R_opt', color: '#d4a24c', kind: 'solid' },
        { label: 'b_crit', color: 'rgba(212, 162, 76, 0.78)', kind: 'dashed' },
        { label: 'R = r', color: '#71717a', kind: 'dotted' },
      ],
      w - padR - 2,
      padT + 11,
      'right',
    );

    if (this.hoverU >= this.uMinAxis && this.hoverU <= this.uMaxAxis) {
      const ro = m.chi < 1 ? opticalRadius(this.hoverU, m.chi) : Infinity;
      const roStr = Number.isFinite(ro) ? `${ro >= 100 ? ro.toFixed(1) : ro.toFixed(2)} r_s` : '∞';
      this.drawLabelPlate(ctx, `u=${this.hoverU.toFixed(2)} · R_opt=${roStr}`, padL + 6, padT + 11, '#ededed', 'left');
    }
  }

  private drawCurvaturePlot(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    m: ObservatoryMetrics,
  ): void {
    const inv = evaluateCurvatureInvariants(m.uObs, m.chi);
    const kOptPh = evaluateCurvatureInvariants(PHOTON_SPHERE_U, m.chi).opticalGaussianK;
    this.metaCurv.textContent = Number.isFinite(inv.weylRicciCrossoverU)
      ? `u_WR = ${inv.weylRicciCrossoverU.toFixed(2)} r_s · K_opt(1.5) = ${this.formatSigned(kOptPh, 3)}`
      : 'WEYL 12/u⁶ · K_opt(1.5) = −0.148';

    const padL = 44;
    const padR = 16;
    const padT = 14;
    const padB = 22;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const logMin = -4.0;
    const logMax = 3.0;

    const mapX = (u: number): number => padL + ((u - this.uMinAxis) / (this.uMaxAxis - this.uMinAxis)) * plotW;
    const mapY = (val: number): number => {
      const lv = Math.log10(Math.max(val, 1e-6));
      return padT + plotH - ((lv - logMin) / (logMax - logMin)) * plotH;
    };

    // Identical exponents [-3, -1, 1] for both horizontal gridlines AND y-axis tick labels
    const yTicks: Array<{ exp: number; label: string }> = [
      { exp: -3, label: '10⁻³' },
      { exp: -1, label: '10⁻¹' },
      { exp: 1, label: '10¹' },
    ];

    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 1;
    for (const tick of yTicks) {
      const gy = mapY(Math.pow(10, tick.exp));
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(w - padR, gy);
      ctx.stroke();
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    // Solid crimson: Pure Black-Hole Weyl Tidal Invariant 12 / u^6
    ctx.beginPath();
    ctx.strokeStyle = '#e5534b';
    ctx.lineWidth = 1.65;
    for (let i = 0; i <= 150; i++) {
      const u = this.uMinAxis + (i / 150) * (this.uMaxAxis - this.uMinAxis);
      const px = mapX(u);
      const py = mapY(12 / Math.pow(u, 6));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Solid steel-blue: Pure Cosmological Ricci Invariant (128/243) * chi^4
    if (m.chi > 0.01) {
      const ricciVal = (128 / 243) * Math.pow(m.chi, 4);
      const yR = mapY(ricciVal);
      ctx.beginPath();
      ctx.strokeStyle = '#6e9ecf';
      ctx.lineWidth = 1.65;
      ctx.moveTo(padL, yR);
      ctx.lineTo(w - padR, yR);
      ctx.stroke();

      if (inv.weylRicciCrossoverU >= this.uMinAxis && inv.weylRicciCrossoverU <= this.uMaxAxis) {
        const cx = mapX(inv.weylRicciCrossoverU);
        this.drawVLine(ctx, cx, padT, padT + plotH, 'rgba(212,162,76,0.55)', [3, 3]);
        ctx.beginPath();
        ctx.arc(cx, yR, 3.3, 0, Math.PI * 2);
        ctx.fillStyle = '#d4a24c';
        ctx.fill();
      }
    }

    if (this.hoverU >= this.uMinAxis && this.hoverU <= this.uMaxAxis) {
      this.drawVLine(ctx, mapX(this.hoverU), padT, padT + plotH, 'rgba(244,244,245,0.42)', []);
    }
    ctx.restore();

    ctx.font = `9.5px ${MONO_FONT}`;
    ctx.fillStyle = '#82828e';
    ctx.textAlign = 'right';
    for (const tick of yTicks) {
      ctx.fillText(tick.label, padL - 6, mapY(Math.pow(10, tick.exp)) + 3);
    }
    ctx.textAlign = 'left';

    this.drawXAxisTicks(ctx, padL, w - padR, h - 5);

    this.drawLegendPlate(
      ctx,
      [
        { label: 'Weyl 12/u⁶', color: '#e5534b', kind: 'solid' },
        { label: 'Ricci (128/243)χ⁴', color: '#6e9ecf', kind: 'solid' },
      ],
      w - padR - 2,
      padT + 10,
      'right',
    );

    if (this.hoverU >= this.uMinAxis && this.hoverU <= this.uMaxAxis) {
      const hInv = evaluateCurvatureInvariants(this.hoverU, m.chi);
      this.drawLabelPlate(
        ctx,
        `u=${this.hoverU.toFixed(2)} · C²=${this.toTypoMinus(formatSci(hInv.weyl, 1))} · K_Ric=${this.toTypoMinus(formatSci(hInv.ricci, 1))}`,
        padL + 6,
        padT + plotH - 5,
        '#ededed',
        'left',
      );
    }
  }

  private drawXAxisTicks(ctx: CanvasRenderingContext2D, x0: number, x1: number, yText: number): void {
    ctx.save();
    ctx.font = `9.5px ${MONO_FONT}`;
    ctx.fillStyle = '#82828e';
    const span = this.uMaxAxis - this.uMinAxis;
    const step = span <= 4.5 ? 1 : span <= 9 ? 2 : 3;
    const first = Math.ceil(this.uMinAxis);

    ctx.textAlign = 'center';
    for (let u = first; u <= this.uMaxAxis - 0.3; u += step) {
      const px = x0 + ((u - this.uMinAxis) / span) * (x1 - x0);
      if (px < x0 + 6 || px > x1 - 54) continue;
      ctx.fillText(String(u), px, yText);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#686875';
    ctx.fillText('r / r_s', x1, yText);
    ctx.restore();
  }

  private updateLiveEquations(m: ObservatoryMetrics): void {
    const key = `${m.chi.toFixed(6)}:${m.uObs.toFixed(4)}`;
    if (key === this.lastEqKey || this.eqValEls.length < 4) return;
    this.lastEqKey = key;

    const inv = evaluateCurvatureInvariants(m.uObs, m.chi);
    const invPh = evaluateCurvatureInvariants(PHOTON_SPHERE_U, m.chi);

    this.eqValEls[0]!.textContent = this.formatSigned(m.fMax, 4);
    this.eqValEls[1]!.textContent = Number.isFinite(m.bCritRs)
      ? `${m.bCritRs >= 100 ? m.bCritRs.toFixed(1) : m.bCritRs.toFixed(3)} r_s`
      : '∞';
    this.eqValEls[2]!.textContent = this.formatSigned(invPh.opticalGaussianK, 4);
    this.eqValEls[3]!.textContent = this.toTypoMinus(formatSci(inv.kretschmann, 2));
  }

  /**
   * Export a crisp 2x2 high-DPI Swiss-grid composite PNG of all 4 mathematical diagnostic panels
   * with clean dark headers and live equations summary.
   */
  public exportCompositePng(chi: number): void {
    const m = this.latestMetrics;
    if (!m) return;

    const prevHoverU = this.hoverU;
    this.hoverU = -1;
    this.computeRadialAxis(m);

    const dpr = 2;
    const totalW = 1440;
    const bannerH = 38;
    const cellW = 720;
    const cellH = 432;
    const hdrH = 32;
    const totalH = bannerH + cellH * 2 + 1;

    const out = document.createElement('canvas');
    out.width = totalW * dpr;
    out.height = totalH * dpr;
    const ctx = out.getContext('2d');
    if (!ctx) {
      this.hoverU = prevHoverU;
      return;
    }

    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, totalW, totalH);

    // Top banner bar
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, totalW, bannerH);
    ctx.fillStyle = '#1f1f23';
    ctx.fillRect(0, bannerH - 1, totalW, 1);

    ctx.font = `600 11px ${MONO_FONT}`;
    ctx.fillStyle = '#ededed';
    ctx.textAlign = 'left';
    ctx.fillText('FOLDED INFINITY  ·  SCHWARZSCHILD–DE SITTER MATHEMATICAL DIAGNOSTICS', 16, 23);
    ctx.font = `500 10.5px ${MONO_FONT}`;
    ctx.fillStyle = '#a1a1aa';
    ctx.textAlign = 'right';
    ctx.fillText(`χ = ${chi.toFixed(4)}  ·  r_obs = ${m.uObs.toFixed(2)} r_s`, totalW - 16, 23);

    const drawCellHeader = (x: number, y: number, idx: string, title: string, meta: string): void => {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(x, y, cellW, hdrH);
      ctx.fillStyle = '#1f1f23';
      ctx.fillRect(x, y + hdrH - 1, cellW, 1);

      ctx.font = `500 10px ${MONO_FONT}`;
      ctx.fillStyle = '#82828e';
      ctx.textAlign = 'left';
      ctx.fillText(idx, x + 12, y + 20);
      ctx.fillStyle = '#ededed';
      ctx.fillText(title, x + 64, y + 20);

      ctx.fillStyle = '#82828e';
      ctx.textAlign = 'right';
      ctx.fillText(meta, x + cellW - 12, y + 20);
      ctx.textAlign = 'left';
    };

    const paintSub = (
      x: number,
      y: number,
      w: number,
      h: number,
      painter: (c: CanvasRenderingContext2D, pw: number, ph: number) => void,
    ): void => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.translate(x, y);
      painter(ctx, w, h);
      ctx.restore();
    };

    const yRow0 = bannerH;
    const yRow1 = bannerH + cellH + 1;
    const xCol0 = 0;
    const xCol1 = cellW + 1;
    const bodyH = cellH - hdrH;

    // 1px Swiss grid dividers
    ctx.fillStyle = '#1f1f23';
    ctx.fillRect(cellW, bannerH, 1, totalH - bannerH);
    ctx.fillRect(0, bannerH + cellH, totalW, 1);

    // Cell 1: Penrose-Carter Diagram
    paintSub(xCol0, yRow0 + hdrH, cellW, bodyH, (c, pw, ph) => this.drawPenroseDiagram(c, pw, ph, m));
    drawCellHeader(xCol0, yRow0, 'FIG 2.1', 'PENROSE–CARTER DIAGRAM', this.metaPenrose.textContent ?? '');

    // Cell 2: Metric Lapse
    paintSub(xCol1, yRow0 + hdrH, cellW - 1, bodyH, (c, pw, ph) => this.drawLapsePlot(c, pw, ph, m));
    drawCellHeader(xCol1, yRow0, 'FIG 2.2', 'METRIC LAPSE f(u; χ)', this.metaLapse.textContent ?? '');

    // Cell 3: Optical Radius
    paintSub(xCol0, yRow1 + hdrH, cellW, bodyH, (c, pw, ph) => this.drawOpticalPlot(c, pw, ph, m));
    drawCellHeader(xCol0, yRow1, 'FIG 2.3', 'OPTICAL RADIUS R_opt(u; χ)', this.metaOptical.textContent ?? '');

    // Cell 4: Curvature plot (top 45%) + Live Equations summary (bottom 55%)
    const curvH = Math.round(bodyH * 0.45);
    paintSub(xCol1, yRow1 + hdrH, cellW - 1, curvH, (c, pw, ph) => this.drawCurvaturePlot(c, pw, ph, m));
    drawCellHeader(xCol1, yRow1, 'FIG 2.4', 'CURVATURE & EQUATIONS', this.metaCurv.textContent ?? '');

    ctx.fillStyle = '#1f1f23';
    ctx.fillRect(xCol1, yRow1 + hdrH + curvH, cellW - 1, 1);

    const inv = evaluateCurvatureInvariants(m.uObs, m.chi);
    const invPh = evaluateCurvatureInvariants(PHOTON_SPHERE_U, m.chi);
    const eqRows: Array<[string, string]> = [
      ['f(u; χ) = 1 − u⁻¹ − (4/27)χ²u²', `f_max = ${this.formatSigned(m.fMax, 4)}`],
      [
        'b_crit / r_s = 3√3 / (2√(1 − χ²))',
        `b_crit = ${Number.isFinite(m.bCritRs) ? `${m.bCritRs >= 100 ? m.bCritRs.toFixed(1) : m.bCritRs.toFixed(3)} r_s` : '∞'}`,
      ],
      ['r_s² K_opt(1.5) = −(4/27)(1 − χ²)', `r_s² K_opt = ${this.formatSigned(invPh.opticalGaussianK, 4)}`],
      ['r_s⁴ K(u; χ) = 12/u⁶ + (128/243)χ⁴', `r_s⁴ K(u_obs) = ${this.toTypoMinus(formatSci(inv.kretschmann, 2))}`],
    ];

    const eqAreaY = yRow1 + hdrH + curvH + 14;
    const eqRowH = 42;
    const eqGap = 8;
    for (let i = 0; i < eqRows.length; i++) {
      const ry = eqAreaY + i * (eqRowH + eqGap);
      ctx.fillStyle = '#111113';
      ctx.fillRect(xCol1 + 14, ry, cellW - 29, eqRowH);
      ctx.strokeStyle = '#1f1f23';
      ctx.lineWidth = 1;
      ctx.strokeRect(xCol1 + 14.5, ry + 0.5, cellW - 30, eqRowH - 1);

      ctx.font = `400 12px ${MONO_FONT}`;
      ctx.fillStyle = '#ededed';
      ctx.textAlign = 'left';
      ctx.fillText(eqRows[i]![0], xCol1 + 26, ry + 25);

      ctx.font = `500 11.5px ${MONO_FONT}`;
      ctx.fillStyle = '#d4a24c';
      ctx.textAlign = 'right';
      ctx.fillText(eqRows[i]![1], xCol1 + cellW - 26, ry + 25);
    }

    this.hoverU = prevHoverU;

    const link = document.createElement('a');
    link.download = `folded-infinity-math-chi-${chi.toFixed(4)}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
  }

  private drawVLine(
    ctx: CanvasRenderingContext2D,
    x: number,
    yTop: number,
    yBot: number,
    color: string,
    dash: number[],
  ): void {
    ctx.save();
    ctx.setLineDash(dash);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, yTop);
    ctx.lineTo(x, yBot);
    ctx.stroke();
    ctx.restore();
  }
}
