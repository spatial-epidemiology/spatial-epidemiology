---
title: "Using the Cross-K Function for Case-Control Data"
description: "Comparing case and control point patterns separates disease clustering from the clustering of population itself. Computing the K-function difference and cross-K for geocoded case-control data, building random-labelling envelopes, and reading the result at each distance."
slug: "using-the-cross-k-function-for-case-control-data"
type: "howto"
breadcrumb: "Cross-K for Case-Control Data"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Using the Cross-K Function for Case-Control Data

This guide, part of [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/), covers the version of Ripley's K that actually answers an epidemiological question: are cases more clustered than the population they come from?

## Problem Context & Constraints

A univariate K-function applied to geocoded cases almost always shows strong clustering. That result is nearly worthless, because people cluster: they live in towns, along roads, in apartment blocks. Cases inherit that clustering from the population whether or not disease risk varies in space. The comparison of cases against complete spatial randomness asks the wrong question.

Case-control point data fix the reference. **Controls** — people without the disease, sampled from the same population, or a proxy such as births, residential addresses or cases of an unrelated condition — show how the population is distributed. Two related tools then compare the patterns. The **K-function difference**, D(r) = K_cases(r) − K_controls(r), asks whether cases are more clustered at distance r than controls are. The **cross-K function**, K_cc(r), counts controls within distance r of each case and asks whether cases and controls are more or less mixed than chance predicts.

Inference relies on **random labelling**. Under the null hypothesis that disease risk does not vary in space, the case and control labels are exchangeable: any point is equally likely to be a case. Permuting labels across the fixed set of locations and recomputing D(r) gives a simulation envelope that already accounts for the clustering of population — the property that makes this approach sound where comparison with complete spatial randomness is not.

<svg viewBox="0 0 780 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cases compared with complete spatial randomness versus cases compared with controls" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>The Right Reference Pattern</title>
  <desc>Two panels. On the left, cases are compared with complete spatial randomness: cases cluster in two towns and the test reports strong clustering, but the controls, shown faintly, cluster in exactly the same towns, so the result only reflects where people live. On the right, cases are compared with controls: in one town cases are concentrated in a small neighbourhood relative to controls, and only that relative excess is reported as clustering.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Clustering relative to what?</text>
  <rect x="30" y="46" width="340" height="190" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="200" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Cases vs randomness</text>
  <circle cx="120" cy="130" r="40" fill="currentColor" fill-opacity="0.07"/>
  <circle cx="280" cy="160" r="40" fill="currentColor" fill-opacity="0.07"/>
  <circle cx="110" cy="122" r="3.5" fill="currentColor"/>
  <circle cx="130" cy="138" r="3.5" fill="currentColor"/>
  <circle cx="118" cy="146" r="3.5" fill="currentColor"/>
  <circle cx="272" cy="152" r="3.5" fill="currentColor"/>
  <circle cx="290" cy="168" r="3.5" fill="currentColor"/>
  <circle cx="284" cy="150" r="3.5" fill="currentColor"/>
  <text x="200" y="222" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">"clustered" — because people are</text>
  <rect x="410" y="46" width="340" height="190" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="580" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Cases vs controls</text>
  <circle cx="500" cy="130" r="40" fill="currentColor" fill-opacity="0.07"/>
  <circle cx="660" cy="160" r="40" fill="currentColor" fill-opacity="0.07"/>
  <circle cx="480" cy="116" r="3" fill="none" stroke="currentColor" stroke-width="1.2"/>
  <circle cx="520" cy="146" r="3" fill="none" stroke="currentColor" stroke-width="1.2"/>
  <circle cx="486" cy="150" r="3" fill="none" stroke="currentColor" stroke-width="1.2"/>
  <circle cx="512" cy="112" r="3.5" fill="currentColor"/>
  <circle cx="518" cy="120" r="3.5" fill="currentColor"/>
  <circle cx="508" cy="124" r="3.5" fill="currentColor"/>
  <circle cx="650" cy="150" r="3" fill="none" stroke="currentColor" stroke-width="1.2"/>
  <circle cx="672" cy="172" r="3.5" fill="currentColor"/>
  <circle cx="668" cy="146" r="3" fill="none" stroke="currentColor" stroke-width="1.2"/>
  <text x="580" y="222" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">excess only where cases outpace controls</text>
  <text x="390" y="270" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">filled points are cases, open points are controls</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `scipy` 1.13.1, `geopandas` 0.14.4, `shapely` 2.0.4
