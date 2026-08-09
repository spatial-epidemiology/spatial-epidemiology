---
title: "Handling Island Polygons in Spatial Weights"
description: "Zero-neighbor units break row-standardization and bias autocorrelation. Detect islands from a libpysal W with w.islands, repair by kNN augmentation or a contiguity-kNN union, re-validate, and log every reconnection for audit."
slug: "handling-island-polygons-in-spatial-weights"
type: "article"
breadcrumb: "Handling Island Polygons"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
---
# Handling Island Polygons in Spatial Weights

A single polygon with no contiguity neighbors — an offshore county, a district the boundary file failed to snap — will crash row-standardization and quietly bias every autocorrelation statistic on the surface. This guide, part of [Spatial Weights Matrix Construction for Public Health Surveillance](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/), shows how to detect these zero-neighbor units from a libpysal weights object and reconnect them deterministically without corrupting the rest of the graph.

## Problem Context & Constraints

Contiguity weights derive neighbors from shared boundaries, so any unit that touches nothing gets an empty neighbor list. libpysal calls these *islands*, and they are more than an edge case — they are a fault that propagates in two distinct ways.

First, they **break row-standardization arithmetically.** Row-standardization rescales each row of the weights matrix to sum to one, dividing every weight in row $i$ by that row's total, $w^{*}_{ij} = w_{ij} / \sum_j w_{ij}$. For an island the row sum is zero, so the operation is a division by zero. libpysal will warn and emit `nan` weights rather than raise, which is worse than a crash: the `nan` flows silently into the spatial lag and can poison a whole vectorized computation.

Second, and more insidiously, **an island's local statistic is undefined.** A Local Moran's I or Getis-Ord Gi\* value for a unit is a function of its neighbors' values; with no neighbors there is nothing to compare against, so the unit contributes a meaningless or missing local score. If it is silently dropped, the global statistic is computed on a different, smaller population than the map implies, and the normalizing constant $\sum_i \sum_j w_{ij}$ no longer matches the units actually being tested. Either way the autocorrelation estimate is biased by an amount nobody logged.

The literal offshore island is only the obvious case. Zero-neighbor units also appear from **data defects**: a polygon whose boundary was digitized just short of its neighbor's, a unit in a slightly different projection so its coordinates land elsewhere, a sliver dropped during a dissolve. These are not real islands and must be distinguished from genuine ones, because the fix differs — a data defect should be repaired upstream, whereas a true island is reconnected by an explicit, logged modeling decision. The naive response, deleting islands so the code stops warning, is the one option that is never acceptable in surveillance: dropping a unit removes a population from the analysis without a record, which is exactly the silent bias the pipeline exists to prevent.

