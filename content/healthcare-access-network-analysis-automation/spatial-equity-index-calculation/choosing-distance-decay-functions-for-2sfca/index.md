---
title: "Choosing Distance-Decay Functions for 2SFCA"
description: "Pick and tune the distance-decay function behind an E2SFCA accessibility score in Python — implement Gaussian, gravity, and piecewise decay, sweep parameters, and quantify rank stability of the most-underserved units."
slug: "choosing-distance-decay-functions-for-2sfca"
type: "article"
breadcrumb: "Distance-Decay for 2SFCA"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
---
# Choosing Distance-Decay Functions for 2SFCA

The enhanced two-step floating catchment area score computed in the [spatial equity index calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) section is acutely sensitive to the distance-decay function and its parameters, so the wrong decay can manufacture or hide access deserts. This guide implements Gaussian, gravity, and piecewise decay in Python, sweeps the accessibility index across them, and quantifies how stably the most-underserved units keep their rank.

## Problem Context & Constraints

The E2SFCA accessibility score weights each reachable facility by a decay function of travel cost: a clinic across the street counts more than one at the edge of the catchment. That weighting is not a cosmetic refinement — it is the mechanism that turns a binary "reachable within the threshold" into a graded accessibility surface. Because the same decay kernel discounts competitors in the supply step and facilities in the demand step, its shape propagates into every score twice. A decay that falls off too slowly flattens the surface and washes out genuine disparities; one that falls off too sharply concentrates all the weight on the nearest facility and can invent a desert wherever the closest clinic is just past a threshold.

The step-by-step mechanics of the two floating catchments — how supply-to-demand ratios are built and summed back onto residents — are derived in [calculating the two-step floating catchment area index](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/calculating-the-two-step-floating-catchment-area-index/); this page holds those mechanics fixed and varies only the decay function inside them. The problem is that practitioners routinely pick a decay family by convention — Gaussian because a paper used it, a step function because it is simple — and then report a single accessibility ranking as if it were the decay-independent truth. It is not. Two defensible decay choices can disagree about which tract is the most underserved, and if an allocation decision rides on that ranking, the choice of function is a policy decision disguised as a technical default.

Three constraints frame a disciplined approach.

- **The decay family must match care-seeking behavior for the service.** Emergency care is near-binary inside a response-time guarantee (a piecewise cliff); routine primary care declines smoothly with travel (Gaussian); specialty referral tolerates long trips with a heavy tail (gravity/power). Picking a family that contradicts observed behavior biases every score.
- **Parameters must be justified, not defaulted.** A Gaussian bandwidth set to half the catchment threshold is a convenience, not a calibration. The parameter that controls how fast access falls off should track the travel cost at which care-seeking is actually observed to drop.
- **Sensitivity must be reported, not assumed away.** Because the score has no analytic standard error, defensibility comes from showing how the ranking of underserved units holds up across plausible decay choices — not from asserting one is correct.

The three decay families weight travel cost very differently across the catchment, which is exactly why the resulting accessibility ranking can shift:

<svg viewBox="0 0 720 340" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Distance-decay weight curves versus travel time for three function families: a piecewise step, a Gaussian, and a gravity power-law, all falling from a weight of one at zero travel time toward zero at the catchment threshold" style="width:100%;max-width:720px;display:block;margin:1.5rem auto">
  <title>Distance-Decay Weight Curves by Function Family</title>
  <desc>A line chart. The horizontal axis is travel time from zero to the catchment threshold d-zero; the vertical axis is the decay weight W from zero to one. Three curves start near weight one at zero travel time. The piecewise step holds near one then drops in stages to zero at the threshold. The Gaussian falls slowly at first then steeply through the middle distances. The gravity power-law drops sharply near the origin then keeps a long thin tail toward the threshold. The three curves cross, showing they rank mid-distance facilities differently.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="dd-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <!-- axes -->
  <line x1="70" y1="272" x2="70" y2="40" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#dd-arr)"/>
  <line x1="70" y1="272" x2="660" y2="272" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#dd-arr)"/>
  <text x="34" y="58" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.75">W=1</text>
  <text x="40" y="270" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.75">W=0</text>
  <text x="30" y="160" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" transform="rotate(-90 30 160)">decay weight</text>
  <text x="360" y="298" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">travel time</text>
  <text x="646" y="290" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.75">d&#8320;</text>
  <!-- gridline at W=1 -->
  <line x1="70" y1="52" x2="640" y2="52" stroke="currentColor" stroke-width="1" opacity="0.18" stroke-dasharray="4 4"/>
  <!-- piecewise step curve -->
  <path d="M70,54 L210,54 L210,110 L350,110 L350,180 L490,180 L490,250 L640,250 L640,272" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="150" y="46" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">piecewise</text>
  <!-- gaussian curve -->
  <path d="M70,56 C170,60 240,74 320,150 C380,206 430,244 540,262 C580,268 610,270 640,271" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="7 4" opacity="0.7"/>
  <text x="352" y="128" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">Gaussian</text>
  <!-- gravity power-law curve -->
  <path d="M70,58 C96,120 120,180 170,214 C240,258 360,266 500,269 C560,270 610,271 640,271" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 4" opacity="0.7"/>
  <text x="196" y="200" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">gravity</text>
  <text x="360" y="326" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.65">The families weight mid-distance facilities differently, so the underserved ranking can depend on which is chosen</text>
</svg>

The choice is invisible in the final map and decisive in the ranking, because the three families
disagree most in exactly the middle distances where most of the population sits:

<svg viewBox="0 0 660 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Share of the population living at each travel time, overlaid with the range of decay weights the three function families assign there" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>The Functions Disagree Where the People Are</title>
  <desc>A histogram of the share of the study population living at each travel time from its nearest clinic, peaking between ten and twenty minutes. Overlaid is a shaded band showing the spread between the highest and lowest decay weight the three function families assign at each travel time. The band is widest between eight and twenty-two minutes, which is exactly where the population histogram is tallest, so the choice of function has its largest effect on the largest group.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The functions disagree most where most people live</text>
  <line x1="70" y1="234" x2="70" y2="52" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="70" y1="234" x2="626" y2="234" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <rect x="88" y="206" width="42" height="28" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.9" opacity="0.55"/>
  <rect x="134" y="166" width="42" height="68" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.9" opacity="0.55"/>
  <rect x="180" y="112" width="42" height="122" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.9" opacity="0.55"/>
  <rect x="226" y="90" width="42" height="144" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.9" opacity="0.55"/>
  <rect x="272" y="104" width="42" height="130" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.9" opacity="0.55"/>
  <rect x="318" y="140" width="42" height="94" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.9" opacity="0.55"/>
  <rect x="364" y="178" width="42" height="56" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.9" opacity="0.55"/>
  <rect x="410" y="202" width="42" height="32" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.9" opacity="0.55"/>
  <rect x="456" y="216" width="42" height="18" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.9" opacity="0.55"/>
  <rect x="502" y="224" width="42" height="10" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.9" opacity="0.55"/>
  <rect x="548" y="228" width="42" height="6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.9" opacity="0.55"/>
  <path d="M88,70 L134,72 L180,66 L226,62 L272,64 L318,72 L364,86 L410,104 L456,124 L502,146 L548,164 L590,176 L590,196 L548,190 L502,180 L456,168 L410,156 L364,142 L318,124 L272,102 L226,94 L180,96 L134,102 L88,98 Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.3" opacity="0.75"/>
  <text x="250" y="52" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">spread between the three decay functions</text>
  <text x="88" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">5</text>
  <text x="226" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">15</text>
  <text x="364" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">25</text>
  <text x="502" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">35</text>
  <text x="330" y="270" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">travel time to nearest clinic (min) &#183; bars = share of population</text>
  <text x="330" y="292" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">A function chosen for mathematical convenience is a policy applied to two thirds of the county</text>
</svg>

## Prerequisites

Pin the stack so the sweep is reproducible:

- `python` 3.11
- `numpy` 1.26.4
- `geopandas` 0.14.4 for the population and score layers
- `scipy` 1.13.1 for the rank-correlation diagnostic

Input state assumed by the code below:

- **A travel-cost vector or matrix** in consistent units (minutes) between population units and facilities, from an upstream routed matrix or [drive-time isochrone generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/).
- **Supply and demand attributes** already harmonized to one projected CRS, as the parent section requires.
- **A catchment threshold** $d_0$ in the same units, beyond which the weight is zero.

## Step-by-Step Solution

Implement the three decay families as pure functions of travel cost $d$ so they are interchangeable inside the E2SFCA machinery. The Gaussian weight uses a bandwidth $\beta$ that controls how fast access falls off:

$$ W_{\text{gauss}}(d) = \exp\!\left(-\frac{d^{2}}{2\beta^{2}}\right), \qquad d \le d_0 $$

The gravity (power-law) weight uses a friction exponent $\gamma$ and keeps a heavy tail for long trips:

$$ W_{\text{grav}}(d) = d^{-\gamma}, \qquad d \ge d_{\min}, \; d \le d_0 $$

where $d_{\min}$ is a small floor that prevents the weight from diverging as $d \to 0$. The piecewise weight assigns a constant within each of several travel-time bands, encoding a stepped guarantee.

```python
# python 3.11
# numpy==1.26.4  scipy==1.13.1
import logging
import numpy as np

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("decay")

def gaussian_decay(d, d0, beta):
    """Smooth decay for routine care; beta sets how fast access falls off (minutes)."""
    w = np.exp(-(d ** 2) / (2.0 * beta ** 2))
    return np.where(d <= d0, w, 0.0)          # hard zero beyond the catchment

def gravity_decay(d, d0, gamma, d_min=1.0):
    """Heavy-tailed decay for specialty referral; d_min floors the singularity at d->0."""
    dd = np.clip(d, d_min, None)
    w = dd ** (-gamma)
    return np.where(d <= d0, w / w.max(), 0.0)   # normalize peak to 1 for comparability

def piecewise_decay(d, bands=((10, 1.0), (20, 0.68), (30, 0.22))):
    """Stepped guarantee: constant weight inside each travel-time band, else 0."""
    w = np.zeros_like(np.asarray(d, dtype=float))
    prev = 0.0
    for upper, weight in bands:
        w = np.where((d > prev) & (d <= upper), weight, w)
        prev = upper
    return w
```

With interchangeable decay functions, the sensitivity sweep runs the accessibility index once per decay configuration and stacks the results. The E2SFCA scoring itself is unchanged from the parent section; only the `decay_fn` argument varies.

```python
def sweep_decay(compute_index, pop_gdf, fac_gdf, configs):
    """
    compute_index(pop_gdf, fac_gdf, decay_fn) -> np.ndarray of per-unit accessibility.
    configs: list of (label, decay_fn). Returns (labels, score_stack) with stack
    shape (n_configs, n_units), rows in the order of `configs`.
    """
    labels, rows = [], []
    for label, decay_fn in configs:
        scores = compute_index(pop_gdf, fac_gdf, decay_fn=decay_fn)
        labels.append(label)
        rows.append(scores)
        log.info("swept decay=%s min=%.4f median=%.4f", label,
                 float(np.nanmin(scores)), float(np.nanmedian(scores)))
    return labels, np.vstack(rows)
```

## Validation & Edge Cases

A decay choice is only defensible if you can show what it does and does not change. Three diagnostics do that.

**1. Rank correlation across decay choices.** The operational question is rarely the absolute score — it is *which units are worst off*. Compute Spearman's rank correlation between every pair of decay configurations; a high correlation means the ranking is robust to the decay choice, a low one means the ranking is decay-driven and any allocation must acknowledge that:

```python
from scipy.stats import spearmanr

def rank_stability(labels, score_stack):
    """Pairwise Spearman rho between decay configurations. Low rho = fragile ranking."""
    n = len(labels)
    for a in range(n):
        for b in range(a + 1, n):
            rho, _ = spearmanr(score_stack[a], score_stack[b])
            log.info("rank_corr %s vs %s rho=%.3f", labels[a], labels[b], rho)
```

```text
INFO rank_corr gaussian_b8 vs gravity_g1.5 rho=0.71
INFO rank_corr gaussian_b8 vs piecewise    rho=0.94
```

