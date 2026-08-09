---
title: "Spatial Weights Matrix Construction for Public Health Surveillance"
description: "Build, row-standardize, and version spatial weights matrices for areal health data in libpysal — contiguity, distance-band, kNN, and kernel weights, connectivity diagnostics, island handling, and provenance-hashed audit controls."
slug: "spatial-weights-matrix-construction"
type: "guide"
breadcrumb: "Spatial Weights Matrix Construction"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
---
# Spatial Weights Matrix Construction for Public Health Surveillance

This guide sits within [Spatial Epidemiology Fundamentals & Data Standards](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/) and covers the one object every areal cluster method silently depends on: the spatial weights matrix $W$ that encodes which health units are neighbors and how strongly they interact. Get $W$ wrong — the wrong contiguity rule, an unprojected distance band, an unhandled island — and every Moran's I, Getis-Ord Gi\*, and spatial regression coefficient downstream inherits the same defect, usually without any error being raised.

A weights matrix is not a preprocessing detail you configure once and forget. It is a modeling decision with the same evidentiary weight as the choice of statistical test, because it defines the null hypothesis of spatial randomness against which every result is judged. Two analysts who build Queen contiguity versus a 4-nearest-neighbor graph on the same county case rates are answering different questions, and their hotspot maps will differ accordingly. This page treats $W$ as versioned, hashed, reviewable infrastructure — constructed deterministically, validated for connectivity, and bound to every artifact it produces.

<svg viewBox="0 0 720 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Rook versus Queen contiguity neighbors of a center cell on a three by three grid" style="width:100%;max-width:720px;display:block;margin:1.5rem auto">
  <title>Rook versus Queen Contiguity on a Grid</title>
  <desc>Two three-by-three grids compare contiguity rules for a highlighted center cell. On the left, Rook contiguity shades only the four cells that share an edge with the center — north, south, east, and west — giving four neighbors. On the right, Queen contiguity shades those four edge-sharing cells plus the four corner cells that share only a single vertex, giving eight neighbors. The difference is the four diagonal, vertex-only neighbors that Queen adds and Rook omits.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <!-- Grid A: Rook -->
  <text x="171" y="26" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">Rook contiguity</text>
  <text x="171" y="43" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">shared edge only · 4 neighbors</text>
  <!-- rook shaded neighbors (N,S,E,W) -->
  <rect x="144" y="90" width="54" height="54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="90" y="144" width="54" height="54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="198" y="144" width="54" height="54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="144" y="198" width="54" height="54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <!-- rook corner (non-neighbors) -->
  <rect x="90" y="90" width="54" height="54" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.35"/>
  <rect x="198" y="90" width="54" height="54" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.35"/>
  <rect x="90" y="198" width="54" height="54" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.35"/>
  <rect x="198" y="198" width="54" height="54" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.35"/>
  <!-- rook center -->
  <rect x="144" y="144" width="54" height="54" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="2"/>
  <text x="171" y="176" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">C</text>
  <!-- Grid B: Queen -->
  <text x="521" y="26" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">Queen contiguity</text>
  <text x="521" y="43" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">edge or vertex · 8 neighbors</text>
  <!-- queen shaded neighbors (all 8) -->
  <rect x="440" y="90" width="54" height="54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="494" y="90" width="54" height="54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="548" y="90" width="54" height="54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="440" y="144" width="54" height="54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="548" y="144" width="54" height="54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="440" y="198" width="54" height="54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="494" y="198" width="54" height="54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <rect x="548" y="198" width="54" height="54" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <!-- queen diagonal emphasis rings -->
  <circle cx="467" cy="117" r="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <circle cx="575" cy="117" r="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <circle cx="467" cy="225" r="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <circle cx="575" cy="225" r="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <!-- queen center -->
  <rect x="494" y="144" width="54" height="54" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="2"/>
  <text x="521" y="176" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">C</text>
  <!-- annotation for the vertex neighbors -->
  <text x="360" y="292" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.72">The four ringed corner cells share only a vertex with C:</text>
  <text x="360" y="308" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.72">Queen counts them as neighbors, Rook does not.</text>
  <text x="360" y="340" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Contiguity rule changes the neighbor set — and therefore every autocorrelation statistic built on it</text>
</svg>

## Concept & Epidemiological Alignment

