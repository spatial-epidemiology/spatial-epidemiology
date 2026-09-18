---
title: "Choosing a Buffer Radius for Proximity Exposure"
description: "A buffer radius is a hypothesis about how far an effect reaches. How to pick it from positional error and source physics rather than convention, test a ladder without multiplicity laundering, and report the choice honestly."
slug: "choosing-a-buffer-radius-for-proximity-exposure"
type: "howto"
breadcrumb: "Choosing a Buffer Radius"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Choosing a Buffer Radius for Proximity Exposure

This guide, part of [Assigning Exposure to Residential Locations](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/), addresses the single most under-justified number in environmental epidemiology: the radius of the circle drawn around a residence to decide whether someone was exposed.

## Problem Context & Constraints

Proximity exposure reduces a continuous field to a binary or a count: is there a facility within 500 m, how many road kilometres lie within 1 km. The radius is not a nuisance parameter — it *is* the exposure definition. Change it from 400 m to 800 m and a different set of people is classified as exposed, the contrast between groups changes, and the effect estimate moves. A radius adopted because a previous paper used it inherits that paper's source, geography and geocode quality along with the number.

Three distinct considerations set the radius, and conflating them is how indefensible choices happen.

**Source physics.** How far does the agent actually travel at a concentration that matters? Near-road pollutant gradients flatten within 150–300 m; odour complaints from a facility extend further; a groundwater plume follows the hydraulic gradient and is not circular at all. The radius should encode a mechanism, and where the mechanism is directional, a circle is the wrong shape regardless of size.

**Positional error.** If residences are geocoded to street segments with 120 m of typical error, a 100 m buffer classifies exposure essentially at random for records near the boundary. The radius cannot be smaller than the geocode uncertainty without the classification becoming noise.

**Statistical power.** A tight radius produces few exposed people and a wide confidence interval; a loose one produces many exposed people who are not really exposed, diluting the contrast. Both extremes lose power, and the optimum depends on the true gradient, which is what you are trying to estimate.

The constraint that makes this tractable is honesty about multiplicity. Testing eight radii and reporting the one that reached significance is a well-known way to produce a finding that does not replicate.

<svg viewBox="0 0 760 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three constraints setting a buffer radius and the window where they overlap" style="width:100%;max-width:760px;display:block;margin:1.5rem auto">
  <title>Three Constraints, One Admissible Window</title>
  <desc>A distance axis from zero to two kilometres with three constraint bands drawn above it. The positional error constraint rules out radii below the geocode uncertainty, shown as a barred region at the left. The source physics constraint rules out radii beyond the distance at which the agent is still at a meaningful concentration, shown as a barred region at the right. The statistical power constraint peaks in the middle, falling off toward both ends because too few exposed people widen the interval and too many dilute the contrast. The overlap of all three is marked as the admissible window, and the caption notes the window is usually narrow enough that the choice within it matters little.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="380" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Two hard bounds and one soft optimum define the defensible range</text>
  <line x1="70" y1="252" x2="700" y2="252" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="70" y="272" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="228" y="272" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">500 m</text>
  <text x="386" y="272" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">1 km</text>
  <text x="700" y="272" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2 km</text>
  <rect x="70" y="60" width="126" height="30" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="206" y="80" font-size="9.5" font-weight="700" fill="currentColor">excluded: below geocode positional error</text>
  <rect x="512" y="104" width="188" height="30" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="504" y="124" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">excluded: beyond the source's reach</text>
  <path d="M70,232 C160,226 200,196 260,180 C320,166 360,164 400,170 C470,182 560,214 700,232" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <text x="330" y="156" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">statistical power</text>
  <rect x="196" y="148" width="316" height="104" fill="currentColor" fill-opacity="0.07"/>
  <text x="354" y="212" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">admissible window</text>
  <text x="380" y="300" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">Declare the window before looking at the outcome; inside it, the exact radius rarely changes the conclusion</text>
</svg>

## Prerequisites

