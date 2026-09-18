---
title: "Adaptive Bandwidth KDE for Uneven Population Density"
description: "A fixed bandwidth over-smooths cities and under-smooths the countryside. Abramson-style adaptive kernels that shrink where points are dense, the pilot density they depend on, sensitivity controls, and why cases and controls must share one adaptive scheme."
slug: "adaptive-bandwidth-kde-for-uneven-population-density"
type: "howto"
breadcrumb: "Adaptive Bandwidth KDE"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Adaptive Bandwidth KDE for Uneven Population Density

This guide, part of [Kernel Density & Spatial Relative Risk Surfaces](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/kernel-density-and-relative-risk-surfaces/), handles the study area that no single bandwidth fits: a state with a dense metropolitan core and a sparse rural hinterland.

## Problem Context & Constraints

A fixed bandwidth imposes one scale of smoothing everywhere. In the city, where points are hundreds of metres apart, a bandwidth chosen to stabilise the rural estimate blurs neighbourhood-scale variation into a district average. In the countryside, where points are kilometres apart, a bandwidth chosen to resolve the city leaves isolated spikes around individual cases with nothing between them. Any fixed value is wrong for one of the two, and the usual compromise is wrong for both.

Adaptive kernels give each point its own bandwidth, small where points are dense and large where they are sparse. The classic scheme sets each point's bandwidth inversely proportional to the square root of a pilot density estimate at that point, scaled by a global bandwidth. In the city, where the pilot density is high, bandwidths shrink; in the countryside they grow. The resulting surface has roughly constant precision across the study area rather than constant smoothing.

Three constraints shape a sound implementation. **The pilot density must itself be stable**, so it is estimated with a fixed bandwidth that is deliberately generous. **Bandwidths must be bounded**, because the inverse-square-root rule sends bandwidths to extreme values at the edges of the point cloud. And **for a relative risk surface, cases and controls must use one adaptive scheme derived from the pooled data**, or the ratio reflects the difference in adaptation rather than risk.

<svg viewBox="0 0 780 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Kernel footprints under a fixed bandwidth and under an adaptive bandwidth across a city and its countryside" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Fixed Footprints Versus Adaptive Footprints</title>
  <desc>Two strips crossing from a dense city on the left to sparse countryside on the right, with points and their kernel footprints drawn as circles. Under a fixed bandwidth every circle is the same size: in the city they overlap heavily and blur local detail, and in the countryside they barely touch, leaving isolated spikes. Under an adaptive bandwidth the circles are small in the city and large in the countryside, overlapping to a similar degree everywhere, which gives the surface roughly uniform precision.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Adapt the kernel so every point sees a similar number of neighbours</text>
  <text x="40" y="58" font-size="10" font-weight="700" fill="currentColor">fixed</text>
  <circle cx="110" cy="100" r="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <circle cx="130" cy="92" r="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <circle cx="150" cy="104" r="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <circle cx="170" cy="96" r="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <circle cx="440" cy="100" r="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <circle cx="600" cy="96" r="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <circle cx="720" cy="102" r="32" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <text x="140" y="150" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">city: blurred</text>
  <text x="580" y="150" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">countryside: isolated spikes</text>
  <text x="40" y="186" font-size="10" font-weight="700" fill="currentColor">adaptive</text>
  <circle cx="110" cy="226" r="10" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <circle cx="130" cy="218" r="10" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <circle cx="150" cy="230" r="10" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <circle cx="170" cy="222" r="10" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <circle cx="440" cy="226" r="56" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <circle cx="600" cy="222" r="60" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.1" opacity="0.6"/>
  <text x="140" y="264" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">city: detail kept</text>
  <text x="520" y="284" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">countryside: stable</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `scipy` 1.13.1
- Case and control coordinates in a projected metric coordinate reference system
- A global bandwidth from [Choosing a Kernel Bandwidth for Case Density Maps](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/kernel-density-and-relative-risk-surfaces/choosing-a-kernel-bandwidth-for-case-density-maps/)
- Lower and upper bounds for per-point bandwidths — the lower at least the geocode positional error

## Step-by-Step Solution

Estimate a pilot density on the pooled points, derive per-point bandwidths by the inverse-square-root rule, clip them to the bounds, and evaluate both densities with those same bandwidths.