Spatial statistics on areal health data — case counts or rates aggregated to counties, census tracts, or ZIP Code Tabulation Areas — are all functions of a weights object $W$, an $n \times n$ matrix whose entry $w_{ij}$ quantifies the spatial relationship between unit $i$ and unit $j$. A positive $w_{ij}$ says "unit $j$ is a neighbor of unit $i$ and its value should influence $i$'s local statistic"; a zero says "these units are not spatially connected." The diagonal is always zero — a unit is never its own neighbor. Everything a spatial method claims about clustering, autocorrelation, or spillover is a statement about covariance structured through $W$.

The epidemiological question dictates the definition of "neighbor." Contiguity weights encode the idea that disease processes diffuse across shared administrative boundaries — appropriate when transmission, environmental exposure, or care-seeking crosses adjacent units. Distance-band and kernel weights encode a continuous decay of influence with separation — appropriate when the exposure is a plume, a distance-to-service gradient, or a vector's flight range rather than a boundary-mediated process. k-nearest-neighbor weights guarantee every unit has exactly $k$ connections regardless of how sparse or dense the geography is — appropriate when unit sizes vary wildly (rural mega-counties beside dense urban tracts) and you need a uniform local sample size. Choosing the family is choosing a hypothesis about how the health signal propagates.

That choice then propagates into every downstream statistic. The same $W$ feeds the permutation inference of [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/), the signed hotspot z-scores of [Getis-Ord Gi\* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/), and the spatially lagged design matrix of [Spatial Lag and Error Regression](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/). Because these methods share the object, they must share *the same instance* of it: constructing a Queen graph for the global test and a distance band for the local decomposition means the two results are no longer comparable, and a reviewer cannot reconcile them. Build $W$ once, validate it, hash it, and pass that exact object to every consumer.

## Weights Family Selection

There is no universally correct weights family; there is a family matched to the geometry of the units and the biology of the exposure. The table below is the decision most areal surveillance work reduces to.

| Weights family | libpysal builder | Neighbor definition | When it fits areal health data |
|---|---|---|---|
| Queen contiguity | `Queen.from_dataframe` | Shares an edge **or** a vertex | Default for irregular admin polygons; boundary-mediated diffusion; avoids the "lone diagonal" gap on gridded layers |
| Rook contiguity | `Rook.from_dataframe` | Shares an edge only | Regular grids or rasterized units where vertex-only touches are digitization artifacts, not real adjacency |
| Distance band | `DistanceBand.from_dataframe` | All units within radius $d$ | Continuous exposure with a known interaction range; requires a projected CRS and a defensible threshold |
| k-nearest-neighbor | `KNN.from_dataframe` | The $k$ closest unit centroids | Highly unequal unit sizes; guarantees a fixed neighbor count and no islands |
| Kernel | `Kernel.from_dataframe` | Distance-decayed weight within a bandwidth | Smoothly declining influence (Gaussian, triangular, bisquare); adaptive bandwidth for uneven density |

Contiguity is the reflex choice for polygon health data because it needs no distance parameter and respects the boundaries agencies already report on. Queen versus Rook is a genuine fork with measurable consequences — the vertex-only neighbors Queen adds can flip a borderline Moran's I — and it earns its own focused treatment in [Queen vs Rook Contiguity Weights in libpysal](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/queen-vs-rook-contiguity-weights-in-libpysal/). Distance and kernel families move you into parameter territory: you must justify the threshold or bandwidth, and you must be in a projected CRS or the distances are meaningless.

## Spatial Data Prerequisites

Two preconditions gate every construction below, and both fail silently rather than loudly.

First, **the CRS must be projected before any distance-based weights are built.** `DistanceBand`, `KNN`, and `Kernel` all measure separation between centroids, and a separation measured in decimal degrees is not a distance — one degree of longitude is about 111 km at the equator and about 55 km at 60° latitude, so a fixed 50 km band silently reaches different real distances across a study area, and near the poles it degenerates entirely. Enforce a documented projected or equal-area CRS as covered in [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) before you touch a distance threshold. Contiguity weights are topological and CRS-agnostic in principle, but you should still reproject first so a mixed pipeline never applies a distance rule to unprojected coordinates by accident.

Second, **topology must be valid and features stably ordered.** Contiguity is derived from shared boundaries, so a duplicated vertex that fractures a shared edge into two near-coincident segments makes a contiguity rule read two genuinely adjacent counties as non-adjacent — an artificially deflated neighbor count and a missed cluster. Repair geometries with `make_valid`, confirm a single geometry type, and sort on a stable identifier so the row index of $W$ is reproducible. libpysal keys weights by the DataFrame index, so an unsorted input produces a differently-ordered $W$ and non-reproducible output even when the underlying graph is identical.

