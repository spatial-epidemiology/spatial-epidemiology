---
title: "Edge Correction Choices for County Boundaries"
description: "Which edge correction to use when the study window is an irregular administrative boundary, how the choices differ at long distances, and how to test the decision on your own window."
slug: "edge-correction-choices-for-county-boundaries"
type: "article"
breadcrumb: "Edge Correction Choices"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Edge Correction Choices for County Boundaries

Point-pattern estimators assume the study window contains everything relevant, and a county boundary violates that assumption in a specific, quantifiable way: cases just outside it exist and were never observed. This guide, part of [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/), covers choosing an edge correction for an irregular administrative window and testing the choice.

## Problem Context & Constraints

Three corrections are in common use and they trade bias against variance differently.

**Ripley's isotropic correction** weights each observed pair by the reciprocal of the proportion of the circle through them that lies inside the window. It is nearly unbiased, it is the default in most software, and its variance grows as the correction weights grow — which happens fast for a ragged boundary at long distances.

**Translation correction** weights by the area of overlap between the window and a copy of itself translated by the pair's vector. It is also nearly unbiased and is generally better behaved than isotropic on very irregular windows, at higher computational cost.

**Border (reduced-sample) correction** simply discards, at each distance $d$, every point closer than $d$ to the boundary. It is conceptually the simplest and unarguably unbiased, and it throws away data at a rate that becomes severe at long distances on a compact county.

The constraint that decides between them is the shape of the window relative to the distances being tested. On a compact county tested to a distance small relative to its width, all three agree closely and the choice barely matters. On a long, narrow or ragged county tested to a distance comparable to its width — which is the common case for vector-borne and environmental work — they diverge sharply and border correction may retain almost no points.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Share of points retained by border correction and the correction weight magnitude for isotropic correction, both against distance" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>What Each Correction Costs as Distance Grows</title>
  <desc>Two curves against distance for a typical county window. The share of points retained under border correction falls from one hundred percent at short distances to about twelve percent at five kilometres, so almost the whole sample is discarded. The median isotropic correction weight rises from one to about 2.4 over the same range, meaning observed pairs are being scaled up substantially and the variance of the estimate grows with them. Neither is free; they fail in different directions.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Both corrections degrade with distance, in opposite ways</text>
  <rect x="79" y="52" width="1.6" height="184" fill="currentColor" opacity="0.55"/>
  <rect x="80" y="235" width="540" height="1.6" fill="currentColor" opacity="0.55"/>
  <text x="70" y="240" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0%</text>
  <text x="70" y="146" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">50%</text>
  <text x="70" y="60" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">100%</text>
  <path d="M100,56 L180,74 L260,110 L340,152 L420,186 L500,208 L580,214" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <text x="200" y="66" font-size="9.5" font-weight="700" fill="currentColor">points retained &#8212; border correction</text>
  <path d="M100,232 L180,220 L260,202 L340,178 L420,150 L500,124 L580,108" fill="none" stroke="currentColor" stroke-width="2" opacity="0.7" stroke-dasharray="7 4"/>
  <text x="430" y="200" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">median isotropic weight (right scale)</text>
  <text x="636" y="112" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">2.4&#215;</text>
  <text x="636" y="236" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">1.0&#215;</text>
  <text x="100" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="340" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2.5 km</text>
  <text x="580" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">5 km</text>
  <text x="350" y="276" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">distance d</text>
  <text x="350" y="294" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">The useful range ends where one of these curves becomes unacceptable, and that is a decision</text>
</svg>

## Prerequisites

- Case points and an explicit study window polygon in a metric CRS
- `python` 3.11, `geopandas` 1.0.1, `shapely` 2.0.6, `numpy` 1.26.4, `pointpats` 2.5.0
- A stated maximum distance for the analysis, ideally no more than a quarter of the window's shorter dimension

The three corrections make different trades, and stating them side by side makes the decision rule below readable:

<svg viewBox="0 0 700 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three edge corrections compared. Ripley isotropic weighting is nearly unbiased and cheap, and its variance grows as the correction weights grow on a ragged boundary. Tran" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Three Corrections and What Each Gives Up</title>
  <desc>Three edge corrections compared. Ripley isotropic weighting is nearly unbiased and cheap, and its variance grows as the correction weights grow on a ragged boundary. Translation correction is nearly unbiased and better behaved on irregular windows, at a higher computational cost. Border correction is exactly unbiased and conceptually simple, and discards every point closer to the boundary than the distance being tested.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Nothing is free; they differ in what they spend</text>
  <rect x="20" y="54" width="212" height="132" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <text x="126" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Ripley isotropic</text>
  <text x="126" y="106" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">nearly unbiased, cheap</text>
  <text x="126" y="128" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">spends: variance</text>
  <text x="126" y="156" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">weights grow on ragged edges</text>
  <rect x="244" y="54" width="212" height="132" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <text x="350" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Translation</text>
  <text x="350" y="106" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">nearly unbiased, robust</text>
  <text x="350" y="128" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">spends: compute</text>
  <text x="350" y="156" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">best on very irregular windows</text>
  <rect x="468" y="54" width="212" height="132" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <text x="574" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Border</text>
  <text x="574" y="106" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">exactly unbiased, simple</text>
  <text x="574" y="128" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">spends: sample size</text>
  <text x="574" y="156" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">unusable at long distances</text>
  <text x="350" y="220" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Which currency you can afford is a property of your window, not of the literature</text>
</svg>

## Step-by-Step Solution

```python
# Compare edge corrections on the actual study window.
# Pinned: geopandas==1.0.1, shapely==2.0.6, numpy==1.26.4, pandas==2.2.2
import logging
import numpy as np
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("kfunc.edge")


def border_retention(points: gpd.GeoDataFrame, window, distances) -> pd.DataFrame:
    """Share of points surviving border correction at each distance.

    Computing this BEFORE choosing a correction is the whole point: if retention
    at the maximum distance is under about a third, border correction is not a
    viable option on this window and saying so is a result."""
    inner = {d: window.buffer(-d) for d in distances}
    rows = []
    for d in distances:
        keep = points.geometry.within(inner[d]).sum()
        rows.append({"d": d, "retained": int(keep), "share": keep / len(points)})
    out = pd.DataFrame(rows)
    log.info("border retention: %.0f%% at d=%g, %.0f%% at d=%g",
             100 * out["share"].iloc[0], out["d"].iloc[0],
             100 * out["share"].iloc[-1], out["d"].iloc[-1])
    return out


def isotropic_weight_profile(points: gpd.GeoDataFrame, window, distances,
                             sample: int = 400, seed: int = 42) -> pd.DataFrame:
    """Median Ripley correction weight at each distance, on a sample of points.

    The weight is 1 / (fraction of the circle of radius d inside the window). A
    rising median weight means the estimator is extrapolating from fewer and
    fewer genuinely observed pairs."""
    rng = np.random.default_rng(seed)
    idx = rng.choice(len(points), size=min(sample, len(points)), replace=False)
    pts = points.geometry.iloc[idx]
    rows = []
    for d in distances:
        fracs = []
        for p in pts:
            circ = p.buffer(d).exterior
            inside = circ.intersection(window)
            fracs.append(max(inside.length / circ.length, 1e-6))
        w = 1.0 / np.array(fracs)
        rows.append({"d": d, "median_weight": float(np.median(w)),
                     "p95_weight": float(np.percentile(w, 95))})
    out = pd.DataFrame(rows)
    log.info("isotropic weight: median %.2f at d=%g rising to %.2f at d=%g",
             out["median_weight"].iloc[0], out["d"].iloc[0],
             out["median_weight"].iloc[-1], out["d"].iloc[-1])
    return out


def recommend_correction(retention: pd.DataFrame, weights: pd.DataFrame,
                         min_retention: float = 0.35,
                         max_median_weight: float = 2.0) -> dict:
    """A decision rule, applied to this window rather than to convention."""
    ret = float(retention["share"].iloc[-1])
    wt = float(weights["median_weight"].iloc[-1])
    if ret >= min_retention:
        choice, why = "border", f"retention {ret:.0%} is adequate and the estimator is exactly unbiased"
    elif wt <= max_median_weight:
        choice, why = "isotropic", f"retention {ret:.0%} too low, but weights stay modest ({wt:.2f})"
    else:
        choice, why = "translation", (f"retention {ret:.0%} and isotropic weights {wt:.2f} "
                                      "both poor; the window is too ragged for either")
    log.info("recommended: %s (%s)", choice, why)
    return {"correction": choice, "reason": why, "retention": ret, "median_weight": wt}
```