- `python` 3.11
- `geopandas` 0.14.4, `numpy` 1.26.4, `pandas` 2.2.2
- Geocoded residences with a match type, and the positional error table from the parent guide
- A hazard or source layer with its own positional accuracy documented
- A pre-registered primary radius and, optionally, a declared sensitivity ladder

## Step-by-Step Solution

Compute the admissible window from the two hard constraints, choose the primary radius inside it on physical grounds, and evaluate the ladder as a sensitivity analysis whose spread is reported rather than mined.

```python
# Buffer radius selection and a pre-declared sensitivity ladder.
# Pinned: geopandas==0.14.4, numpy==1.26.4, pandas==2.2.2
import logging

import numpy as np
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.buffer")


def admissible_window(pos_err_m: pd.Series, source_reach_m: float,
                      quantile: float = 0.9) -> tuple[float, float]:
    """Lower bound from geocode error, upper bound from the source's physical reach."""
    lo = float(np.quantile(pos_err_m.dropna(), quantile))
    hi = float(source_reach_m)
    if lo >= hi:
        raise ValueError(
            f"no admissible radius: geocode error at q{quantile:.2f} is {lo:.0f} m but "
            f"the source reaches only {hi:.0f} m — proximity exposure is not estimable "
            "with this address quality")
    log.info("admissible radius window: %.0f–%.0f m", lo, hi)
    return lo, hi


def proximity_flags(cases: gpd.GeoDataFrame, sources: gpd.GeoDataFrame,
                    radii_m) -> pd.DataFrame:
    """Exposed/unexposed and source count at each radius, per record."""
    if cases.crs != sources.crs or cases.crs.is_geographic:
        raise ValueError("both layers must share one projected metric CRS")
    cases = cases.sort_values("study_id").reset_index(drop=True)
    # One nearest-distance computation serves every radius in the ladder.
    nearest = gpd.sjoin_nearest(cases[["study_id", "geometry"]],
                                sources[["geometry"]],
                                how="left", distance_col="dist_m")
    nearest = nearest.groupby("study_id", as_index=False)["dist_m"].min()
    out = nearest.copy()
    for r in sorted(radii_m):
        out[f"exposed_{int(r)}"] = (out["dist_m"] <= r).astype(int)
        n = int(out[f"exposed_{int(r)}"].sum())
        log.info("radius %5.0f m: exposed=%d (%.1f%%)", r, n, 100.0 * n / len(out))
    return out


def ladder_sensitivity(flags: pd.DataFrame, outcome: np.ndarray,
                       radii_m, primary_m: float) -> pd.DataFrame:
    """Effect estimate at every declared radius. The PRIMARY one is the result."""
    rows = []
    for r in sorted(radii_m):
        col = f"exposed_{int(r)}"
        a = outcome[flags[col].to_numpy() == 1]
        b = outcome[flags[col].to_numpy() == 0]
        if len(a) < 10 or len(b) < 10:
            rows.append({"radius_m": r, "n_exposed": len(a), "estimate": np.nan,
                         "note": "too few in one arm"})
            continue
        rows.append({"radius_m": r, "n_exposed": len(a),
                     "estimate": float(a.mean() - b.mean()),
                     "note": "PRIMARY" if r == primary_m else "sensitivity"})
    df = pd.DataFrame(rows)
    spread = df["estimate"].max() - df["estimate"].min()
    log.info("ladder spread across %d radii = %.4f (primary at %.0f m)",
             len(df), spread, primary_m)
    return df
```

The `admissible_window` function can refuse. If the ninetieth-percentile positional error exceeds the distance the source's influence extends, then proximity exposure simply is not estimable with this address data, and building the buffer anyway produces a classification with no relationship to reality. Saying so at the top of the analysis is far better than discovering it in a null result.