```python
# Reproject + topology gate before any weights construction.
# Pinned: geopandas==0.14.4, shapely==2.0.4, pyproj==3.6.1
import logging
import geopandas as gpd
from shapely.validation import make_valid

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("weights.prep")

def prepare_units(gdf: gpd.GeoDataFrame, projected_crs: str = "EPSG:5070") -> gpd.GeoDataFrame:
    """CONUS Albers by default; pass a local UTM/State Plane for a single region."""
    if gdf.crs is None:
        raise ValueError("Input has no CRS; refusing to guess before distance weights.")
    gdf = gdf.to_crs(projected_crs)                       # metres, not degrees
    gdf["geometry"] = gdf.geometry.apply(make_valid)      # heal fractured boundaries
    assert gdf.is_valid.all(), "Invalid geometry survived make_valid; inspect digitisation."
    assert gdf.geom_type.nunique() == 1, "Mixed geometry types; split before building W."
    gdf = gdf.sort_values("geoid").reset_index(drop=True) # stable index => reproducible W
    log.info("prepared %d units in %s", len(gdf), gdf.crs.to_authority())
    return gdf
```

## Production Implementation: Building and Row-Standardizing W

The construction below builds each of the four families from the same prepared GeoDataFrame, inspects connectivity, and row-standardizes. Row standardization is the step that makes weights comparable across units with different neighbor counts. A raw contiguity matrix gives a corner county with two neighbors the same per-neighbor weight as an interior county with eight, so the interior county's spatial lag sums eight unit-values and the corner county's sums two — an artifact of geography, not epidemiology. Row-standardization rescales each row to sum to one:

$$ w^{*}_{ij} = \frac{w_{ij}}{\sum_{j} w_{ij}} $$

so that a unit's spatial lag $\sum_j w^{*}_{ij} x_j$ is a weighted *average* of its neighbors' values rather than a sum. After standardization the row for a two-neighbor county assigns $0.5$ to each neighbor and the row for an eight-neighbor county assigns $0.125$ to each, and both lags live on the same scale as $x$ itself. This is the transform Moran's I and most spatial regressions assume; skip it and the global coefficient is no longer bounded in the familiar way and cross-unit comparisons distort.

```python
# Build all four weights families, standardize, and diagnose connectivity.
# Pinned: libpysal==4.12.1, geopandas==0.14.4, numpy==1.26.4
import logging
import numpy as np
from libpysal.weights import Queen, Rook, KNN, DistanceBand

log = logging.getLogger("weights.build")

def build_weights(gdf, *, knn_k=6, band_metres=50_000):
    """Return a dict of named, row-standardized libpysal W objects."""
    specs = {}

    # --- Contiguity: topological, no distance parameter ---
    specs["queen"] = Queen.from_dataframe(gdf, use_index=True)
    specs["rook"]  = Rook.from_dataframe(gdf, use_index=True)

    # --- k-nearest-neighbor: fixed cardinality, never produces an island ---
    specs["knn"] = KNN.from_dataframe(gdf, k=knn_k)

    # --- Distance band: requires a projected CRS (metres) ---
    specs["dband"] = DistanceBand.from_dataframe(
        gdf, threshold=band_metres, binary=True, silence_warnings=True
    )

    for name, w in specs.items():
        # Row-standardize so each row sums to 1 (transform "R").
        w.transform = "R"
        log.info(
            "W[%s]: n=%d islands=%d mean_neighbors=%.2f min=%d max=%d pct_nonzero=%.4f%%",
            name, w.n, len(w.islands), w.mean_neighbors,
            w.min_neighbors, w.max_neighbors, w.pct_nonzero,
        )
        if w.islands:
            log.warning("W[%s] has %d island(s): %s", name, len(w.islands), w.islands[:10])
    return specs
```

The logged `pct_nonzero` and neighbor-count summaries are the first sanity check. A Queen graph on U.S. counties typically averages five to six neighbors; a mean of one or a `max_neighbors` in the hundreds signals a topology problem (fractured boundaries deflating counts, or a sliver polygon touching everything). Always inspect the full connectivity histogram, not just the mean — a bimodal distribution usually means two datasets were concatenated in different projections.

