---
title: "Testing Significance of a Relative Risk Surface"
description: "Tolerance contours drawn cell by cell over thousands of grid points will outline noise. A global test of spatial variation in risk first, then local contours with a multiplicity-aware threshold, a minimum case count per region, and a clear statement of what the contours can and cannot claim."
slug: "testing-significance-of-a-relative-risk-surface"
type: "howto"
breadcrumb: "Relative Risk Significance"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Testing Significance of a Relative Risk Surface

This guide, part of [Kernel Density & Spatial Relative Risk Surfaces](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/kernel-density-and-relative-risk-surfaces/), deals with the inferential step that turns a smooth map into a claim: deciding which areas of elevated relative risk are real enough to report.

## Problem Context & Constraints

The standard output of a relative risk analysis is a surface with tolerance contours: regions where the observed log relative risk exceeds, say, 95% of its values under random relabelling of cases and controls. Each grid cell gets its own Monte Carlo p-value, and the contour outlines cells below 0.05.

The difficulty is that there are thousands of cells. Even when cases and controls come from exactly the same spatial distribution, around 5% of cells will fall below 0.05 by chance, and because neighbouring cells share most of their kernel mass, those chance exceedances cluster into plausible-looking contours. A surface built from pure noise will, most of the time, show one or two outlined regions.

Three constraints shape a defensible procedure. **Test globally first**: a single statistic asking whether there is any spatial variation in risk at all, with a proper null distribution. If it is not significant, the local contours are exploratory at best. **Control multiplicity locally**, either by a false discovery rate adapted to spatial dependence or by requiring contours to exceed a threshold derived from the maximum statistic under the null. And **require substance**: a contour enclosing two cases is not a finding whatever its p-value.

<svg viewBox="0 0 780 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tolerance contours appearing on a surface estimated from pure noise" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Contours From Pure Noise</title>
  <desc>A relative risk surface estimated from simulated data in which cases and controls were drawn from the same distribution, so there is no true variation in risk. Cell-wise tolerance contours at the 0.05 level nevertheless outline two small regions, because roughly five per cent of cells cross the threshold by chance and neighbouring cells are correlated. The same surface tested globally returns a non-significant result, and a maximum-statistic threshold outlines nothing, which is the correct answer.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">No true variation in risk — and still two contours</text>
  <rect x="40" y="46" width="340" height="200" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="210" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">cell-wise p &lt; 0.05</text>
  <ellipse cx="130" cy="140" rx="28" ry="18" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.6" stroke-dasharray="4 3"/>
  <ellipse cx="290" cy="186" rx="22" ry="16" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.6" stroke-dasharray="4 3"/>
  <text x="210" y="232" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">two regions outlined by chance</text>
  <rect x="400" y="46" width="340" height="200" rx="7" fill="currentColor" fill-opacity="0.04" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="570" y="66" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">global test, then max-statistic</text>
  <text x="570" y="136" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">global p = 0.61</text>
  <text x="570" y="160" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">nothing outlined</text>
  <text x="570" y="232" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">the correct answer for noise</text>
  <text x="390" y="276" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">simulated data with identical case and control distributions</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `scipy` 1.13.1
- The relative risk estimation routine and a grid, from the parent guide
- Case and control coordinates, with the chosen bandwidth
- A simulation budget: at least 999 relabellings for a published map

## Step-by-Step Solution

Compute a global statistic — the integrated squared log relative risk — and its null distribution from relabellings; then use the same relabellings to derive a maximum-statistic threshold for local contours; finally filter contours by case count.