A $\rho$ of 0.71 between Gaussian and gravity is a warning: roughly a third of the ranking reorders, so the most-underserved list is partly an artifact of the decay family.

**2. Rank stability of the most-underserved units specifically.** Aggregate correlation can hide churn at the tail that is exactly what matters. Track how many of the bottom-$k$ units stay in the bottom-$k$ across configurations:

```python
def bottom_k_overlap(score_stack, k=20):
    """Jaccard overlap of the k lowest-scoring units across all decay configs."""
    bottoms = [set(np.argsort(row)[:k]) for row in score_stack]
    common = set.intersection(*bottoms)
    union = set.union(*bottoms)
    log.info("bottom_%d stable=%d/%d jaccard=%.2f", k, len(common), len(union),
             len(common) / len(union))
    return common
```

Only the units in `common` are unambiguously underserved regardless of decay; those are the defensible priorities.

**3. Boundary behavior at $d \to 0$ and $d \to d_0$.** The gravity weight diverges as travel cost approaches zero unless floored, and any family must go cleanly to zero at the threshold rather than leaving a discontinuous crumb of weight just inside it. Assert both:

```python
d = np.array([0.0, 0.5, 15.0, 29.9, 30.0, 30.1])
assert np.all(np.isfinite(gravity_decay(d, d0=30, gamma=1.5))), "gravity must not diverge at d=0"
assert gaussian_decay(np.array([30.1]), d0=30, beta=8)[0] == 0.0, "weight must vanish beyond d0"
```

Because the choice is consequential, treat it the way any other parameter with this much leverage is
treated: fix it in advance, and show the reader what the alternatives would have done.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Rank changes among ten tracts when the decay function is switched, showing several tracts crossing the funding cutoff" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>How Far Tracts Move When Only the Decay Function Changes</title>
  <desc>A slope chart connecting the accessibility rank of ten tracts under a Gaussian decay on the left to their rank under a gravity power-law decay on the right. Most tracts shift by one or two places, but three cross the dashed line marking the cutoff for a shortage designation: two enter it and one leaves. Nothing about the population, the clinics or the road network changed between the two columns.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Three tracts cross the designation cutoff because the function changed</text>
  <text x="180" y="56" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Gaussian decay</text>
  <text x="520" y="56" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">gravity power-law</text>
  <line x1="120" y1="238" x2="580" y2="238" stroke="currentColor" stroke-width="1.4" opacity="0.6" stroke-dasharray="6 4"/>
  <text x="590" y="242" font-size="9" font-weight="700" fill="currentColor" opacity="0.85">cutoff</text>
  <line x1="180" y1="76" x2="520" y2="94" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <line x1="180" y1="94" x2="520" y2="76" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <line x1="180" y1="112" x2="520" y2="130" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <line x1="180" y1="130" x2="520" y2="112" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <line x1="180" y1="148" x2="520" y2="166" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <line x1="180" y1="166" x2="520" y2="148" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <line x1="180" y1="184" x2="520" y2="220" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <line x1="180" y1="202" x2="520" y2="256" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <line x1="180" y1="220" x2="520" y2="184" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <line x1="180" y1="256" x2="520" y2="202" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <circle cx="180" cy="76" r="4" fill="currentColor" opacity="0.7"/><circle cx="180" cy="94" r="4" fill="currentColor" opacity="0.7"/><circle cx="180" cy="112" r="4" fill="currentColor" opacity="0.7"/><circle cx="180" cy="130" r="4" fill="currentColor" opacity="0.7"/><circle cx="180" cy="148" r="4" fill="currentColor" opacity="0.7"/><circle cx="180" cy="166" r="4" fill="currentColor" opacity="0.7"/><circle cx="180" cy="184" r="4" fill="currentColor" opacity="0.7"/><circle cx="180" cy="202" r="5" fill="currentColor" opacity="1"/><circle cx="180" cy="220" r="5" fill="currentColor" opacity="1"/><circle cx="180" cy="256" r="5" fill="currentColor" opacity="1"/>
  <circle cx="520" cy="76" r="4" fill="currentColor" opacity="0.7"/><circle cx="520" cy="94" r="4" fill="currentColor" opacity="0.7"/><circle cx="520" cy="112" r="4" fill="currentColor" opacity="0.7"/><circle cx="520" cy="130" r="4" fill="currentColor" opacity="0.7"/><circle cx="520" cy="148" r="4" fill="currentColor" opacity="0.7"/><circle cx="520" cy="166" r="4" fill="currentColor" opacity="0.7"/><circle cx="520" cy="184" r="5" fill="currentColor" opacity="1"/><circle cx="520" cy="202" r="5" fill="currentColor" opacity="1"/><circle cx="520" cy="220" r="4" fill="currentColor" opacity="0.7"/><circle cx="520" cy="256" r="5" fill="currentColor" opacity="1"/>
  <text x="166" y="206" text-anchor="end" font-size="9" fill="currentColor" opacity="0.8">tract 118</text>
  <text x="166" y="224" text-anchor="end" font-size="9" fill="currentColor" opacity="0.8">tract 204</text>
  <text x="166" y="260" text-anchor="end" font-size="9" fill="currentColor" opacity="0.8">tract 331</text>
  <text x="534" y="188" font-size="9" fill="currentColor" opacity="0.8">now above cutoff</text>
  <text x="534" y="206" font-size="9" fill="currentColor" opacity="0.8">now above cutoff</text>
  <text x="534" y="260" font-size="9" fill="currentColor" opacity="0.8">now below cutoff</text>
  <text x="350" y="288" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Publish the sensitivity alongside the score, so a designation cannot rest on an unstated function</text>