The ladder function marks exactly one radius as the primary result. The others are there to show how sensitive the conclusion is to a choice that was necessarily somewhat arbitrary — a spread that is small strengthens the finding, a spread that changes sign undermines it. What the ladder must never become is a menu from which the most favourable row is promoted after the fact.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Effect estimates across a radius ladder with the pre-declared primary marked and the spread annotated" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Reporting a Radius Ladder Honestly</title>
  <desc>Effect estimates with confidence intervals plotted against buffer radius across a declared ladder of six radii. The pre-declared primary radius is marked with a filled point and the others with open points. All estimates lie on the same side of the null line, and the vertical spread between the largest and smallest is annotated as the sensitivity of the conclusion to the radius choice. A note states that the primary estimate is the result and the ladder is context, never a set of candidates from which the most favourable is selected afterwards.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The ladder shows sensitivity — it is not a menu</text>
  <line x1="90" y1="234" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="234" x2="660" y2="234" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="196" x2="660" y2="196" stroke="currentColor" stroke-width="1.4" opacity="0.5" stroke-dasharray="6 4"/>
  <text x="656" y="188" text-anchor="end" font-size="9" fill="currentColor" opacity="0.75">no effect</text>
  <line x1="150" y1="88" x2="150" y2="158" stroke="currentColor" stroke-width="1.6" opacity="0.7"/>
  <circle cx="150" cy="122" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/>
  <line x1="248" y1="94" x2="248" y2="150" stroke="currentColor" stroke-width="1.6" opacity="0.7"/>
  <circle cx="248" cy="120" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/>
  <line x1="346" y1="102" x2="346" y2="148" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <circle cx="346" cy="124" r="5.5" fill="currentColor"/>
  <text x="356" y="100" font-size="9.5" font-weight="700" fill="currentColor">primary, declared in advance</text>
  <line x1="444" y1="116" x2="444" y2="162" stroke="currentColor" stroke-width="1.6" opacity="0.7"/>
  <circle cx="444" cy="138" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/>
  <line x1="542" y1="128" x2="542" y2="180" stroke="currentColor" stroke-width="1.6" opacity="0.7"/>
  <circle cx="542" cy="152" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/>
  <line x1="640" y1="140" x2="640" y2="192" stroke="currentColor" stroke-width="1.6" opacity="0.7"/>
  <circle cx="640" cy="166" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/>
  <path fill="none" d="M676,120 L676,166" stroke="currentColor" stroke-width="1.2" opacity="0.55"/>
  <text x="668" y="146" text-anchor="end" font-size="9" fill="currentColor" opacity="0.8">spread</text>
  <text x="150" y="254" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">150 m</text>
  <text x="346" y="254" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">500 m</text>
  <text x="542" y="254" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">1500 m</text>
  <text x="375" y="276" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">buffer radius</text>
  <text x="375" y="294" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">A ladder whose estimates cross the null line is a weak finding, however good the primary looks</text>
</svg>

## Validation & Edge Cases

**A source layer with its own positional error.** Facility coordinates from a permit database are often the mailing address of the operator, not the stack. Add the source's positional error to the residence's before setting the lower bound.

**Directional exposure.** Prevailing wind, river flow and groundwater gradient all make a circle wrong. Where a direction is known, use a wedge or a plume polygon; where it is not, acknowledge that the circular buffer averages exposed and unexposed directions together and attenuates the estimate.

**Overlapping sources.** With several facilities, a binary "within 500 m of any" discards dose. A count, or an inverse-distance sum, retains more information at no extra data cost — but changes the exposure definition, so it must be declared rather than swapped in.

**Edge of the study area.** Residences near the boundary have sources outside it that are not in the layer, so their counts are systematic undercounts. Extend the source layer beyond the study boundary by at least the largest radius.

**Too few exposed.** If the primary radius yields fewer than a couple of dozen exposed cases, the analysis is underpowered whatever the radius. Report that rather than widening the buffer until the count looks comfortable.

```text
INFO exposure.buffer admissible radius window: 120–1500 m
INFO exposure.buffer radius   150 m: exposed=38 (0.7%)
INFO exposure.buffer radius   500 m: exposed=412 (7.6%)
INFO exposure.buffer radius  1500 m: exposed=2871 (52.8%)
INFO exposure.buffer ladder spread across 6 radii = 0.0182 (primary at 500 m)
```

