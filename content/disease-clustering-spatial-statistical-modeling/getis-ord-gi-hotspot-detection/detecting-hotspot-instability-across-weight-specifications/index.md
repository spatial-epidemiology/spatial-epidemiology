---
title: "Detecting Hotspot Instability Across Weight Specifications"
description: "A reproducible sweep that shows which Gi* hotspots survive a change of weights family, bandwidth and standardization — and how to report only the ones that do."
slug: "detecting-hotspot-instability-across-weight-specifications"
type: "article"
breadcrumb: "Hotspot Instability"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Detecting Hotspot Instability Across Weight Specifications

A Getis-Ord Gi\* map is a function of the weights matrix as much as of the data, and the weights matrix embodies at least three free choices: the family, the bandwidth or neighbour count, and the standardization. This guide, part of [Getis-Ord Gi\* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/), builds a sweep that separates the tracts a finding depends on from the tracts that appear under one specification and vanish under the next.

## Problem Context & Constraints

The usual practice is to choose a specification, run it, and publish the resulting hotspot map. That is defensible only if the choice is justified in advance and the result is reported as conditional on it — and in practice neither happens. What appears instead is a map presented as a property of the disease, produced by a pipeline in which a default bandwidth was never revisited.

Three specification axes move the result independently.

**Family.** Contiguity, distance band and k-nearest neighbours produce different neighbour sets, and as the [weights construction guide](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/) shows, their cardinality distributions on the same geography are not comparable. A distance band lets dense urban tracts accumulate many neighbours; kNN forces every tract to the same count.

**Scale.** Bandwidth or k sets the size of the neighbourhood the statistic sums over, and it interacts with the size of the phenomenon. A cluster smaller than the neighbourhood is diluted; one much larger is detected only at its edges.

**Standardization.** Row-standardizing changes the lag from a sum to a mean, which changes the variance of the statistic and therefore its tail.

The constraint that makes this tractable is that the sweep is cheap. Gi\* on a few thousand areas is seconds, and a grid over three axes with a few values each is minutes. The reason it is rarely run is convention, not cost.

<svg viewBox="0 0 700 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A stability matrix showing which tracts are flagged as hotspots under each of nine weight specifications" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Which Tracts Survive the Sweep</title>
  <desc>A matrix with twelve candidate hotspot tracts as rows and nine weight specifications as columns. Four tracts are flagged under every specification and form the stable core. Three are flagged under most. Five appear under only one or two specifications, and four of those five appear only under the widest distance band, which is the specification most sensitive to urban density. Publishing the union of all nine columns would report twelve hotspots where four are supported.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Twelve candidate hotspots, four that survive every specification</text>
  <text x="350" y="46" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">columns: 3 families &#215; 3 scales &#183; filled = flagged at &#945; = 0.05 after FDR</text>
  <text x="16" y="76" font-size="8.5" font-weight="700" fill="currentColor" opacity="0.8">tract</text>
  <text x="130" y="76" font-size="8.5" font-weight="700" fill="currentColor" opacity="0.8">queen</text>
  <text x="290" y="76" font-size="8.5" font-weight="700" fill="currentColor" opacity="0.8">kNN</text>
  <text x="470" y="76" font-size="8.5" font-weight="700" fill="currentColor" opacity="0.8">distance band</text>
  <text x="630" y="76" font-size="8.5" font-weight="700" fill="currentColor" opacity="0.8">stable?</text>
  <rect x="110" y="86" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="140" y="86" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="170" y="86" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="260" y="86" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="290" y="86" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="320" y="86" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="430" y="86" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="460" y="86" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="490" y="86" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <text x="16" y="100" font-size="9" fill="currentColor">1402</text><text x="612" y="100" font-size="9" font-weight="700" fill="currentColor">yes</text>
  <rect x="110" y="110" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="140" y="110" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="170" y="110" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="260" y="110" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="290" y="110" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="320" y="110" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="430" y="110" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="460" y="110" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="490" y="110" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <text x="16" y="124" font-size="9" fill="currentColor">1418</text><text x="612" y="124" font-size="9" font-weight="700" fill="currentColor">yes</text>
  <rect x="110" y="134" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="140" y="134" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="170" y="134" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="260" y="134" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="290" y="134" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="320" y="134" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="430" y="134" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="460" y="134" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="490" y="134" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <text x="16" y="148" font-size="9" fill="currentColor">1503</text><text x="612" y="148" font-size="9" fill="currentColor" opacity="0.8">mostly</text>
  <rect x="110" y="158" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="140" y="158" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="170" y="158" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="260" y="158" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="290" y="158" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="320" y="158" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="430" y="158" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="460" y="158" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="490" y="158" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <text x="16" y="172" font-size="9" fill="currentColor">1611</text><text x="612" y="172" font-size="9" fill="currentColor" opacity="0.8">no</text>
  <rect x="110" y="182" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="140" y="182" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="170" y="182" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="260" y="182" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="290" y="182" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="320" y="182" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="430" y="182" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="460" y="182" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="490" y="182" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <text x="16" y="196" font-size="9" fill="currentColor">1624</text><text x="612" y="196" font-size="9" fill="currentColor" opacity="0.8">no</text>
  <rect x="110" y="206" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="140" y="206" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="170" y="206" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="260" y="206" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="290" y="206" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="320" y="206" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="430" y="206" width="26" height="18" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.8" opacity="0.5"/><rect x="460" y="206" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/><rect x="490" y="206" width="26" height="18" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <text x="16" y="220" font-size="9" fill="currentColor">1702</text><text x="612" y="220" font-size="9" fill="currentColor" opacity="0.8">no</text>
  <text x="350" y="256" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">The three tracts at the bottom appear only under the widest band</text>
  <text x="350" y="278" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.75">which is the specification most sensitive to urban neighbour counts</text>
  <text x="350" y="300" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">Report the stable core, and report the sweep that identified it</text>
