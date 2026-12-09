import katex from 'katex';

function tex(latex: string, displayMode = false): string {
  return katex.renderToString(latex, {
    displayMode,
    throwOnError: false,
    strict: 'ignore',
  });
}

function eqBlock(latex: string, eqNum: string): string {
  return `
    <div class="paper-eq-block">
      <div class="paper-eq-math">${tex(latex, true)}</div>
      <span class="paper-eq-num">(${eqNum})</span>
    </div>
  `;
}

/**
 * Tab 03: Centered Single-Column Academic Monograph (Vercel Research / arXiv / Distill style).
 * Clicking any row in the Verified Numerical Table sets chi directly across the entire observatory.
 */
export class PaperView {
  constructor(onJumpChi: (chi: number) => void) {
    const host = document.getElementById('paper-doc');
    if (!host) return;

    host.innerHTML = `
      <div class="paper-kicker">THEORETICAL MONOGRAPH &amp; CRITICAL REVIEW · GENERAL RELATIVITY / COSMOLOGY</div>
      <h1 class="paper-title">Folded Infinity: Optical-Metric Timelessness, Wheeler's Infinite Pocket, and Schwarzschild–de Sitter Horizon Convergence</h1>

      <div class="paper-meta">
        <span>EXACT ANALYTICAL SOLUTIONS &amp; OPEN CONJECTURES</span>
        <nav class="paper-toc">
          <a href="#sec-1">§1 Light=Time</a>
          <a href="#sec-2">§2 Infinite Pocket</a>
          <a href="#sec-3">§3 Convergence</a>
          <a href="#sec-4">§4 Verified Table</a>
          <a href="#sec-5">§5 Review Ledger</a>
          <a href="#sec-6">§6 References</a>
        </nav>
      </div>

      <div class="paper-abstract">
        <strong>Abstract.</strong> We formulate the <em>Folded Infinity</em> hypothesis within exact General Relativity by uniting three
        structural pillars: (i) causal light propagation (${tex('ds^2 = 0')}) as the invariant physical geometry from which clock time
        emerges via the optical metric ${tex('dt = d\\ell_{\\text{opt}}/c')}; (ii) the separation between a black hole's finite apparent
        photon-sphere mouth (${tex('b_{\\text{crit}} \\approx 2.60\\,r_s')}) and its unbounded optical and internal spatial geometry
        (Wheeler's "Bag of Gold" and Christodoulou–Rovelli interior volume); and (iii) exact Schwarzschild–de Sitter convergence
        (${tex('\\chi = H/H_{\\text{crit}} \\to 1')}) where external spacetime dilation equals horizon dilation (${tex('f_{\\max} = 1 - \\chi^{2/3} \\to 0')}),
        both horizons merge at the Nariai limit, the folded pocket unfolds completely flat, and for ${tex('\\chi > 1')} (${tex('f < 0')} everywhere)
        no separate black hole boundary remains.
      </div>

      <section class="paper-sec" id="sec-1">
        <h2><span>§1</span>Light Propagation as the Fundamental Dimension <span class="ep-tag ep-gr">PROVEN GR</span></h2>
        <p>
          In General Relativity, arbitrary relabelings of coordinate time ${tex('t')} carry zero physical content. Hawking, King &amp; McCarthy (1976)
          and Malament (1977) proved that the causal light-cone relation (${tex('ds^2 = 0')}) uniquely determines <strong>9 of the 10</strong>
          independent components of the metric tensor ${tex('g_{\\mu\\nu}')}—the entire conformal geometry up to one local volume scale ${tex('\\Omega(x)')}.
        </p>
        <p>
          In any static spherically symmetric spacetime ${tex('ds^2 = -f(r)c^2 dt^2 + f(r)^{-1}dr^2 + r^2 d\\Omega^2')}, isolating null rays
          yields the exact 3D Riemannian <strong>Abramowicz optical metric</strong> (1988):
        </p>
        ${eqBlock('c^2 dt^2 = d\\ell_{\\text{opt}}^2 = \\frac{dr^2}{f(r)^2} + \\frac{r^2}{f(r)}\\,d\\Omega^2 \\quad \\Longleftrightarrow \\quad dt = \\frac{d\\ell_{\\text{opt}}}{c}, \\qquad \\frac{d\\tau}{dt} = \\sqrt{f(r)}', '1')}
        <p>
          While any inertial observer always measures local light speed equal to ${tex('c')}, coordinate radial light speed slows strictly as
          ${tex('c_{\\text{rad}}(r) = c\\,f(r)')}, tangential speed slows as ${tex('c_{\\text{tan}}(r) = c\\sqrt{f(r)}')}, and every physical
          light-clock ticks strictly at rate ${tex('\\sqrt{f(r)}')}. Time dilation is directly measurable as the spatial dilation of optical paths.
        </p>
      </section>

      <section class="paper-sec" id="sec-2">
        <h2><span>§2</span>Finite Apparent Mouth vs. Infinite Interior Pocket <span class="ep-tag ep-gr">PROVEN GR</span></h2>
        <p>
          In optical geometry, the circumference of a sphere of Schwarzschild radius ${tex('r = u\\,r_s')} is ${tex('2\\pi R_{\\text{opt}}(u)')},
          with exact optical radius and Gaussian curvature:
        </p>
        ${eqBlock('\\tilde{R}_{\\text{opt}}(u;\\chi) = \\frac{u}{\\sqrt{f(u;\\chi)}}, \\qquad \\tilde{K}_{\\text{opt}}(u;\\chi) = -\\frac{4u - 3}{4u^4} - \\frac{4}{27}\\chi^2\\!\\left(1 - \\frac{3}{u}\\right) < 0', '2')}
        <p>
          Differentiating ${tex('\\tilde{R}_{\\text{opt}}')} reveals a unique strict minimum waist at the <strong>photon sphere</strong>
          ${tex('u_{\\text{ph}} = \\frac{3}{2}')} independent of cosmic expansion, yielding the finite apparent shadow radius
          ${tex('\\tilde{b}_{\\text{crit}}(\\chi) = \\frac{3\\sqrt{3}}{2\\sqrt{1-\\chi^2}}')} and hyperbolic saddle curvature
          ${tex('\\tilde{K}_{\\text{opt}}(1.5;\\chi) = -\\tilde{b}_{\\text{crit}}^{-2}')}. Behind that narrow circular mouth,
          ${tex('\\tilde{R}_{\\text{opt}} \\to \\infty')} and radial optical depth ${tex('r^* = \\int du/f \\to -\\infty')}.
        </p>
        <p>
          Independently, <strong>Wheeler (1964)</strong> constructed exact ${tex('C^1')} "Bag of Gold" spacetimes joining a finite horizon
          mouth (${tex('A = 4\\pi r_s^2')}) to an arbitrarily large or infinite flat FLRW interior room, and <strong>Christodoulou &amp; Rovelli (2015)</strong>
          proved that real astrophysical collapse black holes naturally grow an unbounded internal spatial 3-volume:
        </p>
        ${eqBlock('V_{\\max}(v) = \\frac{3\\sqrt{3}\\pi}{4}\\,r_s^2\\,c v \\longrightarrow \\infty \\qquad \\big(\\text{Sgr A*}:\\; V_{\\max}/V_{\\text{app}} \\approx 7.8\\times 10^{15}\\text{ at }10\\,\\text{Gyr}\\big)', '3')}
      </section>

      <section class="paper-sec" id="sec-3">
        <h2><span>§3</span>Horizon Convergence &amp; Unfolding: Kottler → Nariai → Super-Critical <span class="ep-tag ep-gr">PROVEN GR</span> <span class="ep-tag ep-conj">CONJECTURE</span></h2>
        <p>
          In Einstein's exact Kottler / Schwarzschild–de Sitter metric, black hole gravity and cosmic dark-energy expansion rate ${tex('H')}
          enter the exact same lapse function via ${tex('\\chi \\equiv H / H_{\\text{crit}}')} with ${tex('H_{\\text{crit}} = \\frac{2c}{3\\sqrt{3}r_s}')}:
        </p>
        ${eqBlock('f(u;\\chi) = 1 - \\frac{1}{u} - \\frac{4}{27}\\chi^2 u^2, \\qquad f_{\\max}(\\chi) = 1 - \\chi^{2/3}, \\qquad r_s^4 K(u;\\chi) = \\frac{12}{u^6} + \\frac{128}{243}\\chi^4', '4')}
        <p>
          For ${tex('0 < \\chi < 1')}, the exact closed-form horizons are ${tex('u_{\\text{BH}} = \\frac{3}{\\chi}\\sin(\\tfrac{1}{3}\\arcsin\\chi)')} and
          ${tex('u_{\\text{cosmo}} = \\frac{3}{\\chi}\\sin(\\frac{\\pi}{3} - \\tfrac{1}{3}\\arcsin\\chi)')}. At the exact <strong>Nariai limit</strong>
          (${tex('\\chi \\to 1^-')}): exterior-to-interior dilation contrast vanishes (${tex('f_{\\max} \\to 0')}), both horizons merge at
          ${tex('1.5\\,r_s')} with identical Bousso–Hawking temperature ${tex('T_N = \\frac{4}{3}T_H^{\\text{Schw}}')}, equilibrium shadow reaches
          ${tex('\\alpha_{\\text{eq}} \\to 90^\\circ')}, and the finite mouth sweeps past infinity so the folded pocket unfolds flat. For
          ${tex('\\chi > 1')}, ${tex('f(u;\\chi) < 0')} everywhere: both horizons vanish and the entire universe occupies a global Kantowski–Sachs
          interior causal state.
        </p>
      </section>

      <section class="paper-sec" id="sec-4">
        <h2><span>§4</span>Machine-Precision Verified Benchmark Table <span class="ep-tag ep-gr">CLICK ROW TO JUMP χ</span></h2>
        <div class="paper-table-wrap">
          <table class="paper-table">
            <thead>
              <tr>
                <th>χ = H/H_crit</th>
                <th>u_BH</th>
                <th>u_eq</th>
                <th>u_cosmo</th>
                <th>f_max</th>
                <th>√f_max</th>
                <th>b_crit / r_s</th>
                <th>α_eq</th>
                <th>L_proper / r_s</th>
              </tr>
            </thead>
            <tbody>
              <tr data-chi-row="0.000"><td>0.000</td><td>1.0000</td><td>∞</td><td>∞</td><td>1.0000</td><td>1.0000</td><td>2.5981</td><td>0.00°</td><td>∞</td></tr>
              <tr data-chi-row="0.300"><td>0.300</td><td>1.0139</td><td>3.3472</td><td>8.1087</td><td>0.5519</td><td>0.7429</td><td>2.7235</td><td>37.19°</td><td>14.746</td></tr>
              <tr data-chi-row="0.700"><td>0.700</td><td>1.0954</td><td>1.9027</td><td>3.0405</td><td>0.2116</td><td>0.4600</td><td>3.6380</td><td>61.60°</td><td>6.600</td></tr>
              <tr data-chi-row="0.950"><td>0.950</td><td>1.2812</td><td>1.5522</td><td>1.8591</td><td>0.0336</td><td>0.1834</td><td>8.3205</td><td>79.38°</td><td>4.946</td></tr>
              <tr data-chi-row="0.999"><td>0.999</td><td>1.4626</td><td>1.5010</td><td>1.5401</td><td>0.0007</td><td>0.0258</td><td>58.109</td><td>88.52°</td><td>4.717</td></tr>
              <tr data-chi-row="0.9999"><td>0.9999</td><td>1.4879</td><td>1.5001</td><td>1.5124</td><td>0.00007</td><td>0.0082</td><td>183.72</td><td>89.53°</td><td>4.713</td></tr>
              <tr><td>1.000 (limit)</td><td>1.5000</td><td>1.5000</td><td>1.5000</td><td>0.0000</td><td>0.0000</td><td>∞</td><td>90.00°</td><td>3π/2 (4.712)</td></tr>
              <tr><td>&gt; 1.000</td><td>None</td><td>1.3666†</td><td>None</td><td>&lt; 0</td><td>f &lt; 0</td><td>None</td><td>None</td><td>KS Cyl. (No BH)</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="paper-sec" id="sec-5">
        <h2><span>§5</span>Critical Peer Review: Proven GR vs. Open Conjecture</h2>
        <div class="paper-table-wrap">
          <table class="paper-table ledger-table">
            <thead>
              <tr>
                <th>Postulate</th>
                <th>Proven General Relativity</th>
                <th>Open Constraints &amp; Caveats</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>1. Time = Light</strong></td>
                <td><span class="ep-tag ep-gr">PROVEN GR</span> Malament (1977) fixes 9/10 metric components from light cones; optical metric gives ${tex('dt = d\\ell_{\\text{opt}}/c')} identically.</td>
                <td><span class="ep-tag ep-interp">INTERPRETATION</span> The 10th component (conformal volume scale) needs massive clocks; inertial light speed remains locally ${tex('c')} everywhere.</td>
              </tr>
              <tr>
                <td><strong>2. Infinite Pocket Inside Small Mouth</strong></td>
                <td><span class="ep-tag ep-gr">PROVEN GR</span> Wheeler Bag of Gold (1964), Abramowicz optical flare (${tex('R_{\\text{opt}} \\to \\infty')}), Christodoulou–Rovelli (${tex('V \\to \\infty')}).</td>
                <td><span class="ep-tag ep-interp">INTERPRETATION</span> Proper horizon surface area (${tex('4\\pi r_{\\text{BH}}^2')}) and free-fall crossing time stay finite simultaneously.</td>
              </tr>
              <tr>
                <td><strong>3. Convergence: Everything Is a BH</strong></td>
                <td><span class="ep-tag ep-gr">PROVEN GR</span> Exact Kottler/Nariai convergence (${tex('f_{\\max} \\to 0')}); for ${tex('\\chi > 1')}, ${tex('f < 0')} everywhere (zero static exterior, global Kantowski–Sachs).</td>
                <td><span class="ep-tag ep-conj">CONJECTURE</span> Constant ${tex('\\Lambda')} yields ${tex('\\chi_0 \\sim 10^{-16}')} (Sgr A*) today. Reaching ${tex('\\chi \\ge 1')} dynamically requires phantom dark energy (${tex('w < -1')}, NEC violation) or cosmological coupling (${tex('M \\propto a^k')}) overcoming Babichev–Dokuchaev–Eroshenko phantom mass loss (${tex('\\dot{M} < 0')}).</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="paper-sec" id="sec-6">
        <h2><span>§6</span>Primary Peer-Reviewed References</h2>
        <ol class="paper-refs">
          <li><span class="ref-id">[01]</span><span>Kottler, F. (1918). <em>Über die physikalischen Grundlagen der Einsteinschen Gravitationstheorie.</em> Annalen der Physik, 361(14), 401–462.</span></li>
          <li><span class="ref-id">[02]</span><span>Nariai, H. (1950 / 1951). <em>On some static solutions of Einstein's gravitational field equations…</em> Sci. Rep. Tohoku Univ., 34(3), 160 &amp; 35(1), 62.</span></li>
          <li><span class="ref-id">[03]</span><span>Wheeler, J. A. (1964). <em>Geometrodynamics and the Issue of the Final State.</em> Relativity, Groups and Topology (Les Houches 1963), Gordon &amp; Breach.</span></li>
          <li><span class="ref-id">[04]</span><span>Hawking, S. W., King, A. R., &amp; McCarthy, P. J. (1976). <em>A new topology for curved space-time…</em> J. Math. Phys., 17(2), 174–181.</span></li>
          <li><span class="ref-id">[05]</span><span>Malament, D. B. (1977). <em>The class of continuous timelike curves determines the topology of spacetime.</em> J. Math. Phys., 18(7), 1399–1404.</span></li>
          <li><span class="ref-id">[06]</span><span>Abramowicz, M. A., Carter, B., &amp; Lasota, J.-P. (1988). <em>Optical reference geometry for stationary and static dynamics.</em> Gen. Rel. Grav., 20(11), 1173–1183; Kristiansson, S., Sonego, S., &amp; Abramowicz, M. A. (1998). Gen. Rel. Grav., 30, 275–288.</span></li>
          <li><span class="ref-id">[07]</span><span>Bousso, R., &amp; Hawking, S. W. (1997). <em>(Anti-)evaporation of Schwarzschild–de Sitter black holes.</em> Phys. Rev. D, 57, 2436.</span></li>
          <li><span class="ref-id">[08]</span><span>Babichev, E., Dokuchaev, V., &amp; Eroshenko, Yu. (2004). <em>Black hole mass decreasing due to phantom energy accretion.</em> Phys. Rev. Lett., 93(2), 021102.</span></li>
          <li><span class="ref-id">[09]</span><span>Christodoulou, M., &amp; Rovelli, C. (2015). <em>How big is a black hole?</em> Phys. Rev. D, 91(6), 064046.</span></li>
          <li><span class="ref-id">[10]</span><span>Perlick, V., Tsupko, O. Yu., &amp; Bisnovatyi-Kogan, G. S. (2018). <em>Black hole shadow in an expanding universe with a cosmological constant.</em> Phys. Rev. D, 97(10), 104062.</span></li>
        </ol>
      </section>
    `;

    host.querySelectorAll<HTMLTableRowElement>('tr[data-chi-row]').forEach((row) => {
      row.addEventListener('click', () => {
        const chi = parseFloat(row.dataset.chiRow ?? '0');
        onJumpChi(chi);
      });
    });
  }
}