<svg viewBox="0 0 700 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="An island polygon with zero neighbors reconnected to the mainland by k-nearest-neighbor augmentation" style="width:100%;max-width:700px;display:block;margin:1.5rem auto">
  <title>Reconnecting an Island Unit by kNN Augmentation</title>
  <desc>Two panels. On the left, before augmentation, four mainland units form a connected group joined by solid contiguity edges, while a separate island unit to the right has no edges and therefore zero neighbors. On the right, after k-nearest-neighbor augmentation with k equal to two, the same island is joined to its two nearest mainland units by dashed bridge edges, giving it two neighbors so its row can be standardized and its local statistic defined.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="isl-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <!-- Panel A title -->
  <text x="175" y="28" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Before — island has 0 neighbors</text>
  <!-- Panel A mainland (2x2) -->
  <rect x="60" y="80" width="56" height="44" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <rect x="120" y="80" width="56" height="44" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <rect x="60" y="128" width="56" height="44" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <rect x="120" y="128" width="56" height="44" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <!-- Panel A contiguity edges -->
  <line x1="88" y1="102" x2="148" y2="102" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="88" y1="150" x2="148" y2="150" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="88" y1="102" x2="88" y2="150" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="148" y1="102" x2="148" y2="150" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="118" y="200" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">mainland (connected)</text>
  <!-- Panel A island -->
  <rect x="250" y="126" width="52" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="4 3"/>
  <text x="276" y="151" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">I</text>
  <text x="276" y="200" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">island · 0 edges</text>
  <!-- divider -->
  <line x1="350" y1="46" x2="350" y2="300" stroke="currentColor" stroke-width="1" opacity="0.25"/>
  <!-- Panel B title -->
  <text x="525" y="28" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">After — kNN augmentation (k = 2)</text>
  <!-- Panel B mainland -->
  <rect x="420" y="80" width="56" height="44" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <rect x="480" y="80" width="56" height="44" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <rect x="420" y="128" width="56" height="44" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <rect x="480" y="128" width="56" height="44" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <line x1="448" y1="102" x2="508" y2="102" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="448" y1="150" x2="508" y2="150" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="448" y1="102" x2="448" y2="150" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="508" y1="102" x2="508" y2="150" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <!-- Panel B island -->
  <rect x="610" y="126" width="52" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="1.8"/>
  <text x="636" y="151" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">I</text>
  <!-- kNN bridges (dashed, arrow ends at mainland box edge x=536) -->
  <line x1="610" y1="138" x2="540" y2="106" stroke="currentColor" stroke-width="1.5" opacity="0.65" stroke-dasharray="5 4" marker-end="url(#isl-arr)"/>
  <line x1="610" y1="154" x2="540" y2="150" stroke="currentColor" stroke-width="1.5" opacity="0.65" stroke-dasharray="5 4" marker-end="url(#isl-arr)"/>
  <text x="636" y="192" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">island · 2 neighbors</text>
  <text x="636" y="210" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">2 kNN bridge edges</text>
  <!-- captions -->
  <text x="350" y="260" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.72">The bridge edges are added only for the island rows; the mainland contiguity graph is untouched.</text>
  <text x="350" y="282" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.72">Every reconnected unit and the edges it received are written to the audit log.</text>
  <text x="350" y="332" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Reconnecting the island lets its row standardize and its local statistic be defined</text>
</svg>

An island is not one bug but four, and each downstream method fails in its own way — which is why
a single connectivity gate at construction time is cheaper than four separate diagnostics later:

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Matrix of how a disconnected polygon damages four different spatial statistics across neighbour list, statistic value, and reported sample size" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>What a Disconnected Unit Does to Each Statistic</title>
  <desc>A three-column consequence matrix. For global Moran's I the neighbour list drops the unit silently, the statistic is inflated, and the reported n is quietly reduced. For local Moran's I the neighbour list yields NaN, no pseudo p-value is produced, and the map shows a hole. For Getis-Ord Gi star the z-score is NaN, the unit can never be flagged as a hotspot, and cluster counts are undercounted. For a spatial lag model the weights matrix is singular, the fit fails outright, and no estimate is produced at all.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">One island, four different failures</text>
  <text x="350" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">neighbour list</text>
  <text x="480" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">statistic</text>
  <text x="610" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">reported n</text>
  <text x="16" y="99" font-size="10.5" font-weight="700" fill="currentColor">Global Moran's I</text>
  <text x="16" y="145" font-size="10.5" font-weight="700" fill="currentColor">Local Moran's I</text>
  <text x="16" y="191" font-size="10.5" font-weight="700" fill="currentColor">Getis-Ord Gi*</text>
  <text x="16" y="237" font-size="10.5" font-weight="700" fill="currentColor">Spatial lag model</text>
  <rect x="290" y="76" width="120" height="38" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><text x="350" y="100" text-anchor="middle" font-size="9.5" fill="currentColor">dropped silently</text>
  <rect x="420" y="76" width="120" height="38" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><text x="480" y="100" text-anchor="middle" font-size="9.5" fill="currentColor">inflated</text>
  <rect x="550" y="76" width="120" height="38" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><text x="610" y="100" text-anchor="middle" font-size="9.5" fill="currentColor">n &#8722; k, unlogged</text>
  <rect x="290" y="122" width="120" height="38" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><text x="350" y="146" text-anchor="middle" font-size="9.5" fill="currentColor">NaN row</text>
  <rect x="420" y="122" width="120" height="38" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><text x="480" y="146" text-anchor="middle" font-size="9.5" fill="currentColor">no pseudo p</text>
  <rect x="550" y="122" width="120" height="38" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><text x="610" y="146" text-anchor="middle" font-size="9.5" fill="currentColor">hole in the map</text>
  <rect x="290" y="168" width="120" height="38" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><text x="350" y="192" text-anchor="middle" font-size="9.5" fill="currentColor">NaN z-score</text>
  <rect x="420" y="168" width="120" height="38" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><text x="480" y="192" text-anchor="middle" font-size="9.5" fill="currentColor">never a hotspot</text>
  <rect x="550" y="168" width="120" height="38" rx="5" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><text x="610" y="192" text-anchor="middle" font-size="9.5" fill="currentColor">clusters undercounted</text>
  <rect x="290" y="214" width="120" height="38" rx="5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5" opacity="0.75"/><text x="350" y="238" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">singular W</text>
  <rect x="420" y="214" width="120" height="38" rx="5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5" opacity="0.75"/><text x="480" y="238" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">fit raises</text>
  <rect x="550" y="214" width="120" height="38" rx="5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5" opacity="0.75"/><text x="610" y="238" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">no estimate</text>
  <text x="360" y="278" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.7">Only the bottom row is loud. The three above it produce a number that looks fine and is wrong.</text>