- Geocoded cases and controls in a projected metric coordinate reference system, with a label column
- A study-region polygon for edge correction
- A control selection design documented well enough to say what population the controls represent
- Familiarity with univariate K and edge correction from [Edge Correction Choices for County Boundaries](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/edge-correction-choices-for-county-boundaries/)

## Step-by-Step Solution

Compute K for cases and controls with the same edge correction, take the difference, then permute labels to build a pointwise envelope and a global test that does not depend on picking one distance after looking.

```python
# K-function difference and cross-K with random-labelling envelopes.
# Pinned: numpy==1.26.4, scipy==1.13.1, geopandas==0.14.4, shapely==2.0.4
import logging

import numpy as np
import geopandas as gpd
from scipy.spatial import cKDTree
from shapely.geometry import Point

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("crossk")

SEED = 20260918


def border_weights(xy: np.ndarray, region, r: np.ndarray) -> np.ndarray:
    """Border-method edge correction: a point counts at distance r only if it is
    at least r from the region boundary. Returns an (n, len(r)) mask."""
    boundary = region.boundary
    d_edge = np.array([boundary.distance(Point(p)) for p in xy])
    return d_edge[:, None] >= r[None, :]


def k_hat(from_xy, to_xy, region, r, same: bool, d_edge_mask) -> np.ndarray:
    """K estimate from `from` points to `to` points, border-corrected."""
    area = region.area
    tree = cKDTree(to_xy)
    k = np.zeros(len(r))
    for j, rr in enumerate(r):
        keep = d_edge_mask[:, j]
        if not keep.any():
            k[j] = np.nan
            continue
        counts = np.array([len(tree.query_ball_point(p, rr)) for p in from_xy[keep]])
        if same:
            counts = counts - 1                      # exclude the point itself
        lam_to = len(to_xy) / area
        k[j] = counts.mean() / lam_to
    return k


def k_difference(xy, is_case, region, r):
    mask = border_weights(xy, region, r)
    c, n = xy[is_case], xy[~is_case]
    kc = k_hat(c, c, region, r, True, mask[is_case])
    kn = k_hat(n, n, region, r, True, mask[~is_case])
    return kc - kn


def random_labelling(xy, is_case, region, r, n_sim: int = 199, seed: int = SEED):
    rng = np.random.default_rng(seed)
    observed = k_difference(xy, is_case, region, r)
    sims = np.empty((n_sim, len(r)))
    for s in range(n_sim):
        sims[s] = k_difference(xy, rng.permutation(is_case), region, r)

    # Global test: standardised squared deviation summed over distances.
    sd = sims.std(axis=0, ddof=1)
    sd[sd == 0] = np.nan
    stat = lambda d: np.nansum((d / sd) ** 2)
    obs_stat = stat(observed)
    sim_stats = np.array([stat(s) for s in sims])
    p_global = (1 + (sim_stats >= obs_stat).sum()) / (n_sim + 1)

    lo, hi = np.nanpercentile(sims, [2.5, 97.5], axis=0)
    log.info("n_cases=%d n_controls=%d sims=%d global p=%.3f",
             int(is_case.sum()), int((~is_case).sum()), n_sim, p_global)
    return observed, lo, hi, p_global
```

The global test matters. A pointwise envelope evaluated at 30 distances will be crossed somewhere by chance far more often than 5 percent of the time. The standardised squared-deviation statistic summarises the whole curve in one number, tested against the same permutations, so the headline answer — are cases clustered relative to controls at all? — has a valid p-value. The pointwise envelope then shows at which distances the departure occurs.