```python
# Global and multiplicity-aware local tests for a log relative risk surface.
# Pinned: numpy==1.26.4, scipy==1.13.1
import logging

import numpy as np
from scipy import ndimage

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("rr.test")

SEED = 20260918


def global_statistic(rho: np.ndarray, cell_area: float) -> float:
    """Integrated squared log relative risk: zero under a constant ratio."""
    return float(np.sum(rho ** 2) * cell_area)


def relabel_surfaces(cases, controls, grid, estimate_rho, n_sim: int, seed: int = SEED):
    """Yield null surfaces from random relabelling of the pooled points."""
    rng = np.random.default_rng(seed)
    pooled = np.vstack([cases, controls])
    n1 = len(cases)
    for _ in range(n_sim):
        perm = rng.permutation(len(pooled))
        yield estimate_rho(pooled[perm[:n1]], pooled[perm[n1:]], grid)


def test_surface(cases, controls, grid, cell_area, estimate_rho,
                 n_sim: int = 999, alpha: float = 0.05) -> dict:
    rho = estimate_rho(cases, controls, grid)
    t_obs = global_statistic(rho, cell_area)
    t_null, max_null = [], []
    for rs in relabel_surfaces(cases, controls, grid, estimate_rho, n_sim):
        t_null.append(global_statistic(rs, cell_area))
        max_null.append(rs.max())
    t_null = np.asarray(t_null)
    p_global = (1 + np.sum(t_null >= t_obs)) / (n_sim + 1)
    # Max-statistic threshold: controls the chance of ANY false cell under the null.
    threshold = float(np.quantile(max_null, 1 - alpha))
    local = rho >= threshold
    log.info("global test: T=%.3f p=%.4f; max-stat threshold rho>=%.3f outlines %d cells",
             t_obs, p_global, threshold, int(local.sum()))
    return {"rho": rho, "p_global": float(p_global), "threshold": threshold,
            "significant_cells": local}


def filter_regions(grid_shape, significant_cells, case_counts, min_cases: int = 5):
    """Keep only contiguous significant regions containing enough cases."""
    mask = significant_cells.reshape(grid_shape)
    lab, n = ndimage.label(mask)
    keep = np.zeros_like(mask)
    kept = 0
    for r in range(1, n + 1):
        cells = lab == r
        if case_counts.reshape(grid_shape)[cells].sum() >= min_cases:
            keep |= cells
            kept += 1
    log.info("regions: %d outlined, %d kept with >= %d cases", n, kept, min_cases)
    return keep.ravel()
```

Reusing the same relabellings for the global test and the local threshold keeps the computation affordable: the expensive part is re-estimating the surface, and each relabelled surface feeds both statistics. The maximum-statistic threshold is conservative — it controls the probability of outlining any cell at all under the null — which is appropriate for a map whose contours will be read as findings. A false discovery rate approach is less conservative and suits exploratory screening where some false contours are acceptable.

The region filter applies the substance requirement. A contour that encloses two cases may be statistically extreme because the local control density happens to be low, but it is not something a program can investigate, and publishing it carries disclosure risk. A minimum case count per region removes those.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The null distribution of the maximum relative risk and the threshold it defines, compared with the cell-wise threshold" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Where the Two Thresholds Sit</title>
  <desc>Two null distributions from the same relabellings. The cell-wise distribution of log relative risk at a single grid cell is narrow, and its ninety-fifth percentile is low. The distribution of the maximum log relative risk anywhere on the grid is shifted well to the right, because the maximum over thousands of correlated cells is almost always larger than any single cell's value. The ninety-fifth percentile of the maximum is the threshold that controls false contours across the whole map.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The map-wide threshold is set by the maximum, not by one cell</text>
  <line x1="60" y1="210" x2="680" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M100,210 C150,208 180,80 220,76 C260,80 290,208 340,210 Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.8" opacity="0.75"/>
  <text x="220" y="64" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">one cell under the null</text>
  <line x1="300" y1="210" x2="300" y2="140" stroke="currentColor" stroke-width="1.4" opacity="0.6" stroke-dasharray="4 3"/>
  <text x="300" y="132" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.85">cell-wise 95%</text>
  <path d="M380,210 C430,208 470,100 510,96 C550,100 590,208 640,210 Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <text x="510" y="84" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">maximum over the grid</text>
  <line x1="600" y1="210" x2="600" y2="150" stroke="currentColor" stroke-width="1.8" opacity="0.8" stroke-dasharray="4 3"/>
  <text x="600" y="142" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">map-wide 95%</text>
  <text x="370" y="238" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">log relative risk under random relabelling</text>
  <text x="370" y="264" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">cells between the two thresholds are the ones cell-wise contours wrongly outline</text>
</svg>

## Validation & Edge Cases

**Global test not significant but local contours present.** Report the global result as the headline. Local contours may be shown as exploratory, clearly labelled, but should not be described as clusters.

**Too few simulations.** The maximum-statistic threshold is an upper quantile of a maximum, and with 99 relabellings it is estimated from five or so values. Use at least 999 for a published threshold.

**Adaptive bandwidths in relabelling.** When the surface uses adaptive bandwidths, relabelling must keep each point's bandwidth attached to its location, not its label, so that the null reflects only case status. Re-deriving bandwidths per relabelling is also valid but costlier; mixing the two approaches is not.

**Edge regions.** Near the boundary the edge-corrected density has higher variance, so the maximum often occurs at the edge under the null. That inflates the map-wide threshold for the interior. Where boundary cells dominate the null maximum, compute the threshold over interior cells only and report boundary contours separately.

**Repeated testing in surveillance.** A surface re-estimated and re-tested every week accumulates
chances for a false contour just as a daily scan statistic does. The map-wide threshold controls false
contours within one map, not across a year of maps. For prospective use, calibrate the threshold
against the history of weekly surfaces, following the approach in
[Calibrating Alert Thresholds Against Historical Signals](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/cluster-detection-power-and-benchmarking/calibrating-alert-thresholds-against-historical-signals/).