</svg>

The asymmetry in that last column is the operational point. A spatial lag model refuses to run, so
the analyst notices within seconds. Global Moran's I, by contrast, returns a perfectly plausible
coefficient computed over a silently smaller sample, and nothing in the output says so. The gate
therefore belongs at construction time, where every method inherits it.

## Prerequisites

Pin the stack so island detection and repair are reproducible across reviewers:

- `python` 3.11
- `geopandas` 0.14.4 (pulls `shapely` 2.0.x, `pyproj` 3.6.x)
- `libpysal` 4.12.1 — `W`, `w.islands`, `KNN`, and `w_union`
- `numpy` 1.26.4

Input state assumed below:

- A **projected** `GeoDataFrame` (metres). kNN augmentation measures centroid distance, so an unprojected frame reconnects an island to the wrong "nearest" units — reproject before repair.
- A **stable, sorted index**, because both the contiguity graph and the kNN graph key on it and the union must align them row-for-row.
- An already-built contiguity `W` (Queen or Rook) whose `w.islands` you will inspect.

## Step-by-Step Solution

The workflow is detect, classify, repair, re-validate. Detection is a one-liner; the discipline is in classifying whether an island is a data defect or a genuine disconnection, then repairing genuine ones with a graph union that leaves the mainland untouched.

