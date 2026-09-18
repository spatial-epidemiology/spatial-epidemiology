---
title: "Comparing Scan Statistics and Local Moran's I"
description: "Kulldorff's scan statistic and Local Moran's I answer different questions and fail in different ways. A head-to-head benchmark on shared synthetic outbreaks — scoring detection, location accuracy and false alarms — shows which to run for which surveillance task."
slug: "comparing-scan-statistics-and-local-morans-i"
type: "howto"
breadcrumb: "Scan vs Local Moran's I"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Comparing Scan Statistics and Local Moran's I

This guide, part of [Cluster Detection Power & Benchmarking](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/cluster-detection-power-and-benchmarking/), puts the two most widely used local cluster methods against each other on identical synthetic outbreaks so the choice between them rests on evidence rather than habit.

## Problem Context & Constraints

Health departments usually run one of two local methods. The **spatial scan statistic** searches over many candidate windows — typically circles of increasing radius around each centroid — and reports the window with the highest likelihood ratio, tested by Monte Carlo replication of the whole search. **Local Moran's I** computes, for every area, how strongly its value co-varies with its neighbours' values, tested by conditional permutation, and labels each area high-high, low-low, high-low or low-high.

They are often presented as interchangeable, and they are not. The scan statistic asks *is there a region where risk is elevated, and where is the most likely one?* It controls the family-wise error across all windows by construction, and it returns a small number of clusters with a single p-value each. Local Moran's I asks *which areas resemble their neighbours unusually strongly?* It returns a label for every area, each with its own p-value, and without correction for many tests it flags areas by chance in proportion to the number of areas.

Comparing them fairly takes three commitments. **Use the same outbreaks and the same null data for both**, so differences reflect the methods rather than the inputs. **Score on more than detection** — location accuracy and false alarm rate matter as much. And **feed each method the input it expects**: the scan statistic works on counts and population, while Local Moran's I works on a rate, and it should be a smoothed rate, since raw rates in small areas swamp the statistic with noise.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="How a scan statistic and Local Moran's I respond to the same outbreak" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Two Methods, One Outbreak</title>
  <desc>The same planted outbreak over a grid of areas, analysed two ways. The scan statistic returns a single circular window covering the outbreak plus some surrounding areas, with one p-value for the whole window. Local Moran's I returns a label for each area: most outbreak areas are labelled high-high, one edge area inside the outbreak is missed, and two areas far from the outbreak are flagged by chance because each area is tested separately.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">One window versus a label for every area</text>
  <rect x="40" y="46" width="330" height="200" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="205" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Scan statistic</text>
  <rect x="130" y="110" width="30" height="30" fill="currentColor" fill-opacity="0.3"/>
  <rect x="162" y="110" width="30" height="30" fill="currentColor" fill-opacity="0.3"/>
  <rect x="130" y="142" width="30" height="30" fill="currentColor" fill-opacity="0.3"/>
  <rect x="162" y="142" width="30" height="30" fill="currentColor" fill-opacity="0.3"/>
  <circle cx="162" cy="142" r="56" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="6 4"/>
  <text x="290" y="130" text-anchor="middle" font-size="9.5" fill="currentColor">one window</text>
  <text x="290" y="146" text-anchor="middle" font-size="9.5" fill="currentColor">p = 0.004</text>
  <text x="205" y="232" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">covers the outbreak and some neighbours</text>
  <rect x="410" y="46" width="330" height="200" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="575" y="66" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Local Moran's I</text>
  <rect x="500" y="110" width="30" height="30" fill="currentColor" fill-opacity="0.3"/>
  <rect x="532" y="110" width="30" height="30" fill="currentColor" fill-opacity="0.3"/>
  <rect x="500" y="142" width="30" height="30" fill="currentColor" fill-opacity="0.3"/>
  <rect x="532" y="142" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 3"/>
  <text x="515" y="129" text-anchor="middle" font-size="8" font-weight="700" fill="currentColor">HH</text>
  <text x="547" y="129" text-anchor="middle" font-size="8" font-weight="700" fill="currentColor">HH</text>
  <text x="515" y="161" text-anchor="middle" font-size="8" font-weight="700" fill="currentColor">HH</text>
  <text x="547" y="161" text-anchor="middle" font-size="8" fill="currentColor">miss</text>
  <rect x="660" y="90" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="675" y="109" text-anchor="middle" font-size="8" fill="currentColor">HH</text>
  <rect x="440" y="190" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="455" y="209" text-anchor="middle" font-size="8" fill="currentColor">LH</text>
  <text x="575" y="232" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">per-area labels, chance flags elsewhere</text>
  <text x="390" y="280" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">neither output is wrong; they answer different questions</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `pandas` 2.2.2, `geopandas` 0.14.4