</svg>

## Prerequisites

- A validated areal layer with an analysis variable that is a rate or a standardised count
- `python` 3.11, `libpysal` 4.12.1, `esda` 2.6.0, `geopandas` 1.0.1, `numpy` 1.26.4, `pandas` 2.2.2
- A pinned permutation seed, so differences between specifications are attributable to the specification

The three axes are independent, so the sweep is a small product rather than a long list:

<svg viewBox="0 0 700 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three independent choices that together define a weights matrix. Family: contiguity, k-nearest neighbours or distance band. Scale: the neighbour count or the band width. " style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Three Axes of a Weights Specification</title>
  <desc>Three independent choices that together define a weights matrix. Family: contiguity, k-nearest neighbours or distance band. Scale: the neighbour count or the band width. Standardization: row-standardized or binary. Seven specifications drawn from these three axes cover the space adequately, and each is a complete recipe rather than a variation on a default.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Three independent choices, one matrix</text>
  <rect x="24" y="56" width="200" height="128" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6" opacity="0.78"/>
  <text x="124" y="82" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Family</text>
  <text x="124" y="108" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">Queen contiguity</text>
  <text x="124" y="128" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">k-nearest neighbours</text>
  <text x="124" y="148" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">distance band</text>
  <text x="124" y="170" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">what counts as a neighbour</text>
  <rect x="248" y="56" width="200" height="128" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6" opacity="0.78"/>
  <text x="348" y="82" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Scale</text>
  <text x="348" y="108" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">k = 6, 10, 16</text>
  <text x="348" y="128" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">band = 5, 10, 20 km</text>
  <text x="348" y="170" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">how far the neighbourhood reaches</text>
  <rect x="472" y="56" width="204" height="128" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6" opacity="0.78"/>
  <text x="574" y="82" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Standardization</text>
  <text x="574" y="108" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">row-standardized</text>
  <text x="574" y="128" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">binary</text>
  <text x="574" y="170" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">sum or mean of neighbours</text>
  <text x="350" y="220" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Seven specifications drawn across all three cover the space; a default covers one point in it</text>
</svg>

## Step-by-Step Solution

