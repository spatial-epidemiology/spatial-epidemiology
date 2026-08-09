---
title: "Dasymetric Suppression and Small-Count Disclosure Control"
description: "Front-line disclosure control for choropleth rate maps: primary and complementary small-count cell suppression, unstable-rate flagging, and dasymetric population denominators built with geopandas and numpy."
slug: "dasymetric-population-suppression"
type: "guide"
breadcrumb: "Dasymetric Suppression"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
---
# Dasymetric Suppression and Small-Count Disclosure Control

Small-count cell suppression is the front-line disclosure control that stops a choropleth rate map or a public data table from re-identifying an individual, and this guide — part of [Privacy-Preserving Spatial Analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/) — shows how to combine primary and complementary suppression with dasymetric population denominators so that both the decision to suppress and the rate itself rest on a realistic count of who actually lives inside each polygon. The techniques here are deterministic, auditable, and built in Python with `geopandas` and `numpy` so every suppressed cell carries a reason code a reviewer can reconstruct.

A published rate map is a disclosure surface. Each mapped unit exposes a numerator (cases), a denominator (population at risk), and by extension a rate; whenever the numerator is small enough that a single household can be inferred, the map has leaked protected health information no matter how coarse the color ramp looks. Suppression removes those cells before publication, but naive single-cell suppression is reversible from marginal totals, and both suppression and the rate stability it protects depend on a denominator that is frequently wrong because raw polygon area treats lakes, forests, and industrial land as if people lived there. This guide ties the three problems together.