```python
# Abramson adaptive kernel density shared by cases and controls.
# Pinned: numpy==1.26.4, scipy==1.13.1
import logging

import numpy as np
from scipy.spatial import cKDTree

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("kde.adaptive")


def fixed_kde_at(points: np.ndarray, at: np.ndarray, h: float) -> np.ndarray:
    tree = cKDTree(points)
    out = np.zeros(len(at))
    for i, idx in enumerate(tree.query_ball_point(at, 4 * h)):
        if idx:
            d2 = ((points[idx] - at[i]) ** 2).sum(1)
            out[i] = np.exp(-d2 / (2 * h * h)).sum()
    return out / (len(points) * 2 * np.pi * h * h)


def abramson_bandwidths(pooled: np.ndarray, h0: float, h_min: float, h_max: float,
                        pilot_factor: float = 1.5) -> np.ndarray:
    """h_i = h0 * (pilot(x_i) / geometric_mean(pilot)) ** -0.5, clipped."""
    pilot = fixed_kde_at(pooled, pooled, h0 * pilot_factor)   # generous pilot
    pilot = np.maximum(pilot, pilot[pilot > 0].min())
    gmean = np.exp(np.mean(np.log(pilot)))
    h = h0 * (pilot / gmean) ** -0.5
    clipped_lo = int((h < h_min).sum())
    clipped_hi = int((h > h_max).sum())
    h = np.clip(h, h_min, h_max)
    log.info("adaptive bandwidths: median %.0f m, range %.0f-%.0f m, clipped low=%d high=%d",
             np.median(h), h.min(), h.max(), clipped_lo, clipped_hi)
    return h


def adaptive_kde(points: np.ndarray, h_points: np.ndarray, grid: np.ndarray) -> np.ndarray:
    """Sample-point adaptive estimator: each point carries its own bandwidth."""
    dens = np.zeros(len(grid))
    tree = cKDTree(grid)
    for p, h in zip(points, h_points):
        idx = tree.query_ball_point(p, 4 * h)
        if idx:
            d2 = ((grid[idx] - p) ** 2).sum(1)
            dens[idx] += np.exp(-d2 / (2 * h * h)) / (2 * np.pi * h * h)
    return dens / len(points)


def adaptive_log_rr(cases, controls, grid, h0, h_min, h_max):
    pooled = np.vstack([cases, controls])
    h_all = abramson_bandwidths(pooled, h0, h_min, h_max)
    h_cases, h_ctrl = h_all[:len(cases)], h_all[len(cases):]
    f = adaptive_kde(cases, h_cases, grid)
    g = adaptive_kde(controls, h_ctrl, grid)
    rho = np.log(np.maximum(f, 1e-300)) - np.log(np.maximum(g, 1e-300))
    return rho, h_all
```

Deriving the bandwidths from the pooled points is what keeps the ratio honest. If cases and controls each derived their own adaptive bandwidths, a region where cases happen to be denser than controls would give cases smaller bandwidths there, sharpening their density relative to the controls' and producing an apparent excess from the adaptation alone. One pooled pilot gives both densities identical smoothing at every location.

The clipping bounds are not optional refinements. Without a lower bound, points in the densest cluster receive bandwidths below the geocode positional error and the surface resolves noise; without an upper bound, the most isolated rural points receive bandwidths of tens of kilometres and smear a single case across a county.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Per-point bandwidth against pilot density, with the inverse square root curve clipped at lower and upper bounds" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>The Adaptation Rule and Its Bounds</title>
  <desc>Per-point bandwidth plotted against pilot density on logarithmic axes. The inverse square root rule is a straight descending line. A horizontal cap at the upper bound flattens it at low pilot densities, preventing isolated rural points from receiving enormous bandwidths. A horizontal floor at the lower bound flattens it at high densities, preventing points in the densest cluster from receiving bandwidths below the geocode positional error. The counts of points clipped at each bound are reported.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The rule is a line; the bounds keep its ends sensible</text>
  <line x1="90" y1="230" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="230" x2="650" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M90,60 L220,60 L520,196 L645,196" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <path d="M90,2 L220,60" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.4" stroke-dasharray="4 3"/>
  <path d="M520,196 L645,252" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.4" stroke-dasharray="4 3"/>
  <text x="150" y="52" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">upper bound</text>
  <text x="590" y="188" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">lower bound</text>
  <text x="370" y="118" font-size="9.5" font-weight="700" fill="currentColor">h ∝ pilot^-1/2</text>
  <text x="120" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">rural</text>
  <text x="620" y="248" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">urban core</text>
  <text x="370" y="268" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">pilot density at the point</text>
  <text x="74" y="140" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 74 140)">bandwidth</text>
</svg>

## Validation & Edge Cases

**Pilot too narrow.** A pilot estimated with a small bandwidth is noisy, and its noise propagates into the adaptive bandwidths, producing a surface with more texture than the data support. Use a pilot bandwidth somewhat larger than the global one.

**Many points clipped.** If a large share of points hits either bound, the bounds rather than the data are shaping the surface. Revisit the global bandwidth or the bounds, and report the clipped counts.

**Edge correction with variable bandwidths.** The uniform edge correction from the parent guide assumes one bandwidth. With adaptive bandwidths, each point's kernel extends a different distance outside the region; compute the correction per point rather than per grid cell.

**Testing with relabelling.** Monte Carlo relabelling must keep the pooled adaptive bandwidths attached to locations, not to labels. Relabel which points are cases while each point keeps its bandwidth, so the null distribution reflects only the labelling.

**Adaptive versus fixed as a sensitivity check.** The adaptive surface should not be the only one
examined. Estimate the fixed-bandwidth surface at the global bandwidth as well, and compare their
tolerance contours. A contour that appears under both is robust to the smoothing scheme; a contour
that appears only under adaptive smoothing is usually a small dense cluster the fixed kernel blurred,
which may be real, and should be examined with the case count inside it before it is reported.

