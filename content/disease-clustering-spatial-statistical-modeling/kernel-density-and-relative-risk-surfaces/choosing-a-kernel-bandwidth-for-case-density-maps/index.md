---
title: "Choosing a Kernel Bandwidth for Case Density Maps"
description: "The bandwidth decides what a kernel map can show. Rule-of-thumb, cross-validation and oversmoothing selectors compared, a jointly optimal bandwidth for relative risk, and the floor that geocode positional error and disclosure place under any choice."
slug: "choosing-a-kernel-bandwidth-for-case-density-maps"
type: "howto"
breadcrumb: "Kernel Bandwidth"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Choosing a Kernel Bandwidth for Case Density Maps

This guide, part of [Kernel Density & Spatial Relative Risk Surfaces](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/kernel-density-and-relative-risk-surfaces/), deals with the single parameter that dominates every kernel-based map: the bandwidth.

## Problem Context & Constraints

The kernel shape barely matters; the bandwidth decides almost everything. Too small and every case becomes its own peak, the map is noise, and the individual addresses are visible. Too large and a real concentration is spread across a county and diluted below detection. Between those extremes the map changes character continuously, and two analysts choosing bandwidths by eye from the same data will publish different maps and draw different conclusions.

Several selectors exist and they disagree, predictably. **Rule-of-thumb** selectors derive a bandwidth from the spread of the points assuming a roughly Gaussian distribution; case data are never Gaussian, so these over-smooth anything with local structure. **Least-squares cross-validation** chooses the bandwidth that best predicts left-out points; it adapts to local structure but is notoriously unstable, often selecting a very small value when there are tied or near-duplicate points. **Oversmoothing** selectors give an upper bound — the largest bandwidth consistent with the data's spread — useful as a sanity ceiling rather than a choice.

For relative risk surfaces there is an extra subtlety: the case and control densities share one bandwidth, and the bandwidth that is optimal for each density separately is not optimal for their ratio. A jointly optimal bandwidth, chosen to minimise the error of the log ratio, is the right target.

Two floors bound any choice from below. The **geocode positional error**: a bandwidth smaller than the uncertainty in the point locations resolves noise. And **disclosure**: at small bandwidths each case is a visible peak, so the published bandwidth is constrained by review regardless of what the analysis prefers.

<svg viewBox="0 0 780 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Bandwidths chosen by four selectors on the same data, with floors from positional error and disclosure" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Four Selectors, Four Answers, Two Floors</title>
  <desc>A horizontal bandwidth axis with the choices of four selectors on the same case data marked. Least-squares cross-validation picks a very small bandwidth driven by near-duplicate points. The jointly optimal relative-risk selector picks an intermediate value. A rule-of-thumb Gaussian selector picks a larger value that over-smooths local structure. The oversmoothing bound sits at the far right as a ceiling. Two shaded floors on the left mark the geocode positional error and the disclosure minimum; the cross-validation choice falls below both and is inadmissible.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Selectors disagree; the floors rule some of them out</text>
  <line x1="60" y1="110" x2="720" y2="110" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <rect x="60" y="60" width="90" height="50" fill="currentColor" fill-opacity="0.1"/>
  <text x="105" y="52" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">positional error</text>
  <rect x="150" y="60" width="110" height="50" fill="currentColor" fill-opacity="0.18"/>
  <text x="205" y="52" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">disclosure floor</text>
  <circle cx="110" cy="110" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="110" y="136" text-anchor="middle" font-size="9" fill="currentColor">least-squares CV</text>
  <circle cx="340" cy="110" r="7" fill="currentColor"/>
  <text x="340" y="136" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">joint relative-risk</text>
  <circle cx="500" cy="110" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="500" y="136" text-anchor="middle" font-size="9" fill="currentColor">Gaussian rule of thumb</text>
  <circle cx="680" cy="110" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="680" y="136" text-anchor="middle" font-size="9" fill="currentColor">oversmoothing ceiling</text>
  <text x="60" y="162" font-size="9" fill="currentColor" opacity="0.7">200 m</text>
  <text x="700" y="162" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">12 km</text>
  <text x="390" y="198" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">bandwidth on a log scale for one case-control dataset</text>
  <text x="390" y="220" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">report the selector, the value, and which floor was binding</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `scipy` 1.13.1
