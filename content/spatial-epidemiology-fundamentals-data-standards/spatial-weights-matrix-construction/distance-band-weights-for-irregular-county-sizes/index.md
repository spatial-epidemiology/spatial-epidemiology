---
title: "Distance-Band Weights for Irregular County Sizes"
description: "A single distance threshold gives small eastern counties dozens of neighbours and large western ones none. Choosing a band from the nearest-neighbour distribution, guaranteeing connectivity, and comparing distance-band against adaptive k-nearest weights when area sizes vary by orders of magnitude."
slug: "distance-band-weights-for-irregular-county-sizes"
type: "howto"
breadcrumb: "Distance-Band Weights"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Distance-Band Weights for Irregular County Sizes

This guide, part of [Spatial Weights Matrix Construction for Public Health Surveillance](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/), deals with the distance-band weights problem that appears whenever a study area mixes small, dense units with large, sparse ones — which is almost every state-wide or national county analysis.

## Problem Context & Constraints

Distance-band weights declare two areas neighbours when their centroids lie within a fixed distance. The rule is simple, symmetric and interpretable, and it is the natural choice when the process under study has a physical range — a vector's flight distance, a commuting radius, an airborne plume. Its weakness is that one distance means very different things in different parts of a heterogeneous study area.

Take US counties. In the east, county centroids sit twenty to forty kilometres apart; in the interior west, a hundred kilometres or more. A 50 km band gives an eastern county a dozen neighbours and a western county none. A 150 km band connects the west and gives each eastern county sixty neighbours, smoothing its local statistic into a regional average and erasing exactly the local variation a cluster analysis is looking for.

Three constraints shape a defensible choice. **Every unit needs at least one neighbour**, or local statistics are undefined for it and global statistics silently exclude it. **The number of neighbours should not vary by an order of magnitude** across the study area, because a local statistic computed over sixty neighbours and one computed over two are not comparable. And **the threshold should be justified** — by the process's range, or by the geometry of the units — rather than chosen until the map looks reasonable.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="One distance band giving small eastern counties many neighbours and large western counties none" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>One Distance Means Different Things East and West</title>
  <desc>Two regions drawn at the same scale. In the eastern region small counties are packed closely, and a fifty-kilometre band around one centroid captures twelve neighbouring centroids. In the western region large counties are spread widely, and the same fifty-kilometre band around a centroid captures none, leaving that county an island. Widening the band until the western county has a neighbour would give the eastern county dozens, smoothing its local statistic into a regional average.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The same 50 km band: twelve neighbours in one place, none in another</text>
  <rect x="30" y="46" width="330" height="200" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="195" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Eastern counties</text>
  <circle cx="195" cy="150" r="62" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.7"/>
  <circle cx="195" cy="150" r="4.5" fill="currentColor"/>
  <circle cx="160" cy="120" r="3" fill="currentColor" opacity="0.7"/><circle cx="195" cy="104" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="232" cy="118" r="3" fill="currentColor" opacity="0.7"/><circle cx="244" cy="150" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="230" cy="184" r="3" fill="currentColor" opacity="0.7"/><circle cx="195" cy="198" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="158" cy="182" r="3" fill="currentColor" opacity="0.7"/><circle cx="146" cy="150" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="176" cy="134" r="3" fill="currentColor" opacity="0.7"/><circle cx="214" cy="136" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="214" cy="166" r="3" fill="currentColor" opacity="0.7"/><circle cx="176" cy="166" r="3" fill="currentColor" opacity="0.7"/>
  <text x="195" y="236" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">12 neighbours</text>
  <rect x="420" y="46" width="330" height="200" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="585" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Western counties</text>
  <circle cx="585" cy="150" r="62" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.7"/>
  <circle cx="585" cy="150" r="4.5" fill="currentColor"/>
  <circle cx="450" cy="90" r="3" fill="currentColor" opacity="0.7"/><circle cx="720" cy="100" r="3" fill="currentColor" opacity="0.7"/>
  <circle cx="460" cy="220" r="3" fill="currentColor" opacity="0.7"/><circle cx="716" cy="214" r="3" fill="currentColor" opacity="0.7"/>
  <text x="585" y="236" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">0 neighbours: an island</text>
  <text x="390" y="278" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">widening the band to fix the west smooths the east into a regional average</text>