The edge problem in that list has a characteristic geometry worth drawing, because it produces an undercount that looks like a real low exposure:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A buffer near the study boundary missing sources that lie just outside the clipped inventory" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Sources Beyond the Boundary Still Count</title>
  <desc>A residence near the edge of the study area with a one-kilometre buffer drawn around it. Half the buffer extends beyond the study boundary. Two facilities sit just across the boundary, inside the buffer. If the source inventory was clipped to the study area, the residence is assigned a count of zero; with the inventory padded by the largest radius, the correct count of two is found. The error is systematic for every residence near the edge.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A clipped inventory undercounts every edge residence</text>
  <rect x="40" y="46" width="330" height="200" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.8" opacity="0.75"/>
  <text x="56" y="66" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">study area</text>
  <circle cx="350" cy="150" r="90" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.7"/>
  <circle cx="350" cy="150" r="5" fill="currentColor"/>
  <text x="340" y="176" text-anchor="end" font-size="9" fill="currentColor" opacity="0.85">residence</text>
  <rect x="396" y="104" width="14" height="14" fill="currentColor" opacity="0.9"/>
  <rect x="404" y="180" width="14" height="14" fill="currentColor" opacity="0.9"/>
  <text x="430" y="118" font-size="9" fill="currentColor" opacity="0.85">facility outside</text>
  <text x="430" y="194" font-size="9" fill="currentColor" opacity="0.85">facility outside</text>
  <rect x="520" y="70" width="190" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="615" y="94" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Clipped inventory</text>
  <text x="615" y="112" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">count within 1 km = 0</text>
  <rect x="520" y="150" width="190" height="56" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.7" opacity="0.85"/>
  <text x="615" y="174" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Padded inventory</text>
  <text x="615" y="192" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">count within 1 km = 2</text>
  <text x="370" y="270" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">Pad the source layer beyond the study boundary by at least the widest radius</text>
</svg>

## Compliance Notes

The radius is a pre-specified analytic choice and must be recorded as one, before the outcome is examined. Store the positional error distribution used for the lower bound with its quantile, the source reach used for the upper bound with the physical reasoning or citation behind it, the primary radius and the date it was fixed, the declared ladder, the exposed counts at each rung, and the ladder spread.

Where a buffer analysis will be published, state the primary radius and its justification in the methods rather than in a supplement. A reader who cannot tell whether the radius was chosen before or after the results cannot evaluate the finding, and the difference between those two situations is the whole credibility of a proximity study.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose and Justify a Buffer Radius for Proximity Exposure",
  "description": "Bound the radius by geocode positional error and the source's physical reach, fix a primary radius in advance, and report a declared sensitivity ladder rather than selecting the best rung.",
  "step": [
    { "@type": "HowToStep", "name": "Bound from below", "text": "Take a high quantile of the residential positional error, adding the source layer's own positional error, as the smallest radius at which classification is not noise." },
    { "@type": "HowToStep", "name": "Bound from above", "text": "Set the upper bound from the distance at which the agent is still present at a meaningful concentration, based on source physics rather than precedent." },
    { "@type": "HowToStep", "name": "Refuse when the window is empty", "text": "Stop the analysis when the positional error exceeds the source's reach, because proximity exposure is not estimable with that address quality." },
    { "@type": "HowToStep", "name": "Fix the primary radius", "text": "Choose one radius inside the admissible window on physical grounds and record the choice and its date before the outcome is examined." },
    { "@type": "HowToStep", "name": "Declare the ladder", "text": "List the sensitivity radii in advance, compute the estimate at each, and report the spread as a measure of how much the conclusion depends on the choice." },
    { "@type": "HowToStep", "name": "Extend the source layer", "text": "Include sources beyond the study boundary by at least the largest radius so edge residences are not systematically undercounted." }
  ]
}
</script>

## Related Topics

- [Assigning Exposure to Residential Locations](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/) — the parent guide and where positional error enters assignment.
- [Computing Distance to the Nearest Hazard Site at Scale](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/hazard-proximity-and-water-quality/computing-distance-to-nearest-hazard-site-at-scale/) — the continuous alternative to a binary buffer.
- [Measuring Geocoder Match Rate Bias in Surveillance Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/measuring-geocoder-match-rate-bias-in-surveillance-data/) — where the positional error distribution comes from.