- Case and control coordinates in a projected metric coordinate reference system
- The geocode positional error distribution from the geocoding stage
- The disclosure review's minimum publication bandwidth

## Step-by-Step Solution

Compute a candidate from each selector, choose the jointly optimal value for relative risk, apply the floors, and check the result's stability by resampling.

```python
# Bandwidth selection for kernel density and relative risk, with floors.
# Pinned: numpy==1.26.4, scipy==1.13.1
import logging

import numpy as np
from scipy.optimize import minimize_scalar
from scipy.spatial.distance import pdist

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("kde.bandwidth")

SEED = 20260918


def scott(points: np.ndarray) -> float:
    """Gaussian rule of thumb for 2-D data."""
    n = len(points)
    sigma = np.sqrt(np.mean(points.var(axis=0, ddof=1)))
    return float(sigma * n ** (-1.0 / 6.0))


def oversmooth(points: np.ndarray) -> float:
    """Upper bound on a sensible fixed bandwidth (Terrell's oversmoothing rule)."""
    n = len(points)
    sigma = np.sqrt(np.mean(points.var(axis=0, ddof=1)))
    return float(1.08 * sigma * n ** (-1.0 / 6.0) * 1.7)


def lscv(points: np.ndarray, lo: float, hi: float) -> float:
    """Least-squares cross-validation for a 2-D Gaussian kernel."""
    d2 = pdist(points, "sqeuclidean")
    n = len(points)

    def score(h):
        a = np.exp(-d2 / (4 * h * h)).sum() * 2 / (4 * np.pi * h * h * n * n)
        b = np.exp(-d2 / (2 * h * h)).sum() * 2 / (2 * np.pi * h * h * n * (n - 1))
        return 1 / (4 * np.pi * h * h * n) + a - 2 * b

    r = minimize_scalar(score, bounds=(lo, hi), method="bounded")
    return float(r.x)


def joint_rr(cases: np.ndarray, controls: np.ndarray, lo: float, hi: float) -> float:
    """Shared bandwidth minimising a cross-validated error of the log ratio.

    Leave-one-out log-density of each point under its own group versus the other,
    averaged — a practical proxy for the integrated error of the ratio.
    """
    def loo_log_density(pts, h, other=None):
        tgt = pts if other is None else other
        d2 = ((tgt[:, None, :] - pts[None, :, :]) ** 2).sum(-1)
        k = np.exp(-d2 / (2 * h * h))
        if other is None:
            np.fill_diagonal(k, 0.0)
            denom = len(pts) - 1
        else:
            denom = len(pts)
        return np.log(np.maximum(k.sum(1) / (denom * 2 * np.pi * h * h), 1e-300))

    def score(h):
        lc = loo_log_density(cases, h).mean()
        lk = loo_log_density(controls, h).mean()
        return -(lc + lk)

    r = minimize_scalar(score, bounds=(lo, hi), method="bounded")
    return float(r.x)


def choose(cases, controls, pos_error_p90: float, disclosure_min: float) -> dict:
    pooled = np.vstack([cases, controls])
    cand = {"scott": scott(pooled), "oversmooth": oversmooth(pooled)}
    lo, hi = max(10.0, pos_error_p90 / 4), cand["oversmooth"]
    cand["lscv"] = lscv(cases, lo, hi)
    cand["joint_rr"] = joint_rr(cases, controls, lo, hi)
    floor = max(pos_error_p90, disclosure_min)
    chosen = max(cand["joint_rr"], floor)
    binding = ("selector" if chosen == cand["joint_rr"] else
               "positional error" if floor == pos_error_p90 else "disclosure")
    log.info("candidates (m): %s; floor %.0f; chosen %.0f (binding: %s)",
             {k: round(v) for k, v in cand.items()}, floor, chosen, binding)
    return {"candidates": cand, "chosen_m": chosen, "binding": binding}


def stability(cases, controls, selector, n_boot: int = 50, seed: int = SEED) -> dict:
    """Does the selected bandwidth survive resampling of the data?"""
    rng = np.random.default_rng(seed)
    hs = []
    for _ in range(n_boot):
        c = cases[rng.integers(0, len(cases), len(cases))]
        k = controls[rng.integers(0, len(controls), len(controls))]
        hs.append(selector(c, k))
    hs = np.asarray(hs)
    out = {"median": float(np.median(hs)), "cv": float(hs.std() / hs.mean())}
    log.info("bandwidth stability: median %.0f m, CV %.2f over %d resamples",
             out["median"], out["cv"], n_boot)
    return out
```