</svg>

## Prerequisites

- `python` 3.11
- `libpysal` 4.10, `geopandas` 0.14.4, `numpy` 1.26.4, `scipy` 1.13.1
- Area polygons in a projected metric coordinate reference system, so distances are metres
- A representative point per area — a population-weighted centroid is better than a geometric one for irregular counties
- Where the process has a known range, that range as a candidate threshold

## Step-by-Step Solution

Find the minimum threshold that connects every unit, inspect the neighbour-count distribution it produces, and compare against adaptive k-nearest weights before choosing.

```python
# Distance-band weights with guaranteed connectivity and a neighbour-count audit.
# Pinned: libpysal==4.10, geopandas==0.14.4, numpy==1.26.4, scipy==1.13.1
import logging

import numpy as np
import geopandas as gpd
from libpysal.weights import DistanceBand, KNN
from libpysal.weights.util import min_threshold_distance

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("weights.band")


def representative_points(areas: gpd.GeoDataFrame, pop_centroid_col: str | None = None):
    if areas.crs is None or areas.crs.is_geographic:
        raise ValueError("distance weights need a projected CRS in metres")
    areas = areas.sort_values("geoid").reset_index(drop=True)
    pts = areas[pop_centroid_col] if pop_centroid_col else areas.geometry.representative_point()
    return areas, np.c_[pts.x.to_numpy(), pts.y.to_numpy()]


def neighbour_audit(w, label: str) -> dict:
    card = np.array(list(w.cardinalities.values()))
    out = {"label": label, "islands": int((card == 0).sum()),
           "min": int(card.min()), "median": float(np.median(card)),
           "max": int(card.max()), "ratio_max_median": float(card.max() / max(np.median(card), 1))}
    log.info("%s: islands=%d neighbours min=%d median=%.0f max=%d (max/median %.1f)",
             label, out["islands"], out["min"], out["median"], out["max"],
             out["ratio_max_median"])
    return out


def build_band_weights(areas: gpd.GeoDataFrame, process_range_m: float | None = None,
                       pop_centroid_col: str | None = None):
    areas, xy = representative_points(areas, pop_centroid_col)
    d_min = float(min_threshold_distance(xy))       # smallest band with no islands
    threshold = max(d_min, process_range_m or 0.0)
    log.info("minimum connecting threshold %.0f m; chosen %.0f m%s", d_min, threshold,
             " (process range)" if process_range_m and process_range_m >= d_min else "")
    w_band = DistanceBand(xy, threshold=threshold, binary=True, silence_warnings=True)
    w_band.transform = "r"
    band = neighbour_audit(w_band, f"band {threshold/1000:.0f} km")

    # Adaptive comparison: every unit gets exactly k neighbours regardless of size.
    k = max(4, int(round(band["median"])))
    # k-nearest is asymmetric; symmetrize() returns a NEW weights object.
    w_knn = KNN(xy, k=k).symmetrize()
    w_knn.transform = "r"
    knn = neighbour_audit(w_knn, f"knn k={k}")
    return {"band": w_band, "knn": w_knn, "audit": [band, knn], "threshold_m": threshold}
```

Starting from the minimum connecting threshold, rather than a round number, is what guarantees the connectivity constraint while using the smallest band that achieves it. The neighbour-count audit then shows the cost: if the ratio of maximum to median neighbours is large, the band that connects the sparse areas is over-smoothing the dense ones, and adaptive weights are likely the better choice.