**Low-risk regions.** The procedure above tests for elevated risk. Regions of unusually low risk are
tested with the lower tail of the null and the minimum rather than the maximum statistic. Report them
separately, because they answer a different question and are more often driven by under-ascertainment
than by genuinely lower risk.

**Different bandwidths across relabellings.** Re-selecting the bandwidth inside each relabelling adds variability that the observed surface did not have. Fix the bandwidth from the observed data and hold it constant across simulations.

```text
INFO rr.test global test: T=18.412 p=0.0030; max-stat threshold rho>=0.871 outlines 142 cells
INFO rr.test regions: 3 outlined, 2 kept with >= 5 cases
```

**Reporting what the contours mean.** A significant contour says that, within it, cases are more concentrated relative to controls than random relabelling produces. It does not locate a source, estimate the magnitude of risk precisely, or establish causation; the log relative risk inside the contour is itself a smoothed estimate with its own uncertainty. The report should state the global p-value, the threshold method, the minimum-case rule and the bandwidth alongside the map.

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Decision sequence from global test through map-wide threshold to case-count filtering" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>From Surface to Reportable Regions</title>
  <desc>A three-stage sequence. The global test asks whether any spatial variation in risk exists; if not, the map is labelled exploratory and no clusters are claimed. If so, the map-wide maximum-statistic threshold outlines cells that exceed chance across the whole grid. Contiguous outlined regions are then kept only if they contain a minimum number of cases. The regions that survive all three stages are the ones reported, with the global p-value, threshold method and case-count rule stated.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Three gates between a surface and a reported cluster</text>
  <rect x="30" y="70" width="200" height="70" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="130" y="98" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">1 · global test</text>
  <text x="130" y="118" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">any variation at all?</text>
  <rect x="270" y="70" width="200" height="70" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="370" y="98" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">2 · map-wide threshold</text>
  <text x="370" y="118" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">maximum-statistic</text>
  <rect x="510" y="70" width="200" height="70" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="610" y="98" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">3 · case-count filter</text>
  <text x="610" y="118" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">enough cases to act on</text>
  <line x1="230" y1="105" x2="270" y2="105" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="470" y1="105" x2="510" y2="105" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <rect x="30" y="170" width="200" height="50" rx="8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="130" y="192" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">not significant:</text>
  <text x="130" y="208" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">label map exploratory</text>
  <line x1="130" y1="140" x2="130" y2="170" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <text x="370" y="248" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">report surviving regions with the global p-value, threshold method and case rule</text>
</svg>

## Compliance Notes

Record the global statistic and its p-value, the number of relabellings and the seed, the threshold method and value, whether edge cells were treated separately, the minimum-case rule and the number of regions outlined and kept.

A significant contour is often the trigger for public health action and sometimes for public communication, so the inferential record behind it should be as complete as for any published statistic. The regions reported publicly should also pass disclosure review: a small contour with a minimum of five cases is a statement that at least five people with the condition live in a defined small area, and whether that can be published is a separate decision from whether it is significant.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Test the Significance of a Spatial Relative Risk Surface",
  "description": "Run a global test for any spatial variation in risk, derive a map-wide maximum-statistic threshold from the same relabellings, and keep only contiguous regions with enough cases to act on.",
  "step": [
    { "@type": "HowToStep", "name": "Fix the estimation settings", "text": "Hold the bandwidth, grid and edge correction constant across the observed surface and every relabelled surface." },
    { "@type": "HowToStep", "name": "Relabel many times", "text": "Randomly permute case and control labels at least 999 times with a fixed seed, re-estimating the surface each time." },
    { "@type": "HowToStep", "name": "Test globally", "text": "Compare the integrated squared log relative risk with its null distribution to decide whether any spatial variation exists." },
    { "@type": "HowToStep", "name": "Set a map-wide threshold", "text": "Take the upper quantile of the maximum log relative risk across the grid under the null as the contour threshold." },
    { "@type": "HowToStep", "name": "Filter by substance", "text": "Keep only contiguous outlined regions containing at least a minimum number of cases." },
    { "@type": "HowToStep", "name": "Report with context", "text": "Publish surviving regions with the global p-value, threshold method, case rule and bandwidth, labelling the map exploratory if the global test failed." }
  ]
}
</script>

## Related Topics

- [Kernel Density & Spatial Relative Risk Surfaces](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/kernel-density-and-relative-risk-surfaces/) — the parent guide and surface estimation.
- [Applying FDR Correction to Local Moran's I Results](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/applying-fdr-correction-to-local-morans-i-results/) — the multiplicity problem in the areal setting.
- [Simulating Outbreaks to Measure Detection Power](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/cluster-detection-power-and-benchmarking/simulating-outbreaks-to-measure-detection-power/) — how often this procedure finds a real excess.