- `libpysal` 4.10, `esda` 2.5.1 for Local Moran's I
- A scan implementation: SaTScan 10.1 driven by parameter files, or a Python Poisson circular scan for fast benchmarking loops
- A scenario library of planted outbreaks, as built in [Simulating Outbreaks to Measure Detection Power](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/cluster-detection-power-and-benchmarking/simulating-outbreaks-to-measure-detection-power/)

## Step-by-Step Solution

Wrap each method behind the same interface — take counts and population, return the set of flagged areas and a signal decision — then score both against the truth for every replicate.

```python
# Head-to-head benchmark: Poisson circular scan vs Local Moran's I.
# Pinned: numpy==1.26.4, pandas==2.2.2, geopandas==0.14.4, libpysal==4.10, esda==2.5.1
import logging

import numpy as np
import pandas as pd
from libpysal.weights import Queen
from esda.moran import Moran_Local

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("scan_vs_lisa")

ALPHA = 0.05


def eb_rate(cases: np.ndarray, pop: np.ndarray) -> np.ndarray:
    """Global empirical Bayes smoothed rate, the input Local Moran's I needs."""
    r = cases / pop
    m = cases.sum() / pop.sum()
    v = max((pop * (r - m) ** 2).sum() / pop.sum() - m / pop.mean(), 0.0)
    shrink = v / (v + m / pop)
    return m + shrink * (r - m)


def lisa_flags(cases, pop, w, perms: int = 999, seed: int = 1) -> dict:
    """High-high areas from Local Moran's I, optionally FDR-corrected."""
    lm = Moran_Local(eb_rate(cases, pop), w, permutations=perms, seed=seed)
    p = lm.p_sim
    order = np.argsort(p)
    thresh = ALPHA * np.arange(1, len(p) + 1) / len(p)
    passed = np.zeros(len(p), dtype=bool)
    k = np.where(p[order] <= thresh)[0]
    if k.size:
        passed[order[: k.max() + 1]] = True
    hh = (lm.q == 1) & passed
    return {"flagged": set(np.flatnonzero(hh)), "signal": bool(hh.any())}


def scan_flags(cases, pop, centroids, max_frac: float = 0.25,
               reps: int = 999, seed: int = 1) -> dict:
    """Poisson circular scan: most likely cluster and its Monte Carlo p-value."""
    rng = np.random.default_rng(seed)
    d = np.linalg.norm(centroids[:, None, :] - centroids[None, :, :], axis=2)
    order = np.argsort(d, axis=1)
    total_c, total_p = cases.sum(), pop.sum()

    def best(c):
        top, window = 0.0, None
        for i in range(len(c)):
            cc = np.cumsum(c[order[i]])
            pp = np.cumsum(pop[order[i]])
            ok = pp <= max_frac * total_p
            e = total_c * pp / total_p
            with np.errstate(divide="ignore", invalid="ignore"):
                llr = np.where((cc > e) & ok,
                               cc * np.log(cc / e) + (total_c - cc) * np.log((total_c - cc) / (total_c - e)),
                               0.0)
            j = int(np.nanargmax(llr))
            if llr[j] > top:
                top, window = float(llr[j]), order[i][: j + 1]
        return top, window

    obs, window = best(cases)
    null = [best(rng.multinomial(total_c, pop / total_p))[0] for _ in range(reps)]
    p = (1 + sum(n >= obs for n in null)) / (reps + 1)
    flagged = set(window.tolist()) if (window is not None and p <= ALPHA) else set()
    return {"flagged": flagged, "signal": p <= ALPHA, "p": p}


def score(result: dict, truth: set) -> dict:
    """Detection, location precision and recall against the planted areas."""
    f = result["flagged"]
    tp = len(f & truth)
    return {
        "signal": result["signal"],
        "hit": tp > 0,
        "precision": tp / len(f) if f else np.nan,
        "recall": tp / len(truth) if truth else np.nan,
        "false_areas": len(f - truth),
    }


def compare(areas, scenarios, n_reps: int = 200) -> pd.DataFrame:
    """Run both methods on identical simulated data and collect scores."""
    w = Queen.from_dataframe(areas, use_index=False)
    w.transform = "r"
    xy = np.column_stack([areas.geometry.centroid.x, areas.geometry.centroid.y])
    pop = areas["population"].to_numpy(dtype=float)
    rows = []
    for sc in scenarios:
        rng = np.random.default_rng(sc["seed"])
        for r in range(n_reps):
            lam = pop * sc["rr"]
            cases = rng.multinomial(sc["total"], lam / lam.sum())
            for name, res in (("scan", scan_flags(cases, pop, xy, seed=r)),
                              ("lisa", lisa_flags(cases, pop, w, seed=r))):
                rows.append({"scenario": sc["name"], "method": name, "rep": r,
                             **score(res, sc["truth"])})
    out = pd.DataFrame(rows)
    log.info("scored %d method-replicates across %d scenarios", len(out), len(scenarios))
    return out
```