```python
# Connectivity histogram + island report for a constructed W.
# Pinned: libpysal==4.12.1, numpy==1.26.4
import numpy as np

def connectivity_report(w, name=""):
    card = np.fromiter((len(w.neighbors[i]) for i in w.id_order), dtype=int)
    hist = np.bincount(card)
    report = {
        "name": name,
        "n": int(w.n),
        "islands": list(w.islands),
        "n_islands": len(w.islands),
        "cardinality_histogram": {i: int(c) for i, c in enumerate(hist) if c},
        "mean_neighbors": float(card.mean()),
        "median_neighbors": int(np.median(card)),
    }
    return report
```

## Serialization with a Provenance Hash

A weights matrix that drives a public-health decision must be reconstructable on demand, which means it is versioned and hashed like any other governed artifact. libpysal serializes to two ASCII interchange formats: GAL (adjacency lists, natural for contiguity) and GWT (weighted edge lists, natural for distance/kNN weights that carry a value). Write the file, then hash the *specification* — the family, parameters, library versions, and input identity — so a reviewer can prove which construction produced which map without re-deriving it.

```python
# Serialize W to GAL/GWT and bind a provenance hash to the spec.
# Pinned: libpysal==4.12.1
import hashlib
import json
import logging
from libpysal.io import open as psopen

log = logging.getLogger("weights.provenance")

def serialize_with_provenance(w, spec: dict, gal_path: str) -> str:
    """Write W to a GAL/GWT file and return the SHA-256 of its full spec."""
    # 1. Persist the graph itself.
    with psopen(gal_path, "w") as out:
        out.write(w)

    # 2. Hash the reconstruction contract, not the floating output.
    provenance = {
        "family": spec["family"],              # queen | rook | knn | dband | kernel
        "params": spec["params"],              # {"k": 6} or {"threshold_m": 50000}
        "transform": w.transform,              # "R" for row-standardized
        "n": int(w.n),
        "n_islands": len(w.islands),
        "input_geoid_sha256": spec["input_geoid_sha256"],  # hash of sorted id list
        "libpysal_version": "4.12.1",
    }
    spec_hash = hashlib.sha256(
        json.dumps(provenance, sort_keys=True).encode()
    ).hexdigest()
    provenance["spec_sha256"] = spec_hash
    log.info("weights provenance=%s", json.dumps(provenance))
    return spec_hash
```

Store `spec_sha256` beside the hotspot map it produced. When a Moran's I result is challenged months later, the hash is the evidence that the challenged run used a specific, row-standardized Queen graph built from a specific set of county boundaries — not a subtly different graph an analyst rebuilt from a re-downloaded shapefile.

The three families do not merely differ in philosophy; they produce measurably different
neighbour counts on the identical geography, and the shape of that distribution is the first
diagnostic to read before any statistic is computed:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Neighbour cardinality ranges for Queen contiguity, k-nearest neighbours and a distance band on the same four hundred tracts" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Neighbour Cardinality Range by Weights Family</title>
  <desc>A range chart comparing three weights families built on the same 400 census tracts. Queen contiguity spans two to eleven neighbours with a median near six and leaves three islands. k-nearest neighbours with k equal to six is a single point at exactly six neighbours for every unit and leaves no islands. A twenty-five kilometre distance band spans zero to twenty-three neighbours with a median of nine and leaves five units with no neighbour at all. The distance band's spread is the widest by far, which is why dense urban tracts dominate its statistics.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="26" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Neighbour cardinality on the same 400 tracts</text>
  <text x="350" y="44" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">bar = observed min to max &#183; dot = median &#183; the family sets the spread, not the geography</text>
  <!-- axis -->
  <line x1="180" y1="252" x2="660" y2="252" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <line x1="180" y1="252" x2="180" y2="72" stroke="currentColor" stroke-width="1.2" opacity="0.3"/>
  <text x="180" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="256" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">4</text>
  <text x="332" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">8</text>
  <text x="408" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">12</text>
  <text x="484" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">16</text>
  <text x="560" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">20</text>
  <text x="636" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">24</text>
  <text x="420" y="290" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">neighbours per unit</text>
  <!-- Queen -->
  <text x="16" y="94" font-size="11" font-weight="700" fill="currentColor">Queen contiguity</text>
  <text x="16" y="109" font-size="9" fill="currentColor" opacity="0.7">3 islands &#183; topology-driven</text>
  <line x1="218" y1="96" x2="389" y2="96" stroke="currentColor" stroke-width="7" opacity="0.28" stroke-linecap="round"/>
  <circle cx="294" cy="96" r="5.5" fill="currentColor" opacity="0.9"/>
  <text x="294" y="80" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">median 6</text>
  <!-- kNN -->
  <text x="16" y="158" font-size="11" font-weight="700" fill="currentColor">k-nearest, k = 6</text>
  <text x="16" y="173" font-size="9" fill="currentColor" opacity="0.7">0 islands &#183; forced constant</text>
  <line x1="290" y1="160" x2="298" y2="160" stroke="currentColor" stroke-width="7" opacity="0.28" stroke-linecap="round"/>
  <circle cx="294" cy="160" r="5.5" fill="currentColor" opacity="0.9"/>
  <text x="294" y="144" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">exactly 6, every unit</text>
  <!-- distance band -->
  <text x="16" y="222" font-size="11" font-weight="700" fill="currentColor">Distance band, 25 km</text>
  <text x="16" y="237" font-size="9" fill="currentColor" opacity="0.7">5 islands &#183; density-driven</text>
  <line x1="180" y1="224" x2="617" y2="224" stroke="currentColor" stroke-width="7" opacity="0.28" stroke-linecap="round"/>
  <circle cx="351" cy="224" r="5.5" fill="currentColor" opacity="0.9"/>
  <text x="351" y="208" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">median 9</text>
  <text x="600" y="208" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.75">max 23</text>