</svg>

## Compliance Notes

Three records make a decay-based accessibility surface defensible:

- **Log the decay family and every parameter.** The chosen family, the Gaussian bandwidth or gravity exponent, the piecewise band edges, and the catchment threshold must all be recorded with the output. Because the decay is effectively a policy choice, an unlogged decay makes the resulting shortage designation impossible to reproduce or contest.
- **Publish the sensitivity result, not just the point estimate.** Persist the pairwise rank correlations and the bottom-$k$ overlap alongside the score. Reporting a single underserved ranking without its rank stability overstates certainty; the overlap set is the honest, decay-robust finding.
- **Deterministic, version-pinned sweep.** Fix the decay configuration list, sort units by stable ID, and record the `numpy` and `scipy` versions, so a reviewer re-running the sweep reproduces the same scores and the same rank-stability numbers for peer review and interagency handoff.

## Related Topics

- [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) — the parent guide that operationalizes the decay-weighted E2SFCA score.
- [Calculating the Two-Step Floating Catchment Area Index](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/calculating-the-two-step-floating-catchment-area-index/) — the two-step mechanics this page holds fixed while varying the decay.
- [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) — produces the travel-cost surface the decay function weights.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose and Tune a Distance-Decay Function for 2SFCA",
  "description": "Implement Gaussian, gravity, and piecewise distance-decay functions for an E2SFCA accessibility index in Python, sweep the index across them, and quantify the rank stability of the most-underserved units.",
  "step": [
    { "@type": "HowToStep", "name": "Implement interchangeable decay families", "text": "Write Gaussian, gravity power-law, and piecewise decay as pure functions of travel cost, each zeroed beyond the catchment threshold and floored to avoid divergence at zero." },
    { "@type": "HowToStep", "name": "Sweep the accessibility index", "text": "Run the E2SFCA scoring once per decay configuration, holding the two-step mechanics fixed and varying only the decay function, then stack the per-unit scores." },
    { "@type": "HowToStep", "name": "Measure rank correlation", "text": "Compute pairwise Spearman rank correlation between decay configurations to see whether the underserved ranking is robust or decay-driven." },
    { "@type": "HowToStep", "name": "Check most-underserved stability", "text": "Track the overlap of the bottom-k lowest-scoring units across configurations, treating only the consistently bottom-ranked units as defensible priorities." },
    { "@type": "HowToStep", "name": "Log decay provenance", "text": "Record the decay family, all parameters, the threshold, the sensitivity results, and pinned library versions so the accessibility surface is reproducible and contestable." }
  ]
}
</script>
