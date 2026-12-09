import katex from 'katex';
import {
  PHOTON_SPHERE_U,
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

/**
 * Tab 02: Full-Screen 2x2 Swiss Mathematical & Penrose-Carter Conformal Workbench.
 *  - FIG 2.1: Exact Penrose-Carter Conformal Diagram (all 4 regimes, zero text collisions!)
 *  - FIG 2.2: Exact Metric Lapse f(u; chi) & Clock Rate sqrt(f) with clipped curves & live hover readout
 *  - FIG 2.3: Exact Optical Circumference R_opt(u; chi) / r_s with clipped asymptotes & y-ticks
 *  - FIG 2.4: Exact Weyl vs Ricci Curvature Decomposition + 4 Core Live KaTeX Equations (zero scroll!)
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

  private attachRadialHover(canvas: HTMLCanvasElement): void {
    const padL = 44;
    const padR = 16;
    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const t = (e.clientX - rect.left - padL) / Math.max(1, rect.width - padL - padR);
      this.hoverU = t >= 0 && t <= 1 ? this.uMinAxis + t * (this.uMaxAxis - this.uMinAxis) : -1;
      if (this.active && this.latestMetrics) this.render(this.latestMetrics);
    });
    canvas.addEventListener('pointerleave', () => {
      this.hoverU = -1;
      if (this.active && this.latestMetrics) this.render(this.latestMetrics);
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

    this.uMinAxis = 0.55;
    this.uMaxAxis =
      metrics.chi < 0.05
        ? 12.0
        : metrics.chi < 1.0
          ? Math.max(3.6, Math.min(12.0, metrics.horizons.uCosmo * 1.24))
          : 4.5;

    this.drawCanvas(this.canvasPenrose, (ctx, w, h) => this.drawPenroseDiagram(ctx, w, h, metrics));
    this.drawCanvas(this.canvasLapse, (ctx, w, h) => this.drawLapsePlot(ctx, w, h, metrics));
    this.drawCanvas(this.canvasOptical, (ctx, w, h) => this.drawOpticalPlot(ctx, w, h, metrics));
    this.drawCanvas(this.canvasCurv, (ctx, w, h) => this.drawCurvaturePlot(ctx, w, h, metrics));
    this.renderLiveEquations(metrics);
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
    ctx.font = '10px "Geist Mono", ui-monospace, monospace';
    const m = ctx.measureText(text);
    const padX = 5;
    const boxW = m.width + padX * 2;
    const boxH = 14;
    let bx = x - boxW * 0.5;
    if (align === 'left') bx = x - padX;
    else if (align === 'right') bx = x - boxW + padX;

    ctx.fillStyle = 'rgba(9, 9, 11, 0.86)';
    ctx.fillRect(bx, y - 10, boxW, boxH);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  private drawPenroseDiagram(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    m: ObservatoryMetrics,
  ): void {
    const chi = m.chi;
    const isSdS = chi >= 0.002 && chi < 0.994;
    const isSchwarz = chi < 0.002;

    const qPi = Math.PI * 0.25;
    const hPi = Math.PI * 0.5;
    const tqPi = Math.PI * 0.75;

    // Dynamically center Schwarzschild domain [-pi/4, +pi/2] vs full SdS/Nariai/KS domain [-pi/4, 3pi/4]
    const xDomainMin = -qPi;
    const xDomainMax = isSchwarz ? hPi : tqPi;
    const xDomainSpan = xDomainMax - xDomainMin;
    const xDomainCenter = 0.5 * (xDomainMin + xDomainMax);

    const padX = 28;
    const padY = 34;
    const availW = Math.max(40, w - padX * 2);
    const availH = Math.max(40, h - padY * 2 - 10);
    // Strict isotropic scale so ALL radial null rays & horizons remain EXACTLY +-45 deg!
    const unitScale = Math.min(availW / xDomainSpan, availH / (Math.PI * 0.5));
    const cx = w * 0.5;
    const cy = h * 0.49;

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
      this.metaPenrose.textContent = `KANTOWSKI–SACHS · χ = ${chi.toFixed(3)} · ZERO HORIZONS`;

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
      return;
    }

    if (chi >= 0.994) {
      // === REGIME 3: EXACT NARIAI dS_2 x S^2 ===
      this.metaPenrose.textContent = 'NARIAI LIMIT (dS₂ × S²) · L_prop = (3π/2) r_s';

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
      return;
    }

    // === REGIME 1 (Schwarzschild) & REGIME 2 (SdS 3-Block Extension) ===
    this.metaPenrose.textContent = isSdS
      ? `SdS · u_BH = ${m.horizons.uBH.toFixed(2)} · u_c = ${m.horizons.uCosmo.toFixed(2)}`
      : 'SCHWARZSCHILD · χ = 0.000 · ASYMPTOTICALLY FLAT';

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

    // Exact constant-u curves in Region I
    const kBH = chi === 0 ? 0.5 : 0.5 * (1 / (m.horizons.uBH * m.horizons.uBH) - (8 / 27) * chi * chi * m.horizons.uBH);
    const tMax = 6.0 / Math.max(kBH, 0.02);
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
      ctx.save();
      ctx.strokeStyle = isPh ? 'rgba(212, 162, 76, 0.72)' : 'rgba(161, 161, 170, 0.18)';
      ctx.lineWidth = isPh ? 1.25 : 1;
      if (isPh) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let k = 0; k <= 40; k++) {
        const tVal = -tMax + (k / 40) * (2 * tMax);
        const pt = penroseStaticPatchPoint(uVal, tVal, chi);
        const [px, py] = toPx(pt.x, pt.t);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Live observer worldline u = uObs + local +-45 deg future light cone
    if (m.uObs > m.horizons.uBH + 1e-4 && m.uObs < (isSdS ? m.horizons.uCosmo - 1e-4 : 1e5)) {
      ctx.save();
      ctx.strokeStyle = '#f4f4f5';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      for (let k = 0; k <= 44; k++) {
        const tVal = -tMax + (k / 44) * (2 * tMax);
        const pt = penroseStaticPatchPoint(m.uObs, tVal, chi);
        const [px, py] = toPx(pt.x, pt.t);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();

      const obs0 = penroseStaticPatchPoint(m.uObs, 0, chi);
      const coneSize = 0.095;
      drawLine(obs0.x, obs0.t, obs0.x - coneSize, obs0.t + coneSize, '#d4a24c', 1.25);
      drawLine(obs0.x, obs0.t, obs0.x + coneSize, obs0.t + coneSize, '#d4a24c', 1.25);
      const [ox, oy] = toPx(obs0.x, obs0.t);
      ctx.beginPath();
      ctx.arc(ox, oy, 3.0, 0, Math.PI * 2);
      ctx.fillStyle = '#f4f4f5';
      ctx.fill();
    }

    // Region II constant-u curves
    for (const frac of [0.38, 0.72]) {
      const uInt = m.horizons.uBH * frac;
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(229, 83, 75, 0.24)';
      ctx.lineWidth = 1;
      for (let k = 0; k <= 36; k++) {
        const tVal = -tMax + (k / 36) * (2 * tMax);
        const pt = penroseInteriorPoint(uInt, tVal, chi);
        const [px, py] = toPx(pt.x, pt.t);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Region III constant-u curves
    if (isSdS) {
      for (const mult of [1.28, 2.1]) {
        const uExt = m.horizons.uCosmo * mult;
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(110, 158, 207, 0.26)';
        ctx.lineWidth = 1;
        for (let k = 0; k <= 36; k++) {
          const tVal = -tMax + (k / 36) * (2 * tMax);
          const pt = penroseCosmoExteriorPoint(uExt, tVal, chi);
          const [px, py] = toPx(pt.x, pt.t);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }

    // Exact +-45 deg horizons & conformal boundaries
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

    // Crisp plated labels strictly clear of curves and observer dot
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
      const [scX, scY] = toPx(qPi * 1.55, qPi * 0.55);
      this.drawLabelPlate(ctx, 'ℐ⁺', scX + 10, scY, '#a1a1aa', 'left');
      this.drawLabelPlate(ctx, 'i⁰', p2x + 12, p2y + 3, '#a1a1aa', 'left');
    }

    // Quiet bottom micro-legend
    ctx.font = '9.5px "Geist Mono", ui-monospace, monospace';
    ctx.fillStyle = '#63636e';
    ctx.textAlign = 'center';
    ctx.fillText('● u_obs   --- u = 1.50   ±45° null geodesics', w * 0.5, h - 7);
    ctx.textAlign = 'left';
  }

  private drawLapsePlot(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    m: ObservatoryMetrics,
  ): void {
    this.metaLapse.textContent = `f_max = ${m.fMax.toFixed(3)} · u_obs = ${m.uObs.toFixed(2)}`;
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
    ctx.font = '9.5px "Geist Mono", ui-monospace, monospace';
    ctx.fillStyle = '#63636e';
    ctx.textAlign = 'right';
    ctx.fillText('1.0', padL - 6, mapY(1.0) + 3);
    ctx.fillText('0.5', padL - 6, mapY(0.5) + 3);
    ctx.fillText('0.0', padL - 6, zeroY + 3);
    ctx.fillText('-0.25', padL - 6, mapY(-0.25) + 3);
    ctx.textAlign = 'left';

    this.drawXAxisTicks(ctx, padL, w - padR, h - 7);

    // Top-right legend + bottom-right trapped label (strictly clear of plunging f(u) at u < 1!)
    this.drawLabelPlate(ctx, '— f(u)   -- √f(u)', w - padR - 4, padT + 11, '#a1a1aa', 'right');
    this.drawLabelPlate(ctx, 'f < 0 TRAPPED', w - padR - 4, padT + plotH - 5, '#e5534b', 'right');

    // Live hover readout
    if (this.hoverU >= this.uMinAxis && this.hoverU <= this.uMaxAxis) {
      const fh = metricLapse(this.hoverU, m.chi);
      const sf = fh >= 0 ? Math.sqrt(fh).toFixed(3) : '—';
      this.drawLabelPlate(
        ctx,
        `u=${this.hoverU.toFixed(2)} · f=${fh.toFixed(3)} · √f=${sf}`,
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
      ? `b_crit = ${m.bCritRs.toFixed(3)} r_s AT u = 1.50`
      : 'R_opt → ∞ EVERYWHERE (χ ≥ 1)';

    const padL = 44;
    const padR = 16;
    const padT = 18;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const bRef = Number.isFinite(m.bCritRs) ? m.bCritRs : 12;
    const yMax = Math.max(10, Math.min(48, Math.ceil((bRef * 3.2) / 5) * 5));

    const mapX = (u: number): number => padL + ((u - this.uMinAxis) / (this.uMaxAxis - this.uMinAxis)) * plotW;
    const mapY = (y: number): number => padT + plotH - (y / yMax) * plotH;

    // Horizontal gridlines & numeric y-ticks
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 1;
    const yStep = yMax <= 15 ? 5 : yMax <= 30 ? 10 : 15;
    for (let yv = yStep; yv <= yMax; yv += yStep) {
      const gy = mapY(yv);
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(w - padR, gy);
      ctx.stroke();
    }

    // Clipped plot region (clean asymptote exits with zero flat-top clamping!)
    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    // Euclidean R = r dotted reference
    ctx.save();
    ctx.setLineDash([2, 3]);
    ctx.strokeStyle = '#2e2e36';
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
        ctx.strokeStyle = 'rgba(212, 162, 76, 0.45)';
        ctx.beginPath();
        ctx.moveTo(padL, yB);
        ctx.lineTo(w - padR, yB);
        ctx.stroke();
        ctx.restore();
      }

      ctx.beginPath();
      ctx.strokeStyle = '#d4a24c';
      ctx.lineWidth = 1.75;
      let started = false;
      for (let i = 0; i <= 220; i++) {
        const u = this.uMinAxis + (i / 220) * (this.uMaxAxis - this.uMinAxis);
        const rOpt = opticalRadius(u, m.chi);
        if (Number.isFinite(rOpt) && rOpt <= yMax * 3.0) {
          const px = mapX(u);
          const py = mapY(rOpt);
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else ctx.lineTo(px, py);
        } else {
          started = false;
        }
      }
      ctx.stroke();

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

    ctx.font = '9.5px "Geist Mono", ui-monospace, monospace';
    ctx.fillStyle = '#63636e';
    ctx.textAlign = 'right';
    ctx.fillText('0', padL - 6, padT + plotH + 3);
    for (let yv = yStep; yv <= yMax; yv += yStep) {
      ctx.fillText(String(yv), padL - 6, mapY(yv) + 3);
    }
    ctx.textAlign = 'left';

    this.drawXAxisTicks(ctx, padL, w - padR, h - 7);
    this.drawLabelPlate(ctx, '— R_opt   -- b_crit   ·· R=r', w - padR - 4, padT + 11, '#d4a24c', 'right');

    if (this.hoverU >= this.uMinAxis && this.hoverU <= this.uMaxAxis) {
      const ro = m.chi < 1 ? opticalRadius(this.hoverU, m.chi) : Infinity;
      const roStr = Number.isFinite(ro) ? `${ro.toFixed(2)} r_s` : '∞';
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
      ? `u_WR = ${inv.weylRicciCrossoverU.toFixed(2)} r_s · K_opt(1.5) = ${kOptPh.toFixed(3)}`
      : `WEYL 12/u⁶ · K_opt(1.5) = -0.148`;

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

    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 1;
    for (const exp of [-3, -1, 1]) {
      const gy = mapY(Math.pow(10, exp));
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

    ctx.font = '9.5px "Geist Mono", ui-monospace, monospace';
    ctx.fillStyle = '#63636e';
    ctx.textAlign = 'right';
    ctx.fillText('10²', padL - 6, mapY(100) + 3);
    ctx.fillText('10⁻¹', padL - 6, mapY(0.1) + 3);
    ctx.fillText('10⁻³', padL - 6, mapY(1e-3) + 3);
    ctx.textAlign = 'left';

    this.drawXAxisTicks(ctx, padL, w - padR, h - 5);

    // Top-right legend (strictly clear of the steep Weyl curve at top-left!)
    this.drawLabelPlate(ctx, '— WEYL 12/u⁶   — RICCI (128/243)χ⁴', w - padR - 4, padT + 10, '#a1a1aa', 'right');

    if (this.hoverU >= this.uMinAxis && this.hoverU <= this.uMaxAxis) {
      const hInv = evaluateCurvatureInvariants(this.hoverU, m.chi);
      this.drawLabelPlate(
        ctx,
        `u=${this.hoverU.toFixed(2)} · C²=${formatSci(hInv.weyl, 1)} · R²=${formatSci(hInv.ricci, 1)}`,
        padL + 6,
        padT + plotH - 5,
        '#ededed',
        'left',
      );
    }
  }

  private drawXAxisTicks(ctx: CanvasRenderingContext2D, x0: number, x1: number, yText: number): void {
    ctx.save();
    ctx.font = '9.5px "Geist Mono", ui-monospace, monospace';
    ctx.fillStyle = '#63636e';
    const span = this.uMaxAxis - this.uMinAxis;
    const step = span <= 4.5 ? 1 : span <= 9 ? 2 : 3;
    const first = Math.ceil(this.uMinAxis);

    ctx.textAlign = 'center';
    for (let u = first; u <= this.uMaxAxis - 0.3; u += step) {
      const px = x0 + ((u - this.uMinAxis) / span) * (x1 - x0);
      ctx.fillText(String(u), px, yText);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#52525b';
    ctx.fillText('r / r_s', x1, yText);
    ctx.restore();
  }

  private renderLiveEquations(m: ObservatoryMetrics): void {
    const inv = evaluateCurvatureInvariants(m.uObs, m.chi);
    const invPh = evaluateCurvatureInvariants(PHOTON_SPHERE_U, m.chi);
    const tex = (s: string): string =>
      katex.renderToString(s, { displayMode: false, throwOnError: false, strict: 'ignore' });

    // 4 exact core equations fitting cleanly without scrollbars on 900px-1080p displays
    const rows = [
      {
        eq: tex('f(u;\\chi) = 1 - u^{-1} - \\tfrac{4}{27}\\chi^2 u^2'),
        val: `f_max = <strong>${m.fMax.toFixed(4)}</strong>`,
      },
      {
        eq: tex('\\tilde{b}_{\\text{crit}} = \\tfrac{3\\sqrt{3}}{2\\sqrt{1-\\chi^2}}'),
        val: `b_crit = <strong>${Number.isFinite(m.bCritRs) ? `${m.bCritRs.toFixed(3)} r_s` : '∞'}</strong>`,
      },
      {
        eq: tex('\\tilde{K}_{\\text{opt}}(1.5) = -\\tfrac{4}{27}(1 - \\chi^2)'),
        val: `K_opt = <strong>${invPh.opticalGaussianK.toFixed(4)}</strong>`,
      },
      {
        eq: tex('r_s^4 K = \\tfrac{12}{u^6} + \\tfrac{128}{243}\\chi^4'),
        val: `K(u_obs) = <strong>${formatSci(inv.kretschmann, 2)}</strong>`,
      },
    ];

    this.eqSheet.innerHTML = rows
      .map(
        (r) => `
          <div class="eq-live-row">
            <div class="eq-live-tex">${r.eq}</div>
            <div class="eq-live-val">${r.val}</div>
          </div>
        `,
      )
      .join('');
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