```python
# Detect islands, then reconnect them via a contiguity + kNN union.
# Pinned: libpysal==4.12.1, geopandas==0.14.4, numpy==1.26.4
import logging
import json
import numpy as np
import geopandas as gpd
from libpysal.weights import Queen, KNN, w_union

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("weights.islands")

def repair_islands(gdf: gpd.GeoDataFrame, k: int = 2):
    """Reconnect zero-neighbor units by unioning contiguity with a kNN graph.

    Returns (w_fixed, audit) where audit records exactly what was reconnected.
    """
    gdf = gdf.sort_values("geoid").reset_index(drop=True)

    # 1. DETECT — build contiguity and read the island list straight off W.
    w_cont = Queen.from_dataframe(gdf, use_index=True)
    islands = list(w_cont.islands)
    if not islands:
        w_cont.transform = "R"
        log.info("no islands; contiguity graph used as-is")
        return w_cont, {"islands": [], "method": "none"}

    log.warning("islands detected: %d units -> %s", len(islands), islands)

    # 2. REPAIR — full kNN graph, then union so ONLY island rows gain edges.
    #    Union keeps every existing contiguity edge and adds kNN edges;
    #    for non-island units the extra kNN edges are undesirable, so we
    #    instead union a kNN graph restricted to the island rows.
    w_knn = KNN.from_dataframe(gdf, k=k)
    island_neighbors = {i: w_knn.neighbors[i] for i in islands}

    # rebuild neighbor dict: contiguity for everyone + kNN edges for islands
    neighbors = {i: list(w_cont.neighbors[i]) for i in w_cont.id_order}
    weights = {i: list(w_cont.weights[i]) for i in w_cont.id_order}
    for i, js in island_neighbors.items():
        neighbors[i] = list(js)
        weights[i] = [1.0] * len(js)
        # make the bridge symmetric so the graph stays undirected
        for j in js:
            if i not in neighbors[j]:
                neighbors[j].append(i)
                weights[j].append(1.0)

    from libpysal.weights import W
    w_fixed = W(neighbors, weights, id_order=list(w_cont.id_order),
                silence_warnings=True)

    # 3. VALIDATE — no islands may remain before standardization.
    assert not w_fixed.islands, f"islands survived repair: {w_fixed.islands}"
    w_fixed.transform = "R"     # now safe: every row sum > 0

    audit = {
        "method": "contiguity+knn_union",
        "k": k,
        "reconnected_units": {int(i): [int(j) for j in js]
                              for i, js in island_neighbors.items()},
        "n_reconnected": len(islands),
    }
    log.info("island_repair_audit=%s", json.dumps(audit))
    return w_fixed, audit
```

The key design choice is **surgical augmentation**: rather than unioning a full kNN graph onto the contiguity graph (which would add spurious edges to every mainland unit and change their statistics), the code adds kNN edges *only to the island rows* and mirrors them so the graph stays undirected. The mainland's contiguity structure is byte-for-byte unchanged, so only the units that were broken are altered — and exactly those alterations are recorded in `audit`.

Setting $k$ is a modeling decision. $k = 1$ gives an island a single lifeline whose value wholly determines its local statistic — fragile. $k = 2$ or $3$ gives a small, stable neighborhood without over-connecting a unit that is genuinely peripheral. Match $k$ to the interior units' typical cardinality so the reconnected island is not conspicuously over- or under-weighted relative to the rest of the surface.

## Validation & Edge Cases

**1. An island that is really a data defect.** Before reconnecting, check whether the "island" simply failed to touch a neighbor it should touch. If its boundary is within a small tolerance of another unit, the fix is a topology repair (snap/`make_valid`), not a kNN bridge:

```python
# Distinguish a true island from a near-miss digitisation gap.
# Pinned: geopandas==0.14.4, numpy==1.26.4
def diagnose_island(gdf, i, tol_m=50.0):
    gi = gdf.geometry.iloc[i]
    d = gdf.geometry.distance(gi)          # metres (projected CRS)
    d.iloc[i] = np.inf
    nearest = d.idxmin()
    if d.loc[nearest] <= tol_m:
        return ("data_defect", nearest, float(d.loc[nearest]))  # snap upstream
    return ("true_island", nearest, float(d.loc[nearest]))       # kNN-bridge it
```

```text
WARNING island 118 is a data_defect: 6.2 m from unit 117 -> snap, do not bridge
```

Reconnecting a data defect with kNN hides the real bug and may bridge to the wrong unit; always classify first.

**2. Multiple disconnected components, not just point islands.** A whole archipelago can be internally connected yet severed from the mainland, so `w.islands` (which reports only zero-neighbor units) is empty while the graph still splits into pieces. Assert single-component connectivity explicitly:

```python
# Confirm the repaired graph is a single connected component.
# Pinned: libpysal==4.12.1, scipy==1.13.1
from scipy.sparse.csgraph import connected_components

def assert_connected(w_fixed):
    n_comp, labels = connected_components(w_fixed.sparse, directed=False)
    if n_comp > 1:
        sizes = np.bincount(labels)
        raise ValueError(f"graph has {n_comp} components, sizes={sizes.tolist()}; "
                         "bridge the smaller components or analyse them separately")
    return n_comp
```