</svg>

A wide cardinality range is not a defect in itself — it is the honest consequence of a fixed
metric threshold meeting uneven settlement — but it does mean the distance band lets a handful of
dense urban units contribute far more spatial lag than the rural units the surveillance programme
usually cares about. The kNN row is the mirror image: it is perfectly balanced by construction and
therefore silently stretches its neighbourhood across a hundred kilometres of empty county to find
its sixth neighbour.

## Parameter Selection & Tuning

Contiguity weights have no continuous parameter, only the Queen/Rook rule, which is why they are the low-controversy default. The moment you choose a distance or kNN family you own a tuning decision that must be justified in writing.

- **Distance-band threshold $d$.** Too small and units fall out of the graph as islands; too large and the matrix densifies toward all-pairs, washing out local structure and blowing up memory. Anchor $d$ to the exposure's interaction range (a known vector flight distance, a plume radius, a commuting shed), then confirm it against the connectivity report: the smallest defensible $d$ that leaves zero islands is usually the right one. A common diagnostic is to compute the maximum nearest-neighbor distance across all units — any threshold below it guarantees at least one island.
- **kNN parameter $k$.** $k$ is the local sample size for every unit's statistic. Small $k$ (3–4) makes local statistics noisy and sensitive to a single neighbor; large $k$ over-smooths and can bridge genuinely separate regions. For county-scale surveillance $k$ between 5 and 8 is typical. Because kNN fixes cardinality, it never produces an island — which is exactly why it is the standard tool for repairing one (see below).
- **Kernel bandwidth.** A fixed bandwidth treats dense and sparse regions identically; an adaptive bandwidth (set per unit from its $k$-th nearest neighbor) keeps the effective neighbor count stable across uneven density. Adaptive is almost always right for national health data where urban and frontier units coexist.

Whatever the parameter, tune it once, record it in the provenance spec, and never let it drift between the global test and the local decomposition.

## Edge Cases & Failure Modes

- **Islands / zero-neighbor units.** A unit with no neighbors has an empty row, so row-standardization divides by zero and its local statistic is undefined. libpysal surfaces these as `w.islands` and warns on construction. They are not a nuisance to suppress — they are a decision point. The full detection-and-repair workflow (kNN augmentation, union of contiguity and kNN) is covered in [Handling Island Polygons in Spatial Weights](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/handling-island-polygons-in-spatial-weights/).
- **Disconnected components.** Even with no islands, $W$ can split into two or more components with no edge between them (a mainland and an archipelago each internally connected). Global statistics computed across a disconnected graph mix incomparable populations. Detect components with a connected-components pass over the adjacency and decide deliberately whether to analyze them jointly or separately.
- **Self-neighbors and duplicate geometries.** Coincident or overlapping polygons (a common artifact of merging multi-source boundary files) can make a unit its own neighbor or inflate a neighbor's weight. Deduplicate geometries before construction; assert a zero diagonal after.
- **Memory at $N > 50\text{k}$.** A dense representation of $W$ is $O(n^2)$ and becomes infeasible past tens of thousands of units. Contiguity and kNN graphs are sparse by construction — keep them in libpysal's sparse form and never materialize the dense matrix. A distance band with a large threshold is the trap: it can densify to near all-pairs and exhaust memory. Cap the threshold, or switch to kNN, which bounds nonzeros at $nk$ regardless of geography.
- **Row-standardizing a binary distance band changes its meaning.** Row standardization is standard for contiguity and kNN, but for some kernel and distance applications the raw weight *is* the signal; standardizing it discards the decay magnitude. Decide the transform deliberately and record it in the spec.