Cross-K follows the same pattern with `k_hat(cases, controls, ...)`. A cross-K below its random-labelling envelope means cases have fewer controls nearby than expected — they are segregated from the control population — which is another way of expressing case clustering relative to population. For most surveillance questions, D(r) is easier to explain, and cross-K is a useful confirmation. When the two disagree — D(r) positive while cross-K sits inside its envelope — the usual cause is a small number of tight case groups too few to shift how cases mix with controls overall; look at those groups directly.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="K-function difference with random-labelling envelope, rising above the envelope at short distances" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Reading D(r) Against Its Envelope</title>
  <desc>A plot of the K-function difference against distance. A shaded envelope from random labelling surrounds zero, widening with distance. The observed curve rises above the envelope between about two hundred metres and one point five kilometres, showing cases are more clustered than controls at those distances, and returns inside the envelope at longer distances. A note records the global test p-value, which confirms the departure is not a chance crossing at one distance.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Case clustering beyond population clustering</text>
  <line x1="80" y1="230" x2="680" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="50" x2="80" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="160" x2="680" y2="160" stroke="currentColor" stroke-width="1" stroke-dasharray="3 4" opacity="0.6"/>
  <text x="86" y="154" font-size="9" fill="currentColor" opacity="0.8">D(r) = 0</text>
  <path d="M80,158 C200,150 400,138 680,120 L680,200 C400,182 200,170 80,162 Z" fill="currentColor" fill-opacity="0.12"/>
  <path d="M80,160 C120,140 160,92 220,82 C300,76 360,100 420,130 C500,158 600,160 680,158" fill="none" stroke="currentColor" stroke-width="2.4"/>
  <text x="228" y="72" font-size="9.5" font-weight="700" fill="currentColor">above envelope: 0.2–1.5 km</text>
  <text x="380" y="256" text-anchor="middle" font-size="9.5" fill="currentColor">distance r</text>
  <text x="676" y="94" text-anchor="end" font-size="9.5" fill="currentColor">global p = 0.006</text>
  <text x="380" y="274" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">shaded band: 95% pointwise envelope from 199 random labellings</text>
</svg>

## Validation & Edge Cases

**Controls that do not represent the population at risk.** The whole method rests on controls being a fair sample of where the population lives. Controls drawn from one hospital's patients over-represent its catchment; birth records under-represent older adults. A mismatched control pattern produces spurious D(r) departures in either direction. Document the control frame and check it against census population by tract before interpreting.

**Unequal case and control counts.** D(r) is valid with different numbers of cases and controls, but precision depends on the smaller group. A study with 40 cases and 4,000 controls has a narrow control K and a noisy case K. Report both counts, and prefer a control-to-case ratio of 2 to 5 unless controls are cheap and the analysis is dominated by the case count anyway.

**Duplicate locations.** Geocoding to parcel or address-point centroids can put several people at the same coordinates — apartment buildings, care homes. Identical points inflate K at distance zero. Keep duplicates, since they are real co-location, but check whether one address dominates; an outbreak in a single care home is better handled as an institutional investigation than as spatial clustering.

**Distance range.** Evaluate r only up to about a quarter of the shorter side of the study region. Beyond that, border correction discards most points and the estimate becomes unstable.

**Masked coordinates.** If locations were geomasked before analysis, the displacement blurs short-distance structure; clustering below the masking radius cannot be detected. State the masking distance and interpret D(r) only above it.

**Inhomogeneous risk versus interaction.** A positive D(r) says cases are more clustered than controls; it does not say whether that is because risk varies smoothly in space or because cases cause cases. Distinguishing the two needs a model — an inhomogeneous K with a fitted risk surface, or a space-time analysis.

**Too few permutations near the envelope edge.** With 199 permutations the envelope edges are set by the fifth-highest and fifth-lowest simulated values, which move noticeably between runs. For a result near the edge, rerun with 999 permutations before reporting, and fix the seed so the reported envelope is reproducible.