The null scenarios — where `rr` is all ones and `truth` is empty — are essential. They give each method's false alarm rate, and a method that signals on 30 percent of null replicates has not earned its power on the outbreak scenarios.

The scan's Monte Carlo loop dominates run time. For a benchmark of several hundred replicates across a dozen scenarios, run it with fewer replications (199) during development and the full 999 only for the reported results; the ranking of methods rarely changes, but the p-value resolution does.

<svg viewBox="0 0 740 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Scorecard comparing scan statistic and Local Moran's I across outbreak shapes and null data" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>A Typical Head-to-Head Scorecard</title>
  <desc>A table-like scorecard with rows for compact outbreak power, corridor outbreak power, location precision, and false alarm rate on null data, and columns for the scan statistic and Local Moran's I with false discovery rate correction. The scan statistic is stronger on compact outbreaks and holds its false alarm rate at the nominal five percent, but its location precision is lower because circles include extra areas. Local Moran's I is stronger on corridor outbreaks and more precise in location, but without correction its false alarm rate would be far above nominal.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Each method wins somewhere</text>
  <text x="440" y="58" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Scan</text>
  <text x="600" y="58" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Local Moran's I + FDR</text>
  <line x1="60" y1="68" x2="690" y2="68" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="70" y="94" font-size="10" fill="currentColor">Power, compact outbreak</text>
  <text x="440" y="94" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">0.86</text>
  <text x="600" y="94" text-anchor="middle" font-size="10" fill="currentColor">0.71</text>
  <text x="70" y="128" font-size="10" fill="currentColor">Power, corridor outbreak</text>
  <text x="440" y="128" text-anchor="middle" font-size="10" fill="currentColor">0.48</text>
  <text x="600" y="128" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">0.69</text>
  <text x="70" y="162" font-size="10" fill="currentColor">Location precision</text>
  <text x="440" y="162" text-anchor="middle" font-size="10" fill="currentColor">0.58</text>
  <text x="600" y="162" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">0.81</text>
  <text x="70" y="196" font-size="10" fill="currentColor">False alarms on null data</text>
  <text x="440" y="196" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">0.05</text>
  <text x="600" y="196" text-anchor="middle" font-size="10" fill="currentColor">0.07</text>
  <line x1="60" y1="210" x2="690" y2="210" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="370" y="240" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">illustrative results; bold marks the stronger method on each row</text>
</svg>

## Validation & Edge Cases

**Unfair inputs.** Running Local Moran's I on raw rates while the scan uses counts and population hands the scan an advantage it did not earn: small-population areas with one or two cases dominate raw-rate LISA. Smooth the rate first, as the code does, and state it.

**Different definitions of detection.** The scan signals once per map; Local Moran's I signals if any area is high-high and significant. Without FDR correction the second definition fires on almost every null map of a few hundred areas, which makes its power meaningless. Apply the correction — see [Applying FDR Correction to Local Moran's I Results](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/applying-fdr-correction-to-local-morans-i-results/) — or compare at matched false alarm rates.

**Weights choice.** Local Moran's I results depend on the neighbour definition; queen contiguity, k-nearest neighbours and distance bands give different power, especially on irregular geographies. Benchmark at least two weight specifications and report the spread.

**Scan window limits.** A maximum window of 50 percent of population, the SaTScan default, lets the scan return huge windows that swallow the outbreak and half the state. For surveillance, 10 to 25 percent is usually more useful, and the limit must be recorded alongside the result.

**Location scoring for tiny outbreaks.** When the planted outbreak is a single area, precision and recall are coarse — either 0 or 1 for recall. Score location by distance from the flagged centroid to the true centre as well, so near misses count differently from far misses.