Row-standardization is the step most often applied without comment, and it changes the question
the matrix answers rather than merely rescaling it:

<svg viewBox="0 0 700 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A four by four binary contiguity matrix beside its row-standardized form, showing each row rescaled to sum to one" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Row Standardization Rewrites What the Spatial Lag Means</title>
  <desc>Two four-by-four matrices side by side. On the left, a binary contiguity matrix whose rows contain zeros and ones and sum to two, three, three and two respectively. An arrow labelled transform equals R leads to the right-hand matrix, where each one has been divided by its row total, giving rows of 0.50, 0.33 and 0.50. Every row of the right matrix sums to exactly one, so the spatial lag becomes a weighted average of neighbours rather than a neighbour total.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="26" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The same neighbour graph, a different question</text>
  <text x="152" y="62" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor" opacity="0.85">binary contiguity W</text>
  <text x="512" y="62" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor" opacity="0.85">row-standardized W*</text>
  <text x="152" y="300" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">lag = sum of neighbour values</text>
  <text x="512" y="300" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">lag = mean of neighbour values</text>
  <!-- left grid -->
  <rect x="60" y="82" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/><text x="83" y="111" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.55">0</text>
  <rect x="106" y="82" width="46" height="46" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="129" y="111" text-anchor="middle" font-size="12" fill="currentColor">1</text>
  <rect x="152" y="82" width="46" height="46" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="175" y="111" text-anchor="middle" font-size="12" fill="currentColor">1</text>
  <rect x="198" y="82" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/><text x="221" y="111" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.55">0</text>
  <rect x="60" y="128" width="46" height="46" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="83" y="157" text-anchor="middle" font-size="12" fill="currentColor">1</text>
  <rect x="106" y="128" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/><text x="129" y="157" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.55">0</text>
  <rect x="152" y="128" width="46" height="46" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="175" y="157" text-anchor="middle" font-size="12" fill="currentColor">1</text>
  <rect x="198" y="128" width="46" height="46" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="221" y="157" text-anchor="middle" font-size="12" fill="currentColor">1</text>
  <rect x="60" y="174" width="46" height="46" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="83" y="203" text-anchor="middle" font-size="12" fill="currentColor">1</text>
  <rect x="106" y="174" width="46" height="46" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="129" y="203" text-anchor="middle" font-size="12" fill="currentColor">1</text>
  <rect x="152" y="174" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/><text x="175" y="203" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.55">0</text>
  <rect x="198" y="174" width="46" height="46" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="221" y="203" text-anchor="middle" font-size="12" fill="currentColor">1</text>
  <rect x="60" y="220" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/><text x="83" y="249" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.55">0</text>
  <rect x="106" y="220" width="46" height="46" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="129" y="249" text-anchor="middle" font-size="12" fill="currentColor">1</text>
  <rect x="152" y="220" width="46" height="46" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="175" y="249" text-anchor="middle" font-size="12" fill="currentColor">1</text>
  <rect x="198" y="220" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/><text x="221" y="249" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.55">0</text>
  <text x="252" y="111" font-size="9" fill="currentColor" opacity="0.7">= 2</text>
  <text x="252" y="157" font-size="9" fill="currentColor" opacity="0.7">= 3</text>
  <text x="252" y="203" font-size="9" fill="currentColor" opacity="0.7">= 3</text>
  <text x="252" y="249" font-size="9" fill="currentColor" opacity="0.7">= 2</text>
  <!-- transform arrow -->
  <line x1="300" y1="174" x2="404" y2="174" stroke="currentColor" stroke-width="1.6" opacity="0.6" marker-end="url(#rs-arr)"/>
  <defs>
    <marker id="rs-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="352" y="164" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">transform = &quot;R&quot;</text>
  <!-- right grid -->
  <rect x="420" y="82" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/><text x="443" y="111" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.55">0</text>
  <rect x="466" y="82" width="46" height="46" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="489" y="111" text-anchor="middle" font-size="10.5" fill="currentColor">.50</text>
  <rect x="512" y="82" width="46" height="46" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="535" y="111" text-anchor="middle" font-size="10.5" fill="currentColor">.50</text>
  <rect x="558" y="82" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/><text x="581" y="111" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.55">0</text>
  <rect x="420" y="128" width="46" height="46" fill="currentColor" fill-opacity="0.11" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="443" y="157" text-anchor="middle" font-size="10.5" fill="currentColor">.33</text>
  <rect x="466" y="128" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/><text x="489" y="157" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.55">0</text>
  <rect x="512" y="128" width="46" height="46" fill="currentColor" fill-opacity="0.11" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="535" y="157" text-anchor="middle" font-size="10.5" fill="currentColor">.33</text>
  <rect x="558" y="128" width="46" height="46" fill="currentColor" fill-opacity="0.11" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="581" y="157" text-anchor="middle" font-size="10.5" fill="currentColor">.33</text>
  <rect x="420" y="174" width="46" height="46" fill="currentColor" fill-opacity="0.11" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="443" y="203" text-anchor="middle" font-size="10.5" fill="currentColor">.33</text>
  <rect x="466" y="174" width="46" height="46" fill="currentColor" fill-opacity="0.11" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="489" y="203" text-anchor="middle" font-size="10.5" fill="currentColor">.33</text>
  <rect x="512" y="174" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/><text x="535" y="203" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.55">0</text>
  <rect x="558" y="174" width="46" height="46" fill="currentColor" fill-opacity="0.11" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="581" y="203" text-anchor="middle" font-size="10.5" fill="currentColor">.33</text>
  <rect x="420" y="220" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/><text x="443" y="249" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.55">0</text>
  <rect x="466" y="220" width="46" height="46" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="489" y="249" text-anchor="middle" font-size="10.5" fill="currentColor">.50</text>
  <rect x="512" y="220" width="46" height="46" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.2" opacity="0.6"/><text x="535" y="249" text-anchor="middle" font-size="10.5" fill="currentColor">.50</text>
  <rect x="558" y="220" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/><text x="581" y="249" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.55">0</text>
  <text x="612" y="111" font-size="9" fill="currentColor" opacity="0.7">= 1</text>
  <text x="612" y="157" font-size="9" fill="currentColor" opacity="0.7">= 1</text>
  <text x="612" y="203" font-size="9" fill="currentColor" opacity="0.7">= 1</text>
  <text x="612" y="249" font-size="9" fill="currentColor" opacity="0.7">= 1</text>
  <text x="350" y="322" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.7">Unit 1's two-neighbour context now counts as much as unit 2's three &#8212; the price of a comparable lag</text>