Using a population-weighted centroid rather than a geometric one matters for large irregular counties. A county whose population lives in one town at its eastern edge has a geometric centroid in empty land, and distances measured from it do not describe where the cases are.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Neighbour count distributions for a connecting distance band and for adaptive k-nearest weights" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Neighbour Counts Under the Two Schemes</title>
  <desc>Two distributions of neighbour counts across the counties of a heterogeneous state. The distance band set at the minimum connecting threshold produces a long right tail: most counties have a handful of neighbours but dense eastern counties have forty or more. The k-nearest scheme gives every county exactly the same number, eliminating the tail. The ratio of the maximum to the median count is the single number that summarises how uneven the band is, and a ratio above about five suggests the adaptive scheme.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A long tail of neighbour counts means the band is over-smoothing</text>
  <line x1="80" y1="220" x2="660" y2="220" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <rect x="96" y="92" width="36" height="128" fill="currentColor" fill-opacity="0.24"/>
  <rect x="138" y="118" width="36" height="102" fill="currentColor" fill-opacity="0.24"/>
  <rect x="180" y="150" width="36" height="70" fill="currentColor" fill-opacity="0.24"/>
  <rect x="222" y="176" width="36" height="44" fill="currentColor" fill-opacity="0.24"/>
  <rect x="264" y="192" width="36" height="28" fill="currentColor" fill-opacity="0.24"/>
  <rect x="306" y="202" width="36" height="18" fill="currentColor" fill-opacity="0.24"/>
  <rect x="348" y="208" width="36" height="12" fill="currentColor" fill-opacity="0.24"/>
  <text x="240" y="84" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">distance band: long tail</text>
  <rect x="520" y="60" width="40" height="160" fill="currentColor" fill-opacity="0.36"/>
  <text x="540" y="52" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">k-nearest: all equal</text>
  <text x="114" y="238" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2</text>
  <text x="366" y="238" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">40+</text>
  <text x="540" y="238" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">k</text>
  <text x="370" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">number of neighbours per county</text>
</svg>

## Validation & Edge Cases

**A process range below the connecting threshold.** If the known range of the process is shorter than the distance needed to connect every unit, the band cannot be both physically meaningful and connected. Use the process range and handle the islands explicitly, following [Handling Island Polygons in Spatial Weights](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/handling-island-polygons-in-spatial-weights/), rather than inflating the band.

**Asymmetric k-nearest weights.** A k-nearest relationship is not symmetric — A may be among B's nearest while B is not among A's. Many statistics assume symmetry; symmetrise explicitly and record that the neighbour counts are then at least k rather than exactly k.

**Centroids outside their polygon.** A crescent-shaped or multipart county can have a geometric
centroid that lies outside it, sometimes inside a neighbour. Distances from that point misstate the
county's position. A representative point, which is guaranteed to lie inside, or a population-weighted
centroid avoids the problem; check for centroids that fall outside their own polygon and replace them.

**Coastal and border units.** Counties on a coastline or a state line have neighbours on one side only,
so any band gives them fewer neighbours than interior units of the same size. That edge effect is real
and structural. Either accept it and report it, or include the neighbouring jurisdiction's units as
unanalysed context so the edge counties see a complete neighbourhood.

**Re-deriving the threshold every run.** The minimum connecting distance depends on the set of units.
Recomputing it nightly means a new or split tract silently changes every unit's neighbours. Fix the
threshold per boundary vintage, store it with the weights, and change it only with the vintage.

**Row standardisation hiding the problem.** Row-standardised weights make every unit's weights sum to one, which disguises that one unit averages over sixty neighbours and another over two. Audit the binary cardinalities before standardising.

**Inverse-distance weights with a band.** Distance-decay weights inside the band reduce the influence of far neighbours but do not fix the count disparity. They are a refinement on top of the band choice, not a substitute for it.

**Sensitivity of the conclusion.** Run the downstream statistic under both schemes. Clusters that appear under both are robust; clusters that appear only under the wide band are often products of its over-smoothing, the same instability explored in [Detecting Hotspot Instability Across Weight Specifications](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/detecting-hotspot-instability-across-weight-specifications/).