If components are genuinely separate populations (an offshore territory analyzed on its own terms), the defensible move may be to analyze them separately rather than force a bridge — but that, too, is a logged decision, not a default.

**3. Non-deterministic reconnection.** kNN ties (two mainland units exactly equidistant from an island) can resolve differently across runs if the input order changes. The sorted index in step one removes the ambiguity; verify it by re-running and asserting the `reconnected_units` audit is identical. A reconnection that varies between runs is not reproducible and fails review.

There are three defensible responses once an island is confirmed, and they trade analytic honesty
against coverage in different directions:

<svg viewBox="0 0 720 344" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three panels comparing dropping an island, augmenting the weights with k-nearest neighbours, and unioning a distance band, each with its trade-off" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Three Ways to Resolve a Disconnected Unit</title>
  <desc>Three side-by-side panels. The first, drop and declare, shows a cluster of four connected tracts and a detached island marked with a cross; the island is excluded and n is reduced, which is honest but leaves an unreported gap on the map. The second, k-nearest augmentation, draws two dashed links from the island to its two nearest mainland units; coverage is complete but the link crosses water that carries no exposure. The third, distance-band union, draws a dashed circle around the island that catches three mainland units; the threshold is defensible and uniform but must be justified from the exposure, not tuned until the island connects.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Three responses, three different admissions</text>
  <rect x="14" y="40" width="222" height="252" rx="9" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.4"/>
  <rect x="249" y="40" width="222" height="252" rx="9" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.4"/>
  <rect x="484" y="40" width="222" height="252" rx="9" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.4"/>
  <text x="125" y="66" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">1 &#183; Drop and declare</text>
  <text x="360" y="66" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">2 &#183; kNN augmentation</text>
  <text x="595" y="66" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">3 &#183; Distance-band union</text>
  <!-- panel 1 sketch -->
  <rect x="46" y="88" width="34" height="30" rx="3" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <rect x="80" y="88" width="34" height="30" rx="3" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <rect x="46" y="118" width="34" height="30" rx="3" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <rect x="80" y="118" width="34" height="30" rx="3" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <circle cx="182" cy="118" r="17" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.65"/>
  <line x1="171" y1="107" x2="193" y2="129" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <line x1="193" y1="107" x2="171" y2="129" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="125" y="180" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">island excluded, n reduced</text>
  <text x="34" y="208" font-size="9" fill="currentColor" opacity="0.75">+ no invented adjacency</text>
  <text x="34" y="226" font-size="9" fill="currentColor" opacity="0.75">+ trivially reproducible</text>
  <text x="34" y="248" font-size="9" fill="currentColor" opacity="0.75">&#8722; a real population is</text>
  <text x="46" y="264" font-size="9" fill="currentColor" opacity="0.75">unrepresented on the map</text>
  <!-- panel 2 sketch -->
  <rect x="281" y="88" width="34" height="30" rx="3" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <rect x="315" y="88" width="34" height="30" rx="3" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <rect x="281" y="118" width="34" height="30" rx="3" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <rect x="315" y="118" width="34" height="30" rx="3" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <circle cx="417" cy="118" r="17" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <line x1="400" y1="112" x2="349" y2="100" stroke="currentColor" stroke-width="1.4" opacity="0.7" stroke-dasharray="5 3"/>
  <line x1="400" y1="124" x2="349" y2="132" stroke="currentColor" stroke-width="1.4" opacity="0.7" stroke-dasharray="5 3"/>
  <text x="360" y="180" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">two nearest links added</text>
  <text x="269" y="208" font-size="9" fill="currentColor" opacity="0.75">+ every unit keeps a row</text>
  <text x="269" y="226" font-size="9" fill="currentColor" opacity="0.75">+ k is a single logged number</text>
  <text x="269" y="248" font-size="9" fill="currentColor" opacity="0.75">&#8722; the link may cross water</text>
  <text x="281" y="264" font-size="9" fill="currentColor" opacity="0.75">nothing actually travels</text>
  <!-- panel 3 sketch -->
  <rect x="516" y="88" width="34" height="30" rx="3" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <rect x="550" y="88" width="34" height="30" rx="3" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <rect x="516" y="118" width="34" height="30" rx="3" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <rect x="550" y="118" width="34" height="30" rx="3" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <circle cx="638" cy="118" r="17" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <circle cx="638" cy="118" r="72" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5" stroke-dasharray="6 4"/>
  <text x="595" y="180" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">one threshold, applied to all</text>
  <text x="504" y="208" font-size="9" fill="currentColor" opacity="0.75">+ uniform rule across the map</text>
  <text x="504" y="226" font-size="9" fill="currentColor" opacity="0.75">+ threshold has a real unit</text>
  <text x="504" y="248" font-size="9" fill="currentColor" opacity="0.75">&#8722; tuning it until the island</text>
  <text x="516" y="264" font-size="9" fill="currentColor" opacity="0.75">connects is fitting to the answer</text>
  <text x="360" y="322" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">All three are defensible; only the undeclared fourth option &#8212; letting libpysal drop it quietly &#8212; is not</text>