</svg>

The consequence for surveillance is concrete. Under the binary form, a tract surrounded by many
neighbours accumulates a larger lag purely because it has more neighbours, so the statistic
partly measures the geography rather than the disease. Under row-standardization, every unit
contributes a mean and the lag is comparable across the map — but the trade is that a unit with
two neighbours now weights each of them at 0.5, giving a single adjacent tract twice the leverage
it would carry in a densely connected part of the same map. Neither is free of distortion, so the
choice must be recorded next to the family and the standardization flag in the provenance record.

## Compliance & Audit Controls

The weights matrix is governed infrastructure, and the audit trail for it is small but non-negotiable:

- **Version the weights specification, not just the file.** The GAL/GWT file is an output; the reproducible contract is the family, parameters, transform, and the hash of the sorted input identifiers. Commit the spec to version control and attach `spec_sha256` to every artifact the weights produce.
- **Log island reconnections explicitly.** If any island was repaired, the audit record must state which units were reconnected and by what rule, because a manual reconnection is an analyst decision that changed the neighbor graph and therefore the results.
- **Pin and record `libpysal` and `geopandas` versions.** Contiguity extraction and index handling have changed across libpysal releases; a matrix is only reproducible against the version that built it.
- **Bind the transform to the artifact.** "Queen, row-standardized" and "Queen, binary" are different matrices that yield different statistics. Record `w.transform` in the provenance so a reviewer never has to guess.

## Implementation Checklist