**Computational cost.** The sample-point estimator evaluates each point's kernel over the grid within
four of its own bandwidths, so large rural bandwidths touch many grid cells. For state-wide grids,
evaluate on a coarser grid in low-density regions, or tile the computation, rather than letting a few
isolated points dominate runtime.

**Controls much denser than cases.** With four controls per case the pooled pilot is driven mostly by
controls, which is appropriate — it represents the population — but means case clusters that are
dense only in cases do not shrink their own bandwidths. That is the intended behaviour: adaptation
should follow the population at risk, not the outcome.

**Communicating variable smoothing.** A reader assumes a map is equally smooth everywhere. State that smoothing varies with population density, and consider showing the bandwidth surface beside the risk surface.

```text
INFO kde.adaptive adaptive bandwidths: median 1180 m, range 350-6000 m, clipped low=214 high=37
```

The clipped counts in that line are worth reading as a pair. Many points at the lower bound is expected in a dense city and usually fine. Many points at the upper bound means the rural cases are so sparse that even a six-kilometre kernel isolates them, and the rural part of the surface should be presented with that caveat or not at all.

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A risk surface shown beside its bandwidth surface so readers can see where smoothing varies" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Show the Bandwidth Beside the Risk</title>
  <desc>Two maps of the same study area side by side. The left shows the adaptive log relative risk with a tolerance contour in the city. The right shows the bandwidth used at each location, small in the city and large in the countryside. Read together, they tell a viewer that the city contour is resolved at neighbourhood scale while any rural pattern is resolved only at several kilometres, which prevents over-reading rural detail that the smoothing cannot support.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Variable smoothing should be visible, not implied</text>
  <rect x="40" y="46" width="310" height="170" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="195" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">log relative risk</text>
  <ellipse cx="160" cy="130" rx="34" ry="24" fill="currentColor" fill-opacity="0.24"/>
  <ellipse cx="160" cy="130" rx="34" ry="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="4 3"/>
  <text x="195" y="200" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">contour in the city</text>
  <rect x="390" y="46" width="310" height="170" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="545" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">bandwidth used</text>
  <rect x="400" y="80" width="100" height="120" fill="currentColor" fill-opacity="0.08"/>
  <rect x="500" y="80" width="190" height="120" fill="currentColor" fill-opacity="0.3"/>
  <text x="450" y="144" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">~400 m</text>
  <text x="595" y="144" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">~5 km</text>
  <text x="545" y="200" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">fine in city, coarse outside</text>
  <text x="370" y="244" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">publish the pair so rural detail is not over-read</text>
</svg>

## Compliance Notes

Record the global bandwidth and how it was selected, the pilot bandwidth factor, the lower and upper bounds with their justification, the counts of points clipped at each bound, the edge-correction method, and confirmation that cases and controls shared one pooled adaptive scheme.

Adaptive kernels raise a specific disclosure point: bandwidths shrink where points are dense, and in a small cluster of cases the lower bound — not the global bandwidth — sets how precisely those cases can be located from the surface. The disclosure review should evaluate the published surface at the lower bound, since that is where it is most revealing.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Estimate an Adaptive Bandwidth Kernel Density for Uneven Populations",
  "description": "Derive per-point bandwidths from a generous pooled pilot density with the inverse square root rule, clip them to justified bounds, and use one adaptive scheme for both cases and controls.",
  "step": [
    { "@type": "HowToStep", "name": "Choose a global bandwidth", "text": "Select a global bandwidth by a documented method as the scale around which per-point bandwidths adapt." },
    { "@type": "HowToStep", "name": "Estimate a pooled pilot", "text": "Compute a fixed-bandwidth pilot density on the pooled case and control points with a deliberately generous bandwidth." },
    { "@type": "HowToStep", "name": "Derive per-point bandwidths", "text": "Set each point's bandwidth to the global bandwidth times the pilot density ratio to its geometric mean raised to minus one half." },
    { "@type": "HowToStep", "name": "Clip to bounds", "text": "Bound bandwidths below by the geocode positional error and above by a sensible maximum, reporting how many points were clipped." },
    { "@type": "HowToStep", "name": "Share the scheme", "text": "Evaluate case and control densities with the same pooled per-point bandwidths so the ratio reflects risk rather than adaptation." },
    { "@type": "HowToStep", "name": "Show the smoothing", "text": "Publish the bandwidth surface beside the risk surface and evaluate disclosure at the lower bound." }
  ]
}
</script>

## Related Topics

- [Kernel Density & Spatial Relative Risk Surfaces](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/kernel-density-and-relative-risk-surfaces/) — the parent guide and the fixed-bandwidth estimator.
- [Choosing a Kernel Bandwidth for Case Density Maps](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/kernel-density-and-relative-risk-surfaces/choosing-a-kernel-bandwidth-for-case-density-maps/) — selecting the global bandwidth the adaptation scales.
- [Choosing Adaptive vs Fixed GWR Bandwidth](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/choosing-adaptive-vs-fixed-gwr-bandwidth/) — the same trade-off in local regression.