The `binding` field in the result is what should appear in the methods text. It says whether the bandwidth reflects the data (the selector chose it), the data quality (positional error forced it up), or the release constraint (disclosure forced it up). Those are three different stories about the resulting map, and a reader cannot tell them apart from the number alone.

The stability check matters because data-driven selectors can be fragile. A bandwidth whose value swings by half across bootstrap resamples is not well determined by the data, and the map should be presented as one of several plausible smoothings rather than as the answer.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Bootstrap distribution of the selected bandwidth for a stable and an unstable dataset" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Is the Bandwidth Determined by the Data?</title>
  <desc>Bootstrap distributions of the selected bandwidth for two datasets. For a dataset with four hundred cases the distribution is narrow, with a coefficient of variation near a tenth, so the selected value is well determined. For a dataset with sixty cases the distribution is wide and bimodal, with some resamples choosing very small bandwidths driven by near-duplicate points, so no single value is supported and the map should be shown at more than one bandwidth.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A bandwidth that jumps between resamples is not an answer</text>
  <line x1="60" y1="210" x2="340" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M120,210 C160,208 180,90 200,86 C220,90 240,208 280,210 Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <text x="200" y="74" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">400 cases: CV 0.1</text>
  <text x="200" y="232" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">well determined</text>
  <line x1="400" y1="210" x2="700" y2="210" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M410,210 C430,206 440,150 455,148 C470,150 480,206 500,208 C540,206 570,130 600,126 C630,130 660,206 690,210 Z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="2" opacity="0.8"/>
  <text x="550" y="114" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">60 cases: bimodal, CV 0.6</text>
  <text x="550" y="232" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">show several smoothings</text>
  <text x="370" y="264" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">selected bandwidth across bootstrap resamples</text>
</svg>

## Validation & Edge Cases

**Duplicate coordinates.** Multiple cases at one address — a household, an apartment building — create zero distances that pull cross-validation toward a tiny bandwidth. Jitter duplicates by a fraction of the positional error for selection only, or use the joint selector, which is less sensitive.

**Very uneven density.** No fixed bandwidth suits both a dense city and the surrounding countryside. If the selected value is plainly too large for the city and too small for the countryside, move to an adaptive bandwidth.

**Different case and control counts.** A selector applied to controls alone, when controls outnumber cases fourfold, picks a smaller bandwidth than the cases can support. Always select on the ratio or on the pooled data, never on controls alone.

**Selecting after looking at maps.** Trying several bandwidths and keeping the one whose map "shows the cluster" is the kernel equivalent of choosing a buffer radius by its result. Select by the declared method first; show alternatives as sensitivity.

**Anisotropic spread.** Cases strung along a river valley or a transit corridor spread much more in
one direction than the other, and a circular kernel with one bandwidth over-smooths across the
corridor while under-smoothing along it. Where the pattern is clearly directional, consider a
bandwidth matrix rather than a scalar, or rotate coordinates to the corridor axis before selection,
and say so in the methods.

**Bandwidth across time.** A weekly surface whose bandwidth is re-selected every week changes smoothness with the case count. Fix the bandwidth for a surveillance series, or select it on a pooled baseline period.