</svg>

## Compliance Notes

An island reconnection changes the neighbor graph, and therefore the results, by an analyst's manual choice — so it carries the heaviest documentation burden in the weights pipeline:

- **Log which units were reconnected and how.** The `audit` dict — reconnected unit IDs, their new neighbors, the method, and $k$ — is the record that a specific, non-contiguity edge was introduced deliberately. Persist it beside the weights spec hash from the parent guide.
- **Classify before repairing.** Record whether each island was a true island (bridged) or a data defect (snapped upstream). The two have different provenance and a reviewer must be able to tell which happened.
- **Never delete an island silently.** If a unit is excluded from analysis, that exclusion is itself a disclosure and analytic decision requiring its own justification — the same discipline that governs [Adaptive Areal Aggregation for Rare Disease Counts](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/adaptive-areal-aggregation-for-rare-disease-counts/), where merging or dropping sparse units is a documented step rather than a convenience.
- **Assert no islands remain before standardization.** The `assert not w_fixed.islands` gate turns a silent `nan` into a loud failure, guaranteeing no divide-by-zero row reaches a downstream statistic.

## Related Topics

- [Spatial Weights Matrix Construction for Public Health Surveillance](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/) — the parent guide covering weights families, row-standardization, and connectivity diagnostics.
- [Adaptive Areal Aggregation for Rare Disease Counts](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/adaptive-areal-aggregation-for-rare-disease-counts/) — the disclosure-control analogue of documenting how sparse or isolated units are merged or handled.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Detect and Repair Island Polygons in a Spatial Weights Matrix",
  "description": "Find zero-neighbor units from a libpysal weights object, distinguish true islands from data defects, reconnect them by kNN augmentation, and re-validate connectivity with a full audit trail.",
  "step": [
    { "@type": "HowToStep", "name": "Detect islands", "text": "Build the contiguity weights and read w.islands to list every unit with zero neighbors before any standardization is attempted." },
    { "@type": "HowToStep", "name": "Classify each island", "text": "Measure the distance from each island to its nearest unit; a near-miss within tolerance is a data defect to snap upstream, while a genuine separation is a true island to bridge." },
    { "@type": "HowToStep", "name": "Reconnect surgically", "text": "Add k-nearest-neighbor edges to the island rows only and mirror them so the graph stays undirected, leaving the mainland contiguity structure unchanged." },
    { "@type": "HowToStep", "name": "Validate connectivity", "text": "Assert no islands remain and confirm the graph is a single connected component before row-standardizing, so no divide-by-zero row reaches a downstream statistic." },
    { "@type": "HowToStep", "name": "Log the reconnection", "text": "Record which units were reconnected, their new neighbors, the method, and k in the audit trail, and never delete an island silently." }
  ]
}
</script>