```text
INFO crossk n_cases=212 n_controls=636 sims=199 global p=0.006
INFO crossk D(r) above envelope for r in [200, 1500] m; max at r=600 m
```

<svg viewBox="0 0 740 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pipeline for case-control K analysis from points to reported result" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Case-Control K in Four Steps</title>
  <desc>Four boxes in sequence. Check controls compares the control frame with census population. Compute D of r estimates the case and control K-functions with the same border correction and takes the difference. Random labelling permutes labels to build a pointwise envelope and a global test. Report states the global p-value, the distance range above the envelope, and the control frame used.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">From points to a defensible result</text>
  <rect x="24" y="60" width="160" height="110" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="104" y="88" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Check controls</text>
  <text x="104" y="116" text-anchor="middle" font-size="9.5" fill="currentColor">vs census population</text>
  <line x1="184" y1="115" x2="204" y2="115" stroke="currentColor" stroke-width="1.5"/>
  <rect x="204" y="60" width="160" height="110" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="284" y="88" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Compute D(r)</text>
  <text x="284" y="116" text-anchor="middle" font-size="9.5" fill="currentColor">same edge correction</text>
  <line x1="364" y1="115" x2="384" y2="115" stroke="currentColor" stroke-width="1.5"/>
  <rect x="384" y="60" width="160" height="110" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="464" y="88" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Random labelling</text>
  <text x="464" y="116" text-anchor="middle" font-size="9.5" fill="currentColor">envelope + global test</text>
  <line x1="544" y1="115" x2="564" y2="115" stroke="currentColor" stroke-width="1.5"/>
  <rect x="564" y="60" width="152" height="110" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/>
  <text x="640" y="88" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Report</text>
  <text x="640" y="116" text-anchor="middle" font-size="9.5" fill="currentColor">p, distance range</text>
  <text x="640" y="134" text-anchor="middle" font-size="9.5" fill="currentColor">control frame</text>
  <text x="370" y="212" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">the control frame is part of the result, not a footnote</text>
</svg>

## Compliance Notes

Record the control selection design, case and control counts, the coordinate reference system, the edge correction, the distance grid, the number of permutations and seed, the global p-value, and any geomasking applied before analysis.

Case-control point data are among the most sensitive data a health department holds: each point is a person's home linked to a diagnosis. Run the analysis inside the secure environment, publish only the D(r) curve, envelope and summary statistics — never point maps — and check that the distance grid's shortest values do not, in combination with small counts, reveal individual locations.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Use the K-Function Difference and Cross-K for Case-Control Point Data",
  "description": "Compare case and control point patterns with the K-function difference and cross-K, using random-labelling envelopes and a global test.",
  "step": [
    { "@type": "HowToStep", "name": "Check the control frame", "text": "Confirm controls represent the population at risk by comparing them with census population by tract." },
    { "@type": "HowToStep", "name": "Estimate K for each group", "text": "Compute case and control K-functions with the same border edge correction over a sensible distance grid." },
    { "@type": "HowToStep", "name": "Take the difference", "text": "Compute D(r) as case K minus control K, and cross-K from cases to controls as confirmation." },
    { "@type": "HowToStep", "name": "Permute labels", "text": "Randomly relabel cases and controls on the fixed locations to build a pointwise envelope and a global deviation test." },
    { "@type": "HowToStep", "name": "Report distances and p-value", "text": "State the global p-value, the distance range above the envelope, and limits from masking or distance range." }
  ]
}
</script>

## Related Topics

- [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/) — the parent guide.
- [Implementing Ripley's K-Function in Python for Vector-Borne Diseases](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/implementing-ripleys-k-function-in-python-for-vector-borne-diseases/) — the univariate foundation.
- [Estimating a Spatial Relative Risk Surface](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/kernel-density-and-relative-risk-surfaces/estimating-a-spatial-relative-risk-surface/) — mapping where the case excess is, from the same case-control data.