**Replicate agreement.** The same seed feeding both methods is what makes the comparison paired. Analyse the results as paired: count replicates where one method detects and the other does not, and test that difference directly rather than comparing two independent power estimates with overlapping intervals.

```text
INFO scan_vs_lisa scored 4800 method-replicates across 12 scenarios
INFO scan_vs_lisa paired discordance, corridor scenarios: lisa-only 211, scan-only 58, McNemar p < 0.001
```

<svg viewBox="0 0 740 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Choosing between the methods by surveillance question" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Which Method for Which Question</title>
  <desc>Three boxes connected to a decision. If the question is whether any cluster exists in the jurisdiction this period, with strict false alarm control, use the scan statistic. If the question is which specific areas behave like their neighbours, for mapping and targeting, use Local Moran's I with false discovery rate correction. If both matter, run both and treat agreement as the strongest evidence and disagreement as a prompt to look closer.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Pick by the question, not by habit</text>
  <rect x="30" y="50" width="210" height="130" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="135" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Is there a cluster?</text>
  <text x="135" y="104" text-anchor="middle" font-size="9.5" fill="currentColor">strict alarm control</text>
  <text x="135" y="122" text-anchor="middle" font-size="9.5" fill="currentColor">compact outbreaks</text>
  <text x="135" y="158" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">scan statistic</text>
  <rect x="265" y="50" width="210" height="130" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="370" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Which areas?</text>
  <text x="370" y="104" text-anchor="middle" font-size="9.5" fill="currentColor">mapping and targeting</text>
  <text x="370" y="122" text-anchor="middle" font-size="9.5" fill="currentColor">irregular shapes</text>
  <text x="370" y="158" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Local Moran's I + FDR</text>
  <rect x="500" y="50" width="210" height="130" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="605" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Both matter</text>
  <text x="605" y="104" text-anchor="middle" font-size="9.5" fill="currentColor">run both methods</text>
  <text x="605" y="122" text-anchor="middle" font-size="9.5" fill="currentColor">agreement = strongest</text>
  <text x="605" y="158" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">triangulate</text>
  <text x="370" y="220" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">disagreement between methods is a prompt to look closer, not a tie to break</text>
</svg>

## Compliance Notes

Record the version of each method's implementation, the scan's window shape and maximum size, the weights specification and rate smoothing used for Local Moran's I, the multiple-testing correction, the replication counts, and the paired discordance results.

When a program adopts one method on the strength of this benchmark, keep the benchmark report with the surveillance protocol. The choice of method is a choice about which outbreaks the program is most likely to miss, and that is a decision reviewers and partner agencies are entitled to see.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Compare Scan Statistics and Local Moran's I on Shared Synthetic Outbreaks",
  "description": "Benchmark a Poisson circular scan and Local Moran's I on identical simulated data, scoring detection, location accuracy and false alarms, and choose by surveillance question.",
  "step": [
    { "@type": "HowToStep", "name": "Prepare a shared scenario library", "text": "Use the same planted outbreaks and null scenarios for both methods, with fixed seeds." },
    { "@type": "HowToStep", "name": "Give each method its proper input", "text": "Feed the scan counts and population and feed Local Moran's I an empirical Bayes smoothed rate." },
    { "@type": "HowToStep", "name": "Control multiple testing", "text": "Apply false discovery rate correction to Local Moran's I and cap the scan's maximum window at a surveillance-relevant size." },
    { "@type": "HowToStep", "name": "Score beyond detection", "text": "Record signal, hit, location precision, recall and false areas for every replicate against the planted truth." },
    { "@type": "HowToStep", "name": "Analyse paired results", "text": "Count replicates where only one method detects and test the discordance directly." },
    { "@type": "HowToStep", "name": "Choose by question", "text": "Use the scan to decide whether a cluster exists, Local Moran's I to identify areas, and both when triangulation matters." }
  ]
}
</script>

## Related Topics

- [Cluster Detection Power & Benchmarking](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/cluster-detection-power-and-benchmarking/) — the parent guide and benchmark harness.
- [Configuring SaTScan for Retrospective Cluster Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/configuring-satscan-for-retrospective-cluster-detection/) — running the scan in production.
- [Calculating Local Moran's I for Infectious Disease Outbreaks](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/calculating-local-morans-i-for-infectious-disease-outbreaks/) — the local statistic in detail.