The recommendation function encodes a decision rule rather than a preference, and the thresholds in it are arguable. What is not arguable is that the decision should be made from the window at hand rather than from whichever correction the software defaults to.

## Validation & Edge Cases

**1. Cut the maximum distance rather than fighting the correction.** If neither correction is comfortable at 5 km, the honest response is usually that this window does not support inference at 5 km. Reporting to 2 km with a clean correction beats reporting to 5 km with a heavily corrected one:

```text
INFO border retention: 98% at d=250, 12% at d=5000
INFO isotropic weight: median 1.02 at d=250 rising to 2.41 at d=5000
INFO recommended: translation (retention 12% and isotropic weights 2.41 both poor; the window is too ragged for either)
```

**2. Use the real window, not its bounding box or convex hull.** A county's window is its boundary, and substituting a simpler shape systematically understates the edge problem — which is precisely why it is tempting.

**3. Exclude uninhabitable area from the window where it is substantial.** A county that is one-third lake has an effective window much smaller than its administrative boundary, and treating the lake as study area both dilutes the intensity estimate and misstates the edge geometry.

**4. Report the correction and the maximum distance together.** They are a pair: neither is interpretable alone, and a curve plotted beyond the distance the correction supports invites exactly the over-reading described in the parent guide.

**5. Consider a buffered data extract instead.** Where cases from neighbouring counties can be obtained, the cleanest solution to the edge problem is to remove it: analyse the target county's window using points from a buffered region around it. This requires a data-sharing arrangement rather than a statistical correction, and it is usually worth pursuing.

**6. Treat internal holes like external boundary.** A large uninhabited lake or military reservation
inside the county is a hole in the window, and the same edge logic applies to its perimeter. Most
implementations handle it correctly if the hole is present in the polygon, and silently ignore it if
the window was simplified to its outer ring — which is the more common failure, because outer-ring
simplification is a routine cleaning step.

**7. Report the correction alongside the envelope construction.** The simulation envelope that a
K-function curve is judged against must be built with the same window and the same correction as the
observed curve. Mixing them — an observed curve with isotropic correction against an envelope
simulated without — produces an apparent departure from randomness that is entirely an artefact of
the mismatch, and it is a mistake that is invisible in the plot.

**8. Prefer a single correction across a multi-county study.** Where several counties are analysed
in one report, using the best correction for each makes their curves incomparable. Choose the
correction that is adequate for the most awkward window and apply it throughout, noting where it was
more conservative than necessary.

The buffered extract removes the problem instead of correcting for it, and the difference in what it costs is administrative rather than statistical:

<svg viewBox="0 0 700 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two approaches to the boundary problem. Statistical correction analyses the county window alone and applies a weighting or discards points, which is always available and " style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Correcting the Edge Against Removing It</title>
  <desc>Two approaches to the boundary problem. Statistical correction analyses the county window alone and applies a weighting or discards points, which is always available and always costs either variance or sample size. A buffered extract obtains case points from a ring around the county and analyses the county window against the fuller point set, which removes the edge problem entirely and costs a data-sharing agreement rather than a statistical compromise.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Two ways to deal with an edge</text>
  <rect x="30" y="54" width="300" height="140" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="180" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">correct for it</text>
  <rect x="98" y="94" width="164" height="70" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <circle cx="126" cy="112" r="3" fill="currentColor" opacity="0.85"/><circle cx="168" cy="128" r="3" fill="currentColor" opacity="0.85"/><circle cx="212" cy="108" r="3" fill="currentColor" opacity="0.85"/><circle cx="146" cy="148" r="3" fill="currentColor" opacity="0.85"/><circle cx="236" cy="142" r="3" fill="currentColor" opacity="0.85"/>
  <text x="180" y="182" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">always available, always costs something</text>
  <rect x="368" y="54" width="302" height="140" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.7" opacity="0.8"/>
  <text x="519" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">remove it</text>
  <rect x="404" y="88" width="230" height="82" rx="4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.6"/>
  <rect x="437" y="94" width="164" height="70" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <circle cx="465" cy="112" r="3" fill="currentColor" opacity="0.85"/><circle cx="507" cy="128" r="3" fill="currentColor" opacity="0.85"/><circle cx="551" cy="108" r="3" fill="currentColor" opacity="0.85"/><circle cx="485" cy="148" r="3" fill="currentColor" opacity="0.85"/><circle cx="575" cy="142" r="3" fill="currentColor" opacity="0.85"/>
  <circle cx="418" cy="100" r="3" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.8"/><circle cx="620" cy="156" r="3" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.8"/><circle cx="612" cy="98" r="3" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.8"/><circle cx="422" cy="158" r="3" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>
  <text x="519" y="182" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">costs a data-sharing agreement, not a compromise</text>
  <text x="350" y="220" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Ask for the buffer before designing around its absence</text>
</svg>

## Compliance Notes

- **Record the window geometry used**, including any exclusion of water or uninhabitable land, since the correction and the intensity estimate both depend on it.
- **Log the retention and weight profiles** with the analysis; they are the justification for the correction and the maximum distance.
- **State the correction in every figure caption**, because two K-function curves computed with different corrections are not comparable.
- **Note where a buffered extract was used**, since the analysis then depends on a data-sharing agreement that a later reader may not have.

## Related Topics

- [K-Function & Point Pattern Analysis](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/) — the parent guide, including the estimator this correction enters.
- [Implementing Ripley's K-Function in Python for Vector-Borne Diseases](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/k-function-point-pattern-analysis/implementing-ripleys-k-function-in-python-for-vector-borne-diseases/) — the worked implementation, and what an uncorrected curve looks like.
- [Geocoding Quality & Address Standardization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/) — the upstream step whose centroid matches distort short-distance estimates regardless of edge correction.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose an edge correction for an irregular county study window",
  "description": "Measure border-correction retention and isotropic correction weights on the actual study window, then choose a correction and a maximum distance from those measurements rather than from software defaults.",
  "step": [
    { "@type": "HowToStep", "name": "Define the real window", "text": "Use the administrative boundary itself, excluding substantial uninhabitable area, rather than a bounding box or convex hull." },
    { "@type": "HowToStep", "name": "Measure border retention across distances", "text": "Compute the share of points surviving an inward buffer at each analysis distance, since retention below about a third makes border correction unusable." },
    { "@type": "HowToStep", "name": "Profile isotropic correction weights", "text": "Sample points and compute the reciprocal of the in-window fraction of each circle, tracking the median and upper percentile weight as distance grows." },
    { "@type": "HowToStep", "name": "Apply an explicit decision rule", "text": "Choose border correction where retention allows, isotropic where weights stay modest, and translation where the window is too ragged for either." },
    { "@type": "HowToStep", "name": "Cut the maximum distance if needed", "text": "Where no correction is comfortable, reduce the analysis distance rather than reporting a heavily corrected curve, and state the correction and maximum distance together." }
  ]
}
</script>