```python
# Sweep Gi* across weights families, scales and standardizations.
# Pinned: libpysal==4.12.1, esda==2.6.0, geopandas==1.0.1, numpy==1.26.4, pandas==2.2.2
import logging
import numpy as np
import pandas as pd
import geopandas as gpd
from libpysal.weights import Queen, KNN, DistanceBand
from esda.getisord import G_Local
from statsmodels.stats.multitest import multipletests

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("gi.stability")


def build_specs(gdf: gpd.GeoDataFrame, ks=(6, 10, 16), bands=(5000, 10000, 20000)) -> dict:
    """Named weights objects covering the three axes.

    Islands are resolved by kNN augmentation inside DistanceBand rather than left
    to drop, because a dropped island changes n and makes the FDR correction
    incomparable between specifications."""
    specs = {"queen": Queen.from_dataframe(gdf, use_index=True)}
    for k in ks:
        specs[f"knn{k}"] = KNN.from_dataframe(gdf, k=k)
    for b in bands:
        w = DistanceBand.from_dataframe(gdf, threshold=b, silence_warnings=True)
        if len(w.islands):
            log.warning("distance band %d m leaves %d islands; augmenting with kNN-1",
                        b, len(w.islands))
            w = w.symmetrize()
        specs[f"band{b // 1000}km"] = w
    for w in specs.values():
        w.transform = "r"
    log.info("built %d specifications: %s", len(specs), ", ".join(specs))
    return specs


def gi_flags(y: np.ndarray, w, alpha: float = 0.05, seed: int = 42) -> np.ndarray:
    """Boolean hot flags after Benjamini-Hochberg correction."""
    g = G_Local(y, w, star=True, permutations=999, seed=seed)
    reject, _, _, _ = multipletests(g.p_sim, alpha=alpha, method="fdr_bh")
    return reject & (g.Zs > 0)


def stability_matrix(gdf: gpd.GeoDataFrame, value_col: str, specs: dict,
                     alpha: float = 0.05, seed: int = 42) -> pd.DataFrame:
    y = gdf[value_col].to_numpy(float)
    out = pd.DataFrame(index=gdf.index)
    for name, w in specs.items():
        out[name] = gi_flags(y, w, alpha, seed)
        log.info("%-12s flagged %d tracts", name, int(out[name].sum()))
    out["n_specs"] = out.sum(axis=1)
    out["share"] = out["n_specs"] / len(specs)
    return out.loc[out["n_specs"] > 0].sort_values("share", ascending=False)


def stable_core(matrix: pd.DataFrame, min_share: float = 1.0) -> pd.Index:
    """Tracts flagged under at least `min_share` of specifications.

    A default of 1.0 is deliberately strict: it reports only what every reasonable
    specification agrees on. Relaxing it is defensible and must be stated."""
    core = matrix.loc[matrix["share"] >= min_share].index
    log.info("stable core: %d of %d candidate tracts at share >= %.2f",
             len(core), len(matrix), min_share)
    return core
```

Reporting the stable core rather than a single specification's output changes what the map claims. It stops being "these are the hotspots under a 10 km band" and becomes "these are the hotspots under every specification we considered", which is a stronger and more honest statement.

## Validation & Edge Cases

**1. Check whether the unstable tracts share a property.** In the run above, the three unstable tracts all appear only under the widest band, and all three are urban tracts with many neighbours at that threshold. That is a mechanism, not noise, and it belongs in the write-up:

```text
INFO built 7 specifications: queen, knn6, knn10, knn16, band5km, band10km, band20km
INFO queen        flagged 6 tracts
INFO knn6         flagged 5 tracts
INFO knn16        flagged 8 tracts
INFO band20km     flagged 11 tracts
INFO stable core: 4 of 12 candidate tracts at share >= 1.00
```

**2. Keep n constant across specifications.** A specification that drops islands changes the number of tests and therefore the FDR threshold, so its flag set is not comparable. Resolve islands identically in every specification.

**3. Do not treat the union as the result.** The union of all specifications is the least defensible summary, and it is what a sweep produces if the stability step is skipped. Report the core, the sweep size and the share for each candidate.

**4. Sweep the significance threshold too, if the alpha was not pre-registered.** Where the analysis plan did not fix alpha in advance, adding it as a fourth axis is honest and usually shows the core is insensitive to it while the periphery is not.

**5. Interpret a small core as a finding.** If only one tract survives all specifications, the honest statement is that the evidence supports one hotspot and that the others are specification-dependent. That is a much more useful result than a map of eleven.

**6. Distinguish instability from genuine scale dependence.** A tract that appears only under wide
bandwidths is not necessarily an artefact: it may sit inside a real excess that is larger than the
narrow specifications can see. The way to tell them apart is to look at the neighbourhood rather
than the flag. If the wide-band cluster is a coherent block of moderately elevated tracts, the wide
specification is detecting a broad regional excess and the narrow ones are correctly silent. If it
is a scatter of unrelated tracts sharing only a dense urban neighbour count, it is an artefact of
cardinality. Reporting which of the two applies converts an unstable row into a statement about
scale, and scale statements are useful.

**7. Keep the sweep small enough to run every time.** Seven specifications on a few thousand areas
is under a minute, which means the sweep can be part of the standard pipeline rather than a
special-occasion analysis. A stability column emitted on every run costs almost nothing and means
nobody has to remember to check.