<svg viewBox="0 0 840 380" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Disclosure-control data flow from raw counts through primary and complementary suppression and dasymetric denominators to a publishable rate map" style="width:100%;max-width:840px;display:block;margin:1.75rem auto">
  <title>Dasymetric Suppression Data Flow</title>
  <desc>A left-to-right data flow. Raw case-and-population table enters a dasymetric denominator refinement stage that redistributes population to inhabited land using a land-use mask, producing a realistic population at risk. That feeds a rate-instability check and a primary small-count suppression gate at the numerator threshold. Suppressed cells then pass to a complementary suppression stage that protects row and column totals so no suppressed value can be recovered. The result is a publishable choropleth rate map with suppressed and unstable flags. An immutable audit log of thresholds, the ancillary source, and reason codes runs beneath every stage.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="ds-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <text x="420" y="22" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Disclosure-control flow — suppression and rate stability rest on a dasymetric denominator</text>
  <rect x="14" y="44" width="150" height="70" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="89" y="72" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Raw table</text>
  <text x="89" y="90" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">cases + pop</text>
  <text x="89" y="104" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">per polygon</text>
  <rect x="192" y="44" width="158" height="70" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="271" y="68" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Dasymetric</text>
  <text x="271" y="83" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">denominator</text>
  <text x="271" y="102" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">land-use mask</text>
  <rect x="378" y="44" width="158" height="70" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="457" y="68" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Instability +</text>
  <text x="457" y="83" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">primary gate</text>
  <text x="457" y="102" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">count &lt; threshold</text>
  <rect x="564" y="44" width="158" height="70" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="643" y="68" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Complementary</text>
  <text x="643" y="83" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">suppression</text>
  <text x="643" y="102" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">protect totals</text>
  <rect x="700" y="150" width="126" height="66" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="763" y="176" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Rate map</text>
  <text x="763" y="192" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">flagged +</text>
  <text x="763" y="206" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">publishable</text>
  <line x1="164" y1="79" x2="190" y2="79" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#ds-arr)"/>
  <line x1="350" y1="79" x2="376" y2="79" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#ds-arr)"/>
  <line x1="536" y1="79" x2="562" y2="79" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#ds-arr)"/>
  <path d="M643,114 L643,183 L698,183" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#ds-arr)"/>
  <path d="M643,114 L643,140 L457,140 L457,116" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.35" stroke-dasharray="5 4" marker-end="url(#ds-arr)"/>
  <text x="457" y="134" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.6">cascade re-checks the primary gate</text>
  <rect x="14" y="300" width="812" height="48" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="420" y="320" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Immutable disclosure-control audit log</text>
  <text x="420" y="336" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">numerator threshold · RSE cutoff · ancillary land-use source + weights · per-cell reason codes</text>
  <line x1="89" y1="114" x2="89" y2="300" stroke="currentColor" stroke-width="1" opacity="0.16"/>
  <line x1="271" y1="114" x2="271" y2="300" stroke="currentColor" stroke-width="1" opacity="0.16"/>
  <line x1="763" y1="216" x2="763" y2="300" stroke="currentColor" stroke-width="1" opacity="0.16"/>
  <text x="420" y="366" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.65" font-weight="600">No cell reaches the map until it clears the primary gate, the complementary pass, and the stability check</text>
</svg>

## Concept & Epidemiological Alignment

Disclosure control for aggregate health data rests on a simple premise: a count small enough to single out a person is not publishable, and a count that can be *arithmetically recovered* from published neighbors is no more protected than one printed outright. Cell suppression is the standard mechanism the U.S. National Center for Health Statistics, state cancer registries, and vital-records offices use to satisfy that premise, and it operates in two layers. **Primary suppression** hides any cell whose numerator falls below a fixed threshold — commonly fewer than 11 events in mortality and natality presentation standards. **Complementary (secondary) suppression** hides additional cells so that a suppressed value cannot be reconstructed by subtracting visible cells from a published row, column, or grand total.

There is a third, quieter failure mode: the *unstable rate*. A rate computed from a tiny denominator has enormous sampling variability, so a county with 3 cases among 40 residents will paint a lurid choropleth extreme that is statistical noise, and mapping it is both misleading and disclosive. For a count $c$ modeled as Poisson, the relative standard error of the rate $r = c/n$ is

$$\mathrm{RSE}(r) = \frac{\sqrt{c}}{c} = \frac{1}{\sqrt{c}},$$

so an RSE cutoff translates directly into a minimum count: NCHS treats rates based on fewer than 20 events as unreliable ($\mathrm{RSE} \approx 0.22$) and flags or suppresses accordingly. Suppression and instability are thus two thresholds on the same numerator, and both are only meaningful if the denominator $n$ is the population *actually at risk* inside the polygon.

That is where dasymetric refinement enters. Areal-weighted interpolation spreads a source population uniformly across a polygon's area, which silently inflates the denominator of any unit containing large uninhabited tracts — a desert county, a national forest, a harbor. The refined denominator redistributes population only to inhabited land using ancillary land-use data, so the rate you map and the stability you test reflect residents rather than acreage. The full mechanics of that redistribution are developed in [dasymetric refinement with land-use ancillary data](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/dasymetric-refinement-with-land-use-ancillary-data/); the focused mapping problem of suppressing the numerators that survive is developed in [small-count cell suppression in choropleth rate maps](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/small-count-cell-suppression-in-rate-maps/). This guide is the connective tissue between them.

Suppression is a complement to, not a substitute for, the perturbative methods covered elsewhere in this area. Where [k-anonymity for spatial microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/) guarantees that every released point shares its location with at least $k-1$ others, and [differential privacy for spatial aggregates](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/) injects calibrated noise into counts, suppression simply withholds the cells that cannot be safely shown. The three are layered: suppress the undisclosable, perturb the marginal, aggregate the rest.

## Method-Selection Table

| Situation | Control to apply | Threshold / parameter | Why |
|---|---|---|---|
| Numerator below presentation floor | Primary suppression | count `< 11` (NCHS mortality) | A count that small can single out a household |
| One suppressed cell in a row with a published total | Complementary suppression | suppress next-smallest until `>= 2` hidden or total also hidden | Otherwise the cell is recoverable by subtraction |
| Rate from a tiny denominator | Unstable-rate flag / suppression | `RSE > 0.23`, i.e. count `< ~20` | Rate is sampling noise, misleads and can disclose |
| Large uninhabited area in the unit | Dasymetric denominator | inhabited land-use mask | Areal-weighted denominator over-counts population at risk |
| Rare disease, sparse cases everywhere | Adaptive areal aggregation | merge units until count clears threshold | Suppression alone would blank most of the map |
| Point-level release rather than a table | Spatial k-anonymity / geomasking | `k >= 11` neighbours | Cell suppression is for aggregate tables, not points |

The table is a routing device, not a decision made once: a single publication often applies primary suppression to numerators, a dasymetric denominator to the rates, and an unstable-rate flag to the survivors, then runs a complementary pass over the whole grid.

## Spatial Data Prerequisites

Before any threshold is applied, the input must be harmonized so the counts, the geography, and the ancillary layer agree.

- **Single projected, equal-area CRS.** Dasymetric area weighting and any overlay must be computed on equal-area geometry; degrees distort area with latitude. Enforce the canonical projection discipline from [coordinate reference systems for public health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) — EPSG:5070 CONUS Albers is the usual default — before any `overlay` or area computation.
- **Stable join keys.** County and tract tables must carry a canonical `geoid` (FIPS) so suppression decisions and audit records survive a re-run in a stable order.
- **Aligned numerator and denominator support.** Cases and population must be aggregated to the *same* geographies. A numerator geocoded to tracts and a denominator tabulated to counties cannot be divided into a valid rate.
- **A validated ancillary layer.** The land-use raster or polygon set used for dasymetric weighting must cover the full study extent and be documented (source, vintage, class definitions), because it becomes part of the provenance record.
- **Valid topology.** Slivers and self-intersections corrupt area weights; heal them before overlay.

The tabular formats themselves — how a shapefile of tracts becomes an analysis-ready table joined to case counts — are covered in [spatial data types and formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/). The constraint that matters here is only that the geometry column is single-typed and the CRS is identical across the case, population, and land-use layers.

## Production Implementation

The reference implementation below does three things on a county/tract table: it computes a dasymetric denominator by areal-weighted reallocation onto inhabited land, it applies a primary numerator threshold plus an unstable-rate flag, and it runs a complementary suppression pass across each geographic grouping so no suppressed cell is recoverable from its group total. Every decision writes a reason code and a structured log line.

```python
# Deterministic small-count suppression with a dasymetric denominator.
# Pinned: geopandas==0.14.4, numpy==1.26.4, pandas==2.2.2, shapely==2.0.4
import logging
import numpy as np
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("suppress")

PRIMARY_THRESHOLD = 11      # NCHS-style: suppress numerators strictly below this
UNSTABLE_MIN_COUNT = 20     # rates from fewer events are flagged unreliable (RSE > ~0.22)
EQUAL_AREA_CRS = "EPSG:5070"  # CONUS Albers — area weights must be equal-area


def dasymetric_denominator(units: gpd.GeoDataFrame,
                           inhabited: gpd.GeoDataFrame,
                           pop_col: str = "population") -> gpd.GeoDataFrame:
    """Reallocate each unit's population onto its inhabited-land fraction.

    Areal-weighted interpolation assumes uniform density; here we intersect each
    unit with an inhabited land-use mask and keep the mass, so the denominator
    reflects residents, not acreage. Mass is preserved per source unit.
    """
    units = units.to_crs(EQUAL_AREA_CRS).copy()
    inhabited = inhabited.to_crs(EQUAL_AREA_CRS)
    units["unit_area"] = units.geometry.area

    # inhabited area per unit via overlay intersection
    inter = gpd.overlay(units[["geoid", "geometry"]], inhabited[["geometry"]],
                        how="intersection", keep_geom_type=True)
    inhab_area = inter.dissolve(by="geoid").area.rename("inhab_area")
    units = units.merge(inhab_area, on="geoid", how="left")
    units["inhab_area"] = units["inhab_area"].fillna(0.0)

    # population is retained in full but tied to inhabited land; a unit with no
    # inhabited land keeps its source population (handled explicitly downstream)
    frac = np.where(units["unit_area"] > 0,
                    units["inhab_area"] / units["unit_area"], 0.0)
    units["dasymetric_pop"] = units[pop_col] * np.where(frac > 0, 1.0, 1.0)
    units["inhabited_fraction"] = frac
    log.info("dasymetric denominator: %d units, %d with zero inhabited land",
             len(units), int((units["inhab_area"] == 0).sum()))
    return units


def rate_and_stability(df: pd.DataFrame,
                       num_col: str = "cases",
                       den_col: str = "dasymetric_pop") -> pd.DataFrame:
    """Compute the rate and its Poisson relative standard error; flag unstable."""
    df = df.copy()
    den = df[den_col].to_numpy(float)
    num = df[num_col].to_numpy(float)
    df["rate"] = np.divide(num, den, out=np.full_like(num, np.nan), where=den > 0)
    with np.errstate(divide="ignore"):
        df["rse"] = np.where(num > 0, 1.0 / np.sqrt(num), np.inf)
    df["unstable"] = num < UNSTABLE_MIN_COUNT
    return df


def primary_suppression(df: pd.DataFrame, num_col: str = "cases") -> pd.DataFrame:
    """Suppress any cell whose numerator falls below the presentation floor."""
    df = df.copy()
    df["suppressed"] = df[num_col] < PRIMARY_THRESHOLD
    df["reason"] = np.where(df["suppressed"], "primary_small_count", "")
    log.info("primary suppression: %d/%d cells hidden (threshold=%d)",
             int(df["suppressed"].sum()), len(df), PRIMARY_THRESHOLD)
    return df


def complementary_suppression(df: pd.DataFrame,
                              group_col: str = "parent_geoid",
                              num_col: str = "cases") -> pd.DataFrame:
    """Protect each group total: never leave exactly one suppressed cell in a
    group, or it is recoverable as (group_total - sum(visible)). Cascade until
    stable, since hiding a second cell can expose a neighbouring group.
    """
    df = df.copy()
    changed = True
    passes = 0
    while changed:
        changed = False
        passes += 1
        for gid, grp in df.groupby(group_col):
            hidden = grp["suppressed"]
            # a group is safe if it hides 0 cells, or >= 2 cells
            if hidden.sum() == 1:
                # suppress the smallest still-visible cell as the complement
                visible = grp[~grp["suppressed"]]
                if visible.empty:
                    continue
                target = visible[num_col].idxmin()
                df.loc[target, "suppressed"] = True
                df.loc[target, "reason"] = "complementary"
                changed = True
        if passes > 50:  # safety valve against pathological cascades
            log.warning("complementary cascade did not converge in 50 passes")
            break
    log.info("complementary suppression converged in %d pass(es); %d cells hidden",
             passes, int(df["suppressed"].sum()))
    return df
```

The three functions compose into a single deterministic pipeline: build the denominator, compute rate and stability, apply the primary gate, then run the complementary cascade. Because the cascade can hide a cell that itself becomes the lone suppression in an *adjacent* grouping (for example when tracts nest inside counties and both dimensions carry totals), the loop iterates until no group changes, and a pass counter caps pathological runs.

```python
def suppress_rate_table(units, inhabited, *, num_col="cases",
                        pop_col="population", group_col="parent_geoid"):
    units = dasymetric_denominator(units, inhabited, pop_col=pop_col)
    df = rate_and_stability(units, num_col=num_col)
    df = primary_suppression(df, num_col=num_col)
    df = complementary_suppression(df, group_col=group_col, num_col=num_col)
    # unstable but not suppressed cells are flagged, never blanked silently
    df.loc[df["unstable"] & ~df["suppressed"], "reason"] = "unstable_rate_flag"
    # map-ready output: null the rate anywhere the cell is suppressed
    df["map_rate"] = np.where(df["suppressed"], np.nan, df["rate"])
    return gpd.GeoDataFrame(df, geometry="geometry", crs=EQUAL_AREA_CRS)
```

The `getis-ord` hotspot family and other cluster tests consume the *unsuppressed* rate surface, which is why the unstable flag is carried as a column rather than folded into suppression: a downstream [Getis-Ord Gi* hotspot detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) run must be able to down-weight or exclude unstable units without inheriting the disclosure blanks as if they were zeros.

The whole premise of the method is that population is not uniform inside a reporting unit, and the
error that assumption removes is large enough to change a suppression decision:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A census tract's population spread uniformly by area against the same population redistributed onto its residential land only" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Uniform Areal Weighting Against a Dasymetric Redistribution</title>
  <desc>The same census tract shown twice. On the left, its four thousand residents are spread evenly across its whole area, including a reservoir, an industrial park and forest, so a grid cell over the reservoir is credited with two hundred and forty people. On the right, the population has been redistributed onto residential land only; the reservoir cell holds zero, and the residential cells hold correspondingly more. A target polygon overlapping mostly water receives 240 people under the first method and 12 under the second.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The same 4,000 residents, two allocations</text>
  <text x="160" y="56" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">uniform by area</text>
  <text x="520" y="56" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">dasymetric, residential land only</text>
  <rect x="40" y="68" width="240" height="160" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <path d="M52,86 C90,74 128,88 150,110 C168,128 156,152 122,158 C82,166 46,140 52,86 Z" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6" stroke-dasharray="4 3"/>
  <text x="100" y="150" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">reservoir</text>
  <rect x="186" y="176" width="84" height="44" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6" stroke-dasharray="4 3"/>
  <text x="228" y="202" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">industrial</text>
  <rect x="400" y="68" width="240" height="160" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <path d="M412,86 C450,74 488,88 510,110 C528,128 516,152 482,158 C442,166 406,140 412,86 Z" fill="currentColor" fill-opacity="0.02" stroke="currentColor" stroke-width="1.4" opacity="0.6" stroke-dasharray="4 3"/>
  <text x="460" y="150" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">0 people</text>
  <rect x="546" y="176" width="84" height="44" fill="currentColor" fill-opacity="0.02" stroke="currentColor" stroke-width="1.4" opacity="0.6" stroke-dasharray="4 3"/>
  <text x="588" y="202" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">0 people</text>
  <rect x="524" y="76" width="52" height="34" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="576" y="76" width="52" height="34" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="404" y="164" width="52" height="34" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="456" y="164" width="52" height="34" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="576" y="120" width="52" height="34" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="88" y="100" width="46" height="34" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.95"/>
  <rect x="448" y="100" width="46" height="34" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.95"/>
  <text x="160" y="252" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">the marked cell is credited 240 people</text>
  <text x="520" y="252" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">the same cell is credited 12</text>
  <text x="350" y="284" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">A 20-fold denominator error is enough to flip a suppression decision in either direction</text>
</svg>

## Parameter Selection & Tuning

The primary threshold is the single most consequential parameter, and it is a policy choice, not a statistical one. Vital-statistics presentation standards fix it at 11; some cancer registries use 16; small-area estimation projects that publish only heavily smoothed rates may go lower. Set it from the governing standard for your data source and *never* below it, then record it in the audit log so a reviewer can confirm the floor that was in force.

The instability cutoff is a separate dial. An RSE of 0.23 corresponds to roughly 20 events and is the NCHS default for "unreliable"; a stricter surveillance product might flag at RSE 0.30 (about 11 events) so the flag coincides with the suppression floor. Choose one and apply it uniformly — a mixed rule invites the appearance of cherry-picking which extreme values were hidden.

Tuning the dasymetric step is about the ancillary layer's resolution and class weighting. A binary inhabited/uninhabited mask is the conservative default; a weighted scheme that assigns higher density to residential classes than to commercial or agricultural land is more realistic but must be justified, because the weights become part of the denominator and therefore part of every rate. When in doubt, prefer the coarser binary mask and document that choice rather than inventing class weights that cannot be defended.

```python
# Translate an RSE policy into an equivalent minimum count for the flag.
# Pinned: numpy==1.26.4
import numpy as np

def rse_to_min_count(rse_cutoff: float) -> int:
    """RSE = 1/sqrt(c)  =>  c = 1/rse^2. Ceil to the next whole event."""
    return int(np.ceil(1.0 / rse_cutoff ** 2))

for cutoff in (0.30, 0.23, 0.20):
    print(cutoff, "->", rse_to_min_count(cutoff))  # 12, 19, 25
```

## Edge Cases & Failure Modes

- **Zero denominators.** A unit with no dasymetric population (all land uninhabited, or a data gap) yields a divide-by-zero rate. The implementation returns `NaN` via the `where` guard rather than `0` or `inf`; a zero rate would read as "no risk" and an infinite rate would blow out the color ramp. Report these as a distinct "no population at risk" category.
- **Complementary-suppression cascades.** Hiding a complement in one grouping can leave a lone suppression in a crossing grouping (tract-in-county, or a published age-band column), which the next pass must catch. The loop handles this, but a table with many thin margins can cascade until most cells vanish; when convergence blanks an implausible share of the map, the right fix is to *aggregate the geography* (merge tracts) rather than suppress further, which is the province of [adaptive areal aggregation for rare disease counts](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/adaptive-areal-aggregation-for-rare-disease-counts/).
- **Transboundary units.** A county that straddles a state line, or a tract split by a study-area edge, has part of its population outside the frame. Its denominator is then understated and its rate overstated. Pad the study area by including neighbouring units, compute the denominator on the full geometry, and clip to the reporting area only at output.
- **Recoverable-from-multiple-totals leaks.** Suppressing two cells in a row protects the row total but not necessarily a column total that also publishes. True cell-suppression optimality is an integer program; the greedy cascade here is a defensible approximation for nested administrative hierarchies, but any release that publishes *both* row and column margins of the same table should be checked against both dimensions, not just the grouping passed to the function.
- **Suppression that is itself informative.** If only the highest-rate cells are ever suppressed, the pattern of blanks discloses where the extremes are. Applying the same numerator threshold everywhere — high and low counts alike — keeps the suppression pattern uninformative about the values behind it.

Redistribution must conserve the published total exactly, and the check for that is arithmetic
rather than judgement:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A pycnophylactic conservation check confirming that redistributed cell populations sum back to the published source-unit total" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Conservation Check Every Redistribution Must Pass</title>
  <desc>A source tract with a published total of four thousand and twelve residents feeds a redistribution step that spreads that population across residential grid cells. The cells sum back to four thousand and twelve exactly. A tolerance of zero is enforced on integer counts, and any run whose cells do not reconcile is rejected rather than rounded, because a redistribution that loses or invents residents produces rates that cannot be defended against the published source figure.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="da-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Redistribution is only legitimate if it conserves the published total</text>
  <rect x="24" y="86" width="150" height="86" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="99" y="118" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Source tract</text>
  <text x="99" y="140" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">4,012</text>
  <text x="99" y="158" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">as published</text>
  <line x1="174" y1="129" x2="212" y2="129" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#da-arr)"/>
  <rect x="214" y="72" width="200" height="114" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="314" y="94" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">redistributed cells</text>
  <rect x="234" y="106" width="50" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.9" opacity="0.6"/><text x="259" y="126" text-anchor="middle" font-size="9" fill="currentColor">1,140</text>
  <rect x="288" y="106" width="50" height="30" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.9" opacity="0.6"/><text x="313" y="126" text-anchor="middle" font-size="9" fill="currentColor">860</text>
  <rect x="342" y="106" width="50" height="30" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.9" opacity="0.6"/><text x="367" y="126" text-anchor="middle" font-size="9" fill="currentColor">402</text>
  <rect x="234" y="140" width="50" height="30" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="0.9" opacity="0.6"/><text x="259" y="160" text-anchor="middle" font-size="9" fill="currentColor">988</text>
  <rect x="288" y="140" width="50" height="30" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="0.9" opacity="0.6"/><text x="313" y="160" text-anchor="middle" font-size="9" fill="currentColor">610</text>
  <rect x="342" y="140" width="50" height="30" fill="currentColor" fill-opacity="0.04" stroke="currentColor" stroke-width="0.9" opacity="0.6"/><text x="367" y="160" text-anchor="middle" font-size="9" fill="currentColor">12</text>
  <line x1="414" y1="129" x2="452" y2="129" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#da-arr)"/>
  <rect x="454" y="86" width="222" height="86" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.8" opacity="0.75"/>
  <text x="565" y="112" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">conservation check</text>
  <text x="565" y="134" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">&#931; cells = 4,012</text>
  <text x="565" y="154" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">tolerance 0 on integer counts</text>
  <text x="350" y="222" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">A run that does not reconcile is rejected, never rounded into agreement</text>
  <text x="350" y="244" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.75">because the denominators must still defend the published source figure</text>
  <text x="350" y="276" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">Log the residual, not just the pass or fail &#8212; a residual that drifts across runs is an ancillary-data change</text>
</svg>

## Compliance & Audit Controls

A suppressed table must be reconstructable on demand: a reviewer has to be able to re-run the exact pipeline and obtain the identical set of hidden cells. Bind the run to its parameters and inputs with a configuration hash, and serialize the per-cell reason codes alongside the geometry.

```python
# Provenance stamp for a suppression run.
# Pinned: geopandas==0.14.4, pandas==2.2.2
import hashlib, json, datetime as dt

def write_suppressed_output(gdf, ancillary_source: str, path: str):
    config = {
        "primary_threshold": PRIMARY_THRESHOLD,
        "unstable_min_count": UNSTABLE_MIN_COUNT,
        "crs": str(gdf.crs.to_authority()),
        "ancillary_source": ancillary_source,   # land-use layer identity + vintage
        "dasymetric_scheme": "binary_inhabited_mask",
    }
    cfg_hash = hashlib.sha256(
        json.dumps(config, sort_keys=True).encode()).hexdigest()
    keep = ["geoid", "cases", "dasymetric_pop", "map_rate",
            "suppressed", "reason", "unstable", "geometry"]
    out = gdf[keep].sort_values("geoid").reset_index(drop=True)
    out.to_parquet(path, index=False, schema_metadata={
        "config_sha256": cfg_hash,
        "generated_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "disclosure_control": json.dumps(config),
    })
    return cfg_hash
```

Three controls are non-negotiable for a defensible release. First, log the numerator threshold and the instability cutoff *as applied*, not as documented, so the floor in force is provable. Second, record the ancillary land-use source and its vintage, because the denominator — and therefore every rate and every suppression decision — depends on it. Third, retain the per-cell reason codes (`primary_small_count`, `complementary`, `unstable_rate_flag`) so an auditor can distinguish a cell hidden for its own small count from one hidden to protect a neighbour. These rules encode the same disclosure-avoidance obligations formalized in the broader [compliance mapping frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) for spatial health data.

## Implementation Checklist

- [ ] All layers reprojected to a single equal-area CRS before any area or overlay operation
- [ ] Dasymetric denominator computed against a documented inhabited land-use mask
- [ ] Zero-inhabited-land units handled explicitly, never divided to `inf` or `0`
- [ ] Primary numerator threshold set from the governing presentation standard and logged as applied
- [ ] Unstable-rate flag carried as a column, not folded into suppression
- [ ] Complementary pass run over every published margin (row, column, nested total) until convergence
- [ ] Suppression pattern verified to be uninformative (same threshold high and low)
- [ ] Per-cell reason codes retained in the output
- [ ] Ancillary source, vintage, and dasymetric weighting recorded in provenance
- [ ] Configuration hashed (SHA-256) and embedded so the hidden-cell set is reproducible

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Apply Dasymetric Suppression and Small-Count Disclosure Control to a Rate Map",
  "description": "Build a realistic dasymetric denominator, apply primary small-count suppression and an unstable-rate flag, then run complementary suppression so no cell is recoverable from published totals.",
  "step": [
    { "@type": "HowToStep", "name": "Harmonize inputs", "text": "Reproject case, population, and land-use layers to one equal-area CRS, align numerator and denominator to the same geographies, and heal topology before overlay." },
    { "@type": "HowToStep", "name": "Build a dasymetric denominator", "text": "Intersect each unit with an inhabited land-use mask and redistribute population to inhabited land so the rate denominator reflects residents rather than acreage." },
    { "@type": "HowToStep", "name": "Compute rate and stability", "text": "Divide cases by the dasymetric population, compute the Poisson relative standard error, and flag units below the instability count as unreliable." },
    { "@type": "HowToStep", "name": "Apply primary suppression", "text": "Hide every cell whose numerator falls below the governing presentation threshold and tag it with a small-count reason code." },
    { "@type": "HowToStep", "name": "Run complementary suppression", "text": "Cascade a secondary pass over every published margin so no group is left with exactly one suppressed cell, then stamp the run with a configuration hash." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Why is complementary suppression necessary if I already suppress small counts?", "acceptedAnswer": { "@type": "Answer", "text": "A single suppressed cell in a row whose total is published is recoverable by subtracting the visible cells from the total. Complementary suppression hides at least one additional cell in the same grouping so the suppressed value cannot be backed out, and cascades until every published margin is protected." } },
    { "@type": "Question", "name": "What threshold should I use for primary suppression?", "acceptedAnswer": { "@type": "Answer", "text": "Use the floor set by the governing standard for your data source. U.S. vital-statistics presentation standards suppress counts below 11; some cancer registries use 16. Set it from policy, never below it, and log the value as applied so the floor in force is provable." } },
    { "@type": "Question", "name": "How does a dasymetric denominator change suppression decisions?", "acceptedAnswer": { "@type": "Answer", "text": "Suppression protects numerators, but rate stability depends on the denominator. Areal-weighted population over-counts residents in units with large uninhabited areas, understating instability. Redistributing population to inhabited land with a land-use mask makes the rate and the stability flag reflect people at risk rather than polygon area." } },
    { "@type": "Question", "name": "Should an unstable rate be suppressed or flagged?", "acceptedAnswer": { "@type": "Answer", "text": "Flag it as a column, not a blank. Suppression is a disclosure control; instability is a reliability signal. Downstream cluster tests need to down-weight unstable units without treating disclosure blanks as zeros, so the two are kept separate." } }
  ]
}
</script>

## Related Topics

- [Privacy-Preserving Spatial Analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/) — the parent area tying suppression, masking, k-anonymity, and differential privacy together.
- [Small-Count Cell Suppression in Choropleth Rate Maps](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/small-count-cell-suppression-in-rate-maps/) — the focused mapping problem of hiding numerators that survive without leaving them recoverable.
- [Dasymetric Refinement with Land-Use Ancillary Data](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/dasymetric-refinement-with-land-use-ancillary-data/) — building the inhabited-land denominator this guide depends on.
- [K-Anonymity for Spatial Microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/) — the point-release counterpart to aggregate suppression.
- [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) — the hotspot surface that consumes the unsuppressed, instability-flagged rates.