```text
INFO kde.bandwidth candidates (m): {'scott': 4210, 'oversmooth': 7730, 'lscv': 180, 'joint_rr': 1460}; floor 350; chosen 1460 (binding: selector)
INFO kde.bandwidth bandwidth stability: median 1420 m, CV 0.14 over 50 resamples
```

<svg viewBox="0 0 740 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three possible binding constraints on the final bandwidth and what each means for interpreting the map" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Which Constraint Chose the Bandwidth</title>
  <desc>Three cases for the final bandwidth. When the selector's value is above both floors, the map reflects the data's own structure. When the positional error floor binds, the map is limited by geocode quality, and finer structure may exist that the data cannot show. When the disclosure floor binds, the map is limited by the release constraint, and the analytic surface used internally may show more than the published one. The methods text should say which case applies.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Say which constraint set the number</text>
  <rect x="30" y="50" width="220" height="150" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="140" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">selector binds</text>
  <text x="140" y="106" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">map reflects the</text>
  <text x="140" y="122" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">data's own structure</text>
  <rect x="260" y="50" width="220" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="370" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">positional error binds</text>
  <text x="370" y="106" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">limited by geocode quality;</text>
  <text x="370" y="122" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">finer structure unseen</text>
  <rect x="490" y="50" width="220" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="600" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">disclosure binds</text>
  <text x="600" y="106" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">limited by release rules;</text>
  <text x="600" y="122" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">internal surface is finer</text>
  <text x="370" y="232" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">the same published number means three different things</text>
</svg>

## Compliance Notes

Record every candidate bandwidth with its selector, the positional error quantile used as a floor, the disclosure minimum, the chosen value and which constraint was binding, and the bootstrap stability result. For a surveillance series, record the fixed bandwidth and the baseline period it was selected on.

The disclosure floor deserves its own entry in the release record: it is a decision by the disclosure reviewer, not the analyst, and changing it changes what the published map can reveal. Where the analytic bandwidth is smaller than the published one, the internal surface is a protected artifact and must not leak into presentations or appendices.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose a Kernel Bandwidth for Case Density and Relative Risk Maps",
  "description": "Compute candidate bandwidths from several selectors, prefer the jointly optimal value for relative risk, apply positional-error and disclosure floors, and check stability by resampling.",
  "step": [
    { "@type": "HowToStep", "name": "Compute candidates", "text": "Calculate rule-of-thumb, oversmoothing, least-squares cross-validation and joint relative-risk bandwidths on the same data." },
    { "@type": "HowToStep", "name": "Bound the search", "text": "Search between a fraction of the geocode positional error and the oversmoothing ceiling." },
    { "@type": "HowToStep", "name": "Prefer the joint selector", "text": "Use the bandwidth that minimises error of the log ratio when mapping relative risk, rather than one tuned to either density alone." },
    { "@type": "HowToStep", "name": "Apply the floors", "text": "Raise the bandwidth to at least the positional error and the disclosure minimum, and record which constraint was binding." },
    { "@type": "HowToStep", "name": "Check stability", "text": "Bootstrap the data and re-select, presenting several smoothings when the selected value varies widely." },
    { "@type": "HowToStep", "name": "Fix it for a series", "text": "Hold the bandwidth constant across a surveillance series, selecting it once on a pooled baseline period." }
  ]
}
</script>

## Related Topics

- [Kernel Density & Spatial Relative Risk Surfaces](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/kernel-density-and-relative-risk-surfaces/) — the parent guide and where bandwidth fits.
- [Adaptive Bandwidth KDE for Uneven Population Density](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/kernel-density-and-relative-risk-surfaces/adaptive-bandwidth-kde-for-uneven-population-density/) — when no fixed bandwidth fits the whole study area.
- [Optimizing Bandwidth for Getis-Ord Gi* Heatmaps](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/optimizing-bandwidth-for-getis-ord-gi-heatmaps/) — the analogous choice for areal hotspot statistics.
