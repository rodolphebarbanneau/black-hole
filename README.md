# Folded Infinity

An interactive WebGL2 Schwarzschild–de Sitter black hole observatory & theoretical framework exploring emergent light-propagation time, Wheeler's "Bag of Gold" interior, and Nariai horizon convergence.

[![Live Observatory](https://img.shields.io/badge/observatory-live-27272a?style=flat&labelColor=111113)](https://rodolphebarbanneau.github.io/black-hole/)
[![Deploy Pages](https://github.com/rodolphebarbanneau/black-hole/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/rodolphebarbanneau/black-hole/actions/workflows/deploy-pages.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-27272a?style=flat&labelColor=111113)](./LICENSE)

---

## Overview

1. **Light is the clock.** General Relativity has no universal background metronome—causal geometry is determined by how light propagates. Near a black hole, optical paths stretch relative to a distant observer, so gravitational time dilation emerges directly from light-propagation geometry.
2. **Finite apparent mouth, unbounded interior.** From outside, a black hole presents a fixed dark opening set by its photon sphere ($1.5\,r_s$). Behind that narrow doorway, both the optical distance light must traverse and the proper interior 3-volume grow without bound—like a drawstring pouch enclosing an infinite chamber (**Wheeler's "Bag of Gold"**).
3. **Horizon convergence at the Nariai threshold.** A black hole remains an isolated "folded" pocket only because of **dilation contrast** between its edge and the distant exterior. If accelerating cosmic expansion drives the outer cosmological horizon inward until cosmic dilation matches the black hole's gravity, both horizons collide at $1.5\,r_s$, contrast vanishes, and the folded pocket unfolds into a single horizon-dominated spacetime.

---

## Observatory

Launch the live application at **[rodolphebarbanneau.github.io/black-hole](https://rodolphebarbanneau.github.io/black-hole/)**. The monochrome workbench pairs a `44px` header (`Split / Sky / 3D` layout switcher on Tab 01, `Export PNG` on Tabs 01–02) with a logarithmic expansion console sweeping $\chi \in [0, 0.9999]$ via $\eta = -\log_{10}(1 - \chi) \in [0, 4]$, while `src/physics/` and tests verify the full domain through exact Nariai ($\chi = 1$) and super-critical Kantowski–Sachs ($\chi > 1$).

| Workspace | Capabilities |
| :--- | :--- |
| **`01 · Observatory`** | Synchronized 44% `Sky` WebGL2 geodesic raytracer (`180°` fixed stereographic & `360°` all-sky dome, trailing Keplerian disk with exact $\chi_{\text{MSCO}} = 0.08$, opt-in `Grid` & `Scale`) + 56% `3D` manifold (`Funnel`, exact GR `Abramowicz` optical embedding, exact GR `Flamm` proper spatial slice, Fermat `Rays`). |
| **`02 · Math & Penrose`** | Live 2×2 Swiss workbench: exact 4-regime Penrose–Carter diagram, metric lapse $f(u;\chi)$ & $\sqrt{f}$, optical radius $R_{\text{opt}}(u;\chi)$, Kretschmann Weyl vs. Ricci decomposition, live hover crosshairs, KaTeX equations, and composite PNG export. |
| **`03 · Paper & Docs`** | Built-in research reader rendering all 5 `docs/` files directly with KaTeX, live scroll-spy outline, structured diagrams, and clickable $\chi$ benchmark rows. |

---

## Theoretical Framework

The observatory models Einstein's exact **Kottler / Schwarzschild–de Sitter (SdS)** spacetime ($G_{\mu\nu} + \Lambda g_{\mu\nu} = 0$, $\Lambda = 3H^2/c^2$):

$$ds^2 = -f(u;\chi)\,c^2 dt^2 + \frac{r_s^2\,du^2}{f(u;\chi)} + r_s^2 u^2 d\Omega^2, \qquad f(u;\chi) = 1 - \frac{1}{u} - \frac{4}{27}\chi^2 u^2$$

where $u \equiv r/r_s$, $H_{\text{crit}} \equiv \frac{2c}{3\sqrt{3}\,r_s}$, and $\chi \equiv H/H_{\text{crit}} = \sqrt{\Lambda/\Lambda_{\text{Nariai}}}$.

- `[PROVEN GR]` **Optical bottleneck & curvature:** Static null rays define the exact Abramowicz optical metric $d\ell_{\text{opt}}^2 = f^{-2}dr^2 + f^{-1}r^2 d\Omega^2 = c^2 dt^2$. Optical radius $R_{\text{opt}}(u) = r_s u/\sqrt{f}$ reaches a unique minimum at the photon sphere $u_{\text{ph}} = 3/2$ with critical impact parameter $b_{\text{crit}}(\chi) = \frac{3\sqrt{3}}{2\sqrt{1-\chi^2}} r_s$ ($\tilde{b}_{\text{crit}} \equiv b_{\text{crit}}/r_s$) and negative optical Gaussian curvature $\tilde{K}_{\text{opt}}(1.5;\chi) = -\tilde{b}_{\text{crit}}^{-2}$, diverging to $\infty$ at both horizons.
- `[PROVEN GR]` **Nariai convergence & super-critical regime:** Between $u_{\text{BH}} \in [1, 3/2)$ and $u_c \in (3/2, \infty)$, the lapse peaks at the static equilibrium shell $u_{\text{eq}} = \frac{3}{2}\chi^{-2/3}$ with $f_{\max}(\chi) = 1 - \chi^{2/3}$. As $\chi \to 1^-$, both horizons merge at $u = 3/2$, Bousso–Hawking temperatures equilibrate at $T_N = \frac{4}{3}T_H^{\text{Schw}}$, the equilibrium shadow reaches $\alpha_{\text{eq}} \to 90^\circ$, and proper inter-horizon separation approaches $\frac{3\pi}{2}r_s$. For $\chi > 1$, $f(u;\chi) < 0$ everywhere—both horizons vanish into a globally dynamical Kantowski–Sachs cosmology.

### Epistemic Demarcation

Every claim in this repository and simulator explicitly separates proven General Relativity from conceptual interpretation and speculative cosmology:

| Pillar | `[PROVEN GR]` | `[INTERPRETATION]` & `[CONJECTURE]` |
| :--- | :--- | :--- |
| **1. Emergent time from light** | Light cones fix conformal geometry (9/10 of $g_{\mu\nu}$; Malament 1977); in static spacetimes $dt = d\ell_{\text{opt}}/c$ identically. | `[INTERPRETATION]` Light cones leave local conformal scale $\Omega(x)$ unfixed; massive clocks ($m > 0$) remain needed for proper time, and local inertial light speed is always $c$. |
| **2. Finite mouth, unbounded interior** | Wheeler's Bag of Gold (1964), Abramowicz optical flare ($R_{\text{opt}} \to \infty$), and Christodoulou–Rovelli interior volume ($V_{\max} \to \infty$). | `[INTERPRETATION]` Proper horizon area ($4\pi r_{\text{BH}}^2$) and a free-faller's proper crossing time stay simultaneously finite. `[CONJECTURE]` Replacing $r = 0$ with a smooth bridge requires physics beyond vacuum GR. |
| **3. Big Rip convergence ($\chi \to 1$, $\chi > 1$)** | Exact Kottler $\to$ Nariai and rotating Kerr–Nariai horizon mergers; horizonless $\chi > 1$ Kantowski–Sachs signature; Hawking evaporation ($t_{\text{evap}} \gtrsim 10^{70}\text{ yr}$) cannot preempt a Big Rip. | `[CONJECTURE]` Constant $\Lambda$ never reaches $\chi = 1$. Reaching it dynamically requires persistent phantom dark energy ($w < -1$, adiabatic rate $\lvert 1+w \rvert/\sqrt{3}$) or cosmological mass coupling, with open NEC and phantom-accretion hurdles. |

See [03 — Critical Review & Open Problems](./docs/theory/03-critical-review.md) for the complete peer-review ledger—including Kerr–Nariai bounds, the Babichev vs. Gao–Faraoni phantom-accretion backreaction debate, Weyl vs. Ricci tidal structure, and observational tests from DESI DR2, Euclid, and Rubin LSST.

---

## Documentation

| Document | Focus | Scope |
| :--- | :--- | :--- |
| [Documentation Index](./docs/README.md) | Reading order & conceptual map | Overview |
| [01 — Folded Infinity Paper](./docs/theory/01-folded-infinity-paper.md) | Full theoretical paper & conceptual synthesis | `[PROVEN GR]` + `[CONJECTURE]` |
| [02 — Mathematical Formulation](./docs/theory/02-mathematical-formulation.md) | Closed-form proofs, embeddings, geodesic ODE & numerical tables | Verified to $\le 10^{-14}$ |
| [03 — Critical Review & Open Problems](./docs/theory/03-critical-review.md) | Epistemic ledger, five hard physics hurdles & observational tests | Peer-review critique |
| [Simulation Architecture](./docs/architecture/simulation-architecture.md) | Dual-pane WebGL2 raytracer, 3D manifolds & diagnostic UI architecture | Engineering spec |

---

## Quick Start & Architecture

Requires **Node.js 22.12+**.

```bash
npm install        # Install dependencies
npm start          # Launch the observatory in your browser
npm test           # Run physics, geometry & docs unit tests
npm run build      # Type-check and build production bundle
```

```text
black-hole/
├── .github/workflows/   # CI verification & GitHub Pages deployment
├── docs/                # Theory paper, math proofs, critical review & architecture spec
├── public/              # Static favicon & public assets
├── src/
│   ├── config/          # Observatory defaults, logarithmic χ mapping & camera presets
│   ├── physics/         # Verified SdS metric, Kretschmann/Penrose, optical, Flamm & RK4 geodesics
│   ├── shaders/         # WebGL2 GLSL3 fixed-lens geodesic raytracer & manifold shaders
│   ├── scene/           # Synchronized 44%/56% split engine, raytrace view & 3D manifold meshes
│   ├── ui/              # HUD, Tab 02 Math & Penrose, Tab 03 Paper & Docs reader & console
│   └── styles/          # Monochrome Geist Mono + Geist Sans Swiss grid stylesheet
└── tests/
    ├── physics/         # Machine-precision GR & geometry Vitest suite
    └── ui/              # Markdown, KaTeX, diagram & docs corpus regression suite
```

---

## License

Released under the [MIT License](./LICENSE).