- [ ] All layers reprojected to a documented projected/equal-area CRS before any distance or kNN weights
- [ ] Geometries repaired with `make_valid`; single geometry type asserted; duplicates removed
- [ ] Features sorted on a stable identifier so the row order of $W$ is reproducible
- [ ] Weights family chosen from the exposure model and unit geometry, and justified in writing
- [ ] Connectivity histogram inspected; mean/min/max neighbor counts sane for the geography
- [ ] `w.islands` checked; any reconnection logged with the reconnected units and rule
- [ ] Distance threshold or `k` recorded in the provenance spec
- [ ] Row-standardization (`transform = "R"`) applied deliberately and recorded
- [ ] Weights serialized to GAL/GWT and the spec hashed (SHA-256)
- [ ] The *same* `W` object passed to every downstream statistic, not rebuilt per method
- [ ] `libpysal` and `geopandas` versions pinned and recorded alongside the spec

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Construct a Spatial Weights Matrix for Areal Health Data",
  "description": "Build, validate, row-standardize, and provenance-hash a spatial weights matrix in libpysal so every downstream cluster statistic is reproducible.",
  "step": [
    { "@type": "HowToStep", "name": "Reproject and clean units", "text": "Reproject every layer to a documented projected CRS, repair geometries with make_valid, confirm a single geometry type, and sort on a stable identifier so the weights row order is reproducible." },
    { "@type": "HowToStep", "name": "Choose a weights family", "text": "Select Queen or Rook contiguity for boundary-mediated diffusion, distance-band or kernel for continuous exposure with a known range, or k-nearest-neighbor for highly unequal unit sizes, matching the exposure model to the geometry." },
    { "@type": "HowToStep", "name": "Build and row-standardize", "text": "Construct the chosen family in libpysal, set transform to R so each row sums to one, and inspect the connectivity histogram, mean neighbor count, and island list." },
    { "@type": "HowToStep", "name": "Resolve islands and components", "text": "Detect zero-neighbor units with w.islands and disconnected components, repair or partition them deliberately, and log every reconnection." },
    { "@type": "HowToStep", "name": "Serialize with provenance", "text": "Write the graph to GAL or GWT, hash the family, parameters, transform, and input identity as a SHA-256 spec hash, and attach it to every artifact the weights produce." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Should I use Queen or Rook contiguity for county health data?", "acceptedAnswer": { "@type": "Answer", "text": "Queen is the safer default for irregular administrative polygons because it counts units sharing only a vertex as neighbors, avoiding artificial gaps on near-gridded layers. Use Rook when vertex-only touches are digitization artifacts rather than real adjacency, such as rasterized or perfectly gridded units. Decide once, log the choice, and reuse the same matrix for every statistic." } },
    { "@type": "Question", "name": "Why must I row-standardize the weights matrix?", "acceptedAnswer": { "@type": "Answer", "text": "Without standardization, a unit with eight neighbors contributes eight times the raw spatial lag of a unit with one neighbor, so the lag reflects geography rather than the health signal. Row-standardization rescales each row to sum to one, turning the spatial lag into a weighted average of neighbor values on the same scale as the variable, which is what Moran's I and most spatial regressions assume." } },
    { "@type": "Question", "name": "Why must the CRS be projected before distance or kNN weights?", "acceptedAnswer": { "@type": "Answer", "text": "Distance-band, kNN, and kernel weights measure separation between centroids. On unprojected latitude and longitude that separation is in degrees, which correspond to different real distances at different latitudes, so a fixed threshold silently reaches farther near the equator than near the poles. Reproject to a projected or equal-area CRS so distances are in metres before building any distance-based weights." } },
    { "@type": "Question", "name": "What happens to a unit with no neighbors?", "acceptedAnswer": { "@type": "Answer", "text": "An island has an empty weights row, so row-standardization divides by zero and its local statistic is undefined, which biases global autocorrelation. libpysal reports these as w.islands. Resolve them deliberately by k-nearest-neighbor augmentation or a union of contiguity and kNN, and log which units were reconnected for the audit trail." } }
  ]
}
</script>

## Related Topics

- [Queen vs Rook Contiguity Weights in libpysal](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/queen-vs-rook-contiguity-weights-in-libpysal/) — how the vertex-neighbor rule changes neighbor cardinality and Moran's I.
- [Handling Island Polygons in Spatial Weights](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/handling-island-polygons-in-spatial-weights/) — detecting and repairing zero-neighbor units before they break standardization.
- [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) — the autocorrelation test that consumes the row-standardized weights directly.
- [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) — hotspot z-scores built on the same weights object.
- [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — the projection discipline that distance and kNN weights depend on.