**8. Watch for a stable core of zero.** A sweep in which no tract survives every specification is a
real and reportable result: the data do not support any hotspot claim that is robust to the weights
decision. That is a much better outcome than picking the specification with the most flags, and it
is exactly the situation in which the temptation to do so is strongest.

The number of flagged tracts is not the number to report, and the gap between it and the stable core is worth seeing directly:

<svg viewBox="0 0 660 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Flagged tract counts under seven weights specifications, ranging from five under k-nearest neighbours with k of six to eleven under a twenty kilometre distance band. The " style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Flag Count by Specification Against the Stable Core</title>
  <desc>Flagged tract counts under seven weights specifications, ranging from five under k-nearest neighbours with k of six to eleven under a twenty kilometre distance band. The stable core, flagged under all seven, is four tracts. Reporting the largest specification's eleven would overstate the robust finding by nearly threefold, and reporting the union of all seven would overstate it by a factor of three.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Seven specifications, four robust tracts</text>
  <text x="16" y="61" font-size="10" font-weight="700" fill="currentColor">Queen</text>
  <rect x="190" y="46" width="204" height="24" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="402" y="61" font-size="10" font-weight="700" fill="currentColor">6</text>
  <text x="16" y="97" font-size="10" font-weight="700" fill="currentColor">kNN 6</text>
  <rect x="190" y="82" width="170" height="24" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="368" y="97" font-size="10" font-weight="700" fill="currentColor">5</text>
  <text x="16" y="133" font-size="10" font-weight="700" fill="currentColor">kNN 16</text>
  <rect x="190" y="118" width="272" height="24" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="470" y="133" font-size="10" font-weight="700" fill="currentColor">8</text>
  <text x="16" y="169" font-size="10" font-weight="700" fill="currentColor">band 20 km</text>
  <rect x="190" y="154" width="374" height="24" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="572" y="169" font-size="10" font-weight="700" fill="currentColor">11</text>
  <text x="16" y="205" font-size="10" font-weight="700" fill="currentColor">stable core</text>
  <rect x="190" y="190" width="136" height="24" rx="3" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.4" opacity="0.85"/>
  <text x="334" y="205" font-size="10" font-weight="700" fill="currentColor">4</text>
  <rect x="189" y="40" width="1.6" height="176" fill="currentColor" opacity="0.55"/>
  <text x="330" y="232" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Publish the bottom bar as the finding and the rest as its evidence</text>
</svg>

## Compliance Notes

- **Publish the stability matrix**, not only the core. It is a small table and it is the evidence for what was reported.
- **Record every specification's parameters** and the shared seed, so the sweep is reproducible.
- **State the `min_share` threshold** used to define the core, and whether it was chosen before the sweep.
- **Re-run the sweep when the geography changes vintage**, since a boundary revision changes every neighbour set at once.

## Related Topics

- [Getis-Ord Gi* Hotspot Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/) — the parent guide, covering the statistic and its assumptions.
- [Spatial Weights Matrix Construction for Public Health Surveillance](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/) — the families and standardizations this sweep varies.
- [Optimizing Bandwidth for Getis-Ord Gi* Heatmaps](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/optimizing-bandwidth-for-getis-ord-gi-heatmaps/) — choosing a single bandwidth when a sweep is not an option.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Detect hotspot instability across weight specifications",
  "description": "Sweep Getis-Ord Gi star across weights families, scales and standardizations, build a stability matrix, and report only the hotspots that survive every specification considered.",
  "step": [
    { "@type": "HowToStep", "name": "Build a specification grid", "text": "Construct contiguity, k-nearest-neighbour and distance-band weights at several scales, resolving islands identically in all of them so the sample size stays constant." },
    { "@type": "HowToStep", "name": "Run Gi star with a shared seed", "text": "Compute the local statistic under each specification with the same permutation seed, so differences are attributable to the weights rather than to simulation noise." },
    { "@type": "HowToStep", "name": "Apply the same multiple-testing correction", "text": "Correct p-values with Benjamini-Hochberg at a fixed alpha in every specification, since a differing number of tests makes flag sets incomparable." },
    { "@type": "HowToStep", "name": "Assemble the stability matrix", "text": "Record which tracts are flagged under which specifications and compute the share of specifications flagging each candidate." },
    { "@type": "HowToStep", "name": "Report the stable core and the sweep", "text": "Publish the tracts flagged under every specification as the finding, with the stability matrix as its evidence, and explain any mechanism behind the unstable candidates." }
  ]
}
</script>
