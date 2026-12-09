# Folded Infinity — Documentation Index

This directory contains the rigorous General-Relativistic formulation, mathematical proofs, critical scientific review, and engineering architecture for the **Folded Infinity** black hole observatory.

## The Three Core Principles

1. **Light Propagation Is the Physical Dimension; Time Is Emergent:** In General Relativity, coordinate time has no intrinsic physical meaning—causal structure is determined by light cones (**Malament 1977**), and in static/quasi-static spacetimes coordinate time is literally optical light-travel distance divided by $c$: $dt = d\ell_{\text{opt}}/c$ (**Abramowicz, Carter & Lasota 1988**).
2. **A Finite Apparent Mouth Hides an Infinite Interior ("Bag of Gold"):** The circular black hole shadow seen from outside is merely an **optical bottleneck** at the photon sphere ($r_{\text{ph}} = 1.5\,r_s$). Behind that finite opening, both exact optical geometry ($R_{\text{opt}}(r) \to \infty$) and proper spatial interior volume (**Wheeler 1964**; **Christodoulou & Rovelli 2015**) expand without bound—like a small-mouthed bag enclosing an infinite room.
3. **Convergence — No Black Holes, Everything Is a Black Hole:** In Einstein's exact **Kottler / Schwarzschild–de Sitter** metric $f(r; H) = 1 - r_s/r - H^2 r^2/c^2$, gravity and cosmic expansion suppress light propagation through the exact same metric function. As cosmic dilation approaches the critical Nariai threshold $\chi = H/H_{\text{crit}} \to 1^-$, external dilation equals internal dilation ($f_{\max} = 1 - \chi^{2/3} \to 0$), the black hole and cosmological horizons merge, the "bag" unfolds completely flat, and for $\chi > 1$ ($f < 0$ everywhere) no distinct black hole remains—all of spacetime enters the interior horizon regime.

## Reading Order

| Document | Focus | Epistemic Scope |
| :--- | :--- | :--- |
| [01 — Folded Infinity Paper](./theory/01-folded-infinity-paper.md) | Complete theoretical paper & conceptual synthesis | Proven GR + Folded Infinity Conjecture (tagged explicitly) |
| [02 — Mathematical Formulation](./theory/02-mathematical-formulation.md) | Exact closed-form proofs, cubic horizon roots, raytracing ODE, optical & Flamm–Kottler embeddings & machine-precision verification tables | Verified analytically & numerically ($\le 10^{-14}$) |
| [03 — Critical Review & Open Problems](./theory/03-critical-review.md) | Strict Category A (Proven GR) vs. Category B (Speculative Extensions) ledger & open physics hurdles | Honest peer-review standard |
| [Simulation Architecture](./architecture/simulation-architecture.md) | Dual-pane WebGL2 geodesic raytracer, Funnel (Conformal) / Abramowicz (Optical) / Flamm (Flamm–Kottler) 3D views, and Tab 02 Penrose diagnostics | Zero-sci-fi scientific engineering spec |

## Conceptual Map

```mermaid
flowchart LR
    L["Light Propagation (ds² = 0)<br/>Malament (1977) · Optical Metric<br/>dt = dℓ_opt / c"]
    M["Apparent Finite Mouth<br/>Photon Sphere r = 1.5 r_s<br/>b_crit = (3√3 / 2) r_s / √(1 − χ²)"]
    B["Infinite Interior Pocket<br/>Wheeler Bag of Gold (1964)<br/>Christodoulou–Rovelli V → ∞<br/>Abramowicz R_opt → ∞"]
    C["Cosmic Convergence (χ → 1⁻)<br/>Kottler / Nariai Limit<br/>f_max = 1 − χ²⁄³ → 0<br/>Outside Dilation = Inside Dilation"]
    U["Unified State (χ ≥ 1)<br/>Pocket Unfolds Flat<br/>f(r) ≤ 0 Everywhere<br/>Everything Is Inside"]

    L --> M
    M --> B
    L --> C
    B --> C
    C --> U
```