```text
INFO weights.band minimum connecting threshold 118400 m; chosen 118400 m
INFO weights.band band 118 km: islands=0 neighbours min=1 median=9 max=58 (max/median 6.4)
INFO weights.band knn k=9: islands=0 neighbours min=9 median=9 max=9 (max/median 1.0)
```

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Choosing between distance-band and k-nearest weights from the process range and the neighbour-count ratio" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Choosing the Scheme</title>
  <desc>A two-question decision. If the process has a known physical range and that range connects every unit without an extreme neighbour-count ratio, a distance band at that range is the interpretable choice. If the range is unknown, or the connecting band produces a maximum-to-median neighbour ratio above about five, adaptive k-nearest weights are preferred, with symmetrisation recorded. Either way, the downstream statistic is run under both schemes and clusters that depend on one scheme are reported as unstable.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Physical range and neighbour balance decide it</text>
  <rect x="40" y="60" width="200" height="60" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="140" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">known process range?</text>
  <text x="140" y="104" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">and it connects everyone</text>
  <rect x="290" y="60" width="200" height="60" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="390" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">max/median under 5?</text>
  <text x="390" y="104" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">neighbour balance</text>
  <rect x="540" y="60" width="170" height="60" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="625" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">distance band</text>
  <text x="625" y="104" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">at the process range</text>
  <line x1="240" y1="90" x2="290" y2="90" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="490" y1="90" x2="540" y2="90" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <rect x="290" y="160" width="200" height="56" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="390" y="184" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">adaptive k-nearest</text>
  <text x="390" y="202" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">symmetrised, recorded</text>
  <line x1="390" y1="120" x2="390" y2="160" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <path d="M140,120 L140,188 L290,188" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="370" y="244" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">whichever is chosen, rerun the statistic under the other and report unstable clusters</text>
</svg>

## Compliance Notes

Record the representative point used for each area, the minimum connecting threshold, the chosen threshold and its justification, the neighbour-count audit for every scheme considered, the symmetrisation applied to any k-nearest weights, and the sensitivity comparison of downstream results.

A weights matrix is an analytic choice that changes which areas are flagged, so it belongs in the methods of any published cluster finding with enough detail to rebuild it. Storing the matrix itself alongside the analysis — it is small and contains no protected data — lets a reviewer confirm the neighbour structure directly rather than re-deriving it from a description.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Build Distance-Band Weights for Areas of Very Different Sizes",
  "description": "Find the smallest band that connects every area, audit the neighbour-count distribution it produces, compare against adaptive k-nearest weights, and test downstream results under both.",
  "step": [
    { "@type": "HowToStep", "name": "Choose representative points", "text": "Use population-weighted centroids in a projected metric coordinate reference system so distances describe where people live." },
    { "@type": "HowToStep", "name": "Find the connecting threshold", "text": "Compute the minimum distance band at which no area is an island, and compare it with any known physical range of the process." },
    { "@type": "HowToStep", "name": "Audit neighbour counts", "text": "Report islands and the minimum, median and maximum binary neighbour counts before any row standardisation." },
    { "@type": "HowToStep", "name": "Build the adaptive alternative", "text": "Construct k-nearest weights with k near the band's median count and symmetrise them explicitly." },
    { "@type": "HowToStep", "name": "Choose by range and balance", "text": "Prefer a distance band at the process range when it connects everyone with balanced counts, and adaptive weights otherwise." },
    { "@type": "HowToStep", "name": "Test sensitivity", "text": "Run the downstream statistic under both schemes and report clusters that appear under only one as unstable." }
  ]
}
</script>

## Related Topics

- [Spatial Weights Matrix Construction for Public Health Surveillance](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/) — the parent guide on weights families.
- [Queen vs Rook Contiguity Weights in libpysal](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/queen-vs-rook-contiguity-weights-in-libpysal/) — the contiguity alternative when areas tile the study region.
- [Handling Island Polygons in Spatial Weights](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/handling-island-polygons-in-spatial-weights/) — what to do when the physical range leaves units unconnected.
