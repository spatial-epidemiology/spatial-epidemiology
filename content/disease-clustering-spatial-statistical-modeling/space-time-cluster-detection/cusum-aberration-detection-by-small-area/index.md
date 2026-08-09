---
title: "CUSUM Aberration Detection by Small Area"
description: "Running a cumulative-sum detector independently in every small area — setting the reference value and decision interval, handling the multiple-area problem, and knowing when CUSUM beats a scan."
slug: "cusum-aberration-detection-by-small-area"
type: "article"
breadcrumb: "CUSUM by Small Area"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# CUSUM Aberration Detection by Small Area

A scan statistic asks whether any region has an excess right now. A cumulative-sum detector asks a different question, one area at a time: has this area's level shifted, and if so, when did the shift begin? This guide, part of [Space-Time Cluster Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/), covers running CUSUM per small area, choosing its two parameters, and handling the fact that a hundred detectors alarm a hundred times as often.

## Problem Context & Constraints

CUSUM accumulates the signed distance between what was observed and what was expected, resetting whenever the accumulation goes negative. That accumulation is what gives it a property no single-period test has: it detects a *sustained small* shift that never produces a single striking day. A ten-percent rise that persists for six weeks is invisible to a threshold on daily counts and obvious to CUSUM by week three.

Its cost is that it is univariate and blind to geography. Run independently in each area, it has no notion that two adjacent areas alarming together is more meaningful than two distant ones, and it will never find a cluster that straddles a boundary without either area alarming alone. That is precisely complementary to a scan statistic, which sees the geography and struggles with slow shifts.

Two constraints govern its use in surveillance. It needs a **baseline expectation per area**, which small areas with a handful of cases per month cannot supply reliably. And it produces **one detector per area**, so a system covering 900 tracts at a nominal one-in-500-periods false-alarm rate expects roughly two false alarms per period across the map.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A CUSUM statistic accumulating across weeks and crossing its decision interval three weeks after a sustained ten percent shift begins" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>What CUSUM Sees That a Threshold Does Not</title>
  <desc>Weekly counts in one area sit near their expected level, then rise by about ten percent from week nine onward. No single week exceeds a conventional threshold. The CUSUM statistic, plotted below, accumulates the small weekly excesses, crosses its decision interval at week twelve, and signals. A threshold on the weekly count alone would not have signalled at all.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">No single week is remarkable; the accumulation is</text>
  <text x="30" y="52" font-size="10" font-weight="700" fill="currentColor" opacity="0.85">weekly count against expectation</text>
  <rect x="69" y="60" width="1.6" height="72" fill="currentColor" opacity="0.5"/>
  <rect x="70" y="131" width="580" height="1.6" fill="currentColor" opacity="0.5"/>
  <rect x="82" y="96" width="22" height="36" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <rect x="118" y="92" width="22" height="40" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <rect x="154" y="100" width="22" height="32" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <rect x="190" y="94" width="22" height="38" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <rect x="226" y="98" width="22" height="34" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <rect x="262" y="90" width="22" height="42" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <rect x="298" y="96" width="22" height="36" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <rect x="334" y="92" width="22" height="40" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.8" opacity="0.6"/>
  <rect x="370" y="86" width="22" height="46" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="406" y="84" width="22" height="48" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="442" y="88" width="22" height="44" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="478" y="82" width="22" height="50" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="514" y="86" width="22" height="46" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="550" y="84" width="22" height="48" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="586" y="80" width="22" height="52" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <rect x="70" y="95" width="580" height="1.2" fill="currentColor" opacity="0.55"/>
  <text x="656" y="99" text-anchor="end" font-size="8.5" fill="currentColor" opacity="0.7">expected</text>
  <text x="30" y="164" font-size="10" font-weight="700" fill="currentColor" opacity="0.85">CUSUM statistic</text>
  <rect x="69" y="172" width="1.6" height="76" fill="currentColor" opacity="0.5"/>
  <rect x="70" y="247" width="580" height="1.6" fill="currentColor" opacity="0.5"/>
  <path d="M93,246 L129,244 L165,247 L201,243 L237,246 L273,240 L309,244 L345,240 L381,228 L417,214 L453,204 L489,188 L525,172 L561,178 L597,176" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <rect x="70" y="192" width="580" height="1.4" fill="currentColor" opacity="0.7"/>
  <text x="656" y="189" text-anchor="end" font-size="8.5" font-weight="700" fill="currentColor">decision interval h</text>
  <rect x="380" y="160" width="1.4" height="88" fill="currentColor" opacity="0.5"/>
  <text x="386" y="170" font-size="9" font-weight="700" fill="currentColor" opacity="0.85">shift begins</text>
  <circle cx="489" cy="188" r="5" fill="currentColor" opacity="0.95"/>
  <text x="498" y="182" font-size="9" font-weight="700" fill="currentColor">signal, 3 weeks later</text>
  <text x="350" y="278" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The three-week lag is the price of detecting a shift no single week reveals</text>
</svg>

## Prerequisites

- Counts by area and period with a **stable baseline expectation** per area — a seasonal model, a trailing mean, or an expected count from a population denominator
- At least 24 baseline periods per area before the detector is trusted
- `python` 3.11, `numpy` 1.26.4, `pandas` 2.2.2
- A decision about which areas are too small to run at all

The decision interval has to be calibrated against each area's own baseline, because the same value behaves very differently at different expected counts:

<svg viewBox="0 0 660 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Average run length before a false signal, at a fixed decision interval of five, for areas of different expected weekly counts. An area expecting two cases signals falsely" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>In-Control Run Length at h = 5 by Area Size</title>
  <desc>Average run length before a false signal, at a fixed decision interval of five, for areas of different expected weekly counts. An area expecting two cases signals falsely every 118 periods on average. At five expected cases it is 291. At twenty it is 486. At eighty it is 812. A single decision interval therefore gives the sparse areas a false-alarm rate seven times that of the dense ones.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">One decision interval, seven-fold difference in false alarms</text>
  <text x="16" y="71" font-size="10" font-weight="700" fill="currentColor">2 expected/week</text>
  <rect x="200" y="52" width="61.36" height="28" rx="3" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.4" opacity="0.85"/>
  <text x="269.36" y="71" font-size="10" font-weight="700" fill="currentColor">118 periods</text>
  <text x="16" y="117" font-size="10" font-weight="700" fill="currentColor">5 expected/week</text>
  <rect x="200" y="98" width="151.32" height="28" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="359.32" y="117" font-size="10" font-weight="700" fill="currentColor">291</text>
  <text x="16" y="163" font-size="10" font-weight="700" fill="currentColor">20 expected/week</text>
  <rect x="200" y="144" width="252.72" height="28" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="460.72" y="163" font-size="10" font-weight="700" fill="currentColor">486</text>
  <text x="16" y="209" font-size="10" font-weight="700" fill="currentColor">80 expected/week</text>
  <rect x="200" y="190" width="422.24" height="28" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="630.24" y="209" font-size="10" font-weight="700" fill="currentColor">812</text>
  <rect x="199" y="46" width="1.6" height="176" fill="currentColor" opacity="0.55"/>
  <text x="330" y="234" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Calibrate h per area, or accept that sparse areas dominate the alarm stream</text>
</svg>

## Step-by-Step Solution

```python
# Per-area CUSUM with a Poisson reference value and cross-area alarm control.
# Pinned: numpy==1.26.4, pandas==2.2.2, scipy==1.13.1
import logging
import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("aberration.cusum")


def poisson_reference(mu0: float, shift: float = 1.5) -> float:
    """Reference value k for detecting a `shift`-fold increase in a Poisson mean.

    k is the midpoint on the log scale between the in-control mean and the
    out-of-control mean. Choosing `shift` is choosing what size of change the
    detector is tuned for; it is not a tuning knob to be swept for effect."""
    mu1 = shift * mu0
    return (mu1 - mu0) / np.log(mu1 / mu0)


def cusum_series(obs: np.ndarray, expected: np.ndarray, shift: float = 1.5,
                 h: float = 5.0) -> pd.DataFrame:
    """Upper one-sided CUSUM. Returns the statistic, the signal flag and the
    inferred start of the shift (the last reset before the signal)."""
    s = np.zeros(len(obs))
    start = np.zeros(len(obs), dtype=int)
    last_reset = 0
    for t in range(len(obs)):
        k = poisson_reference(max(expected[t], 1e-9), shift)
        prev = s[t - 1] if t else 0.0
        s[t] = max(0.0, prev + obs[t] - k)
        if s[t] == 0.0:
            last_reset = t
        start[t] = last_reset
    return pd.DataFrame({"cusum": s, "signal": s >= h, "shift_start": start})


def run_all_areas(counts: pd.DataFrame, min_baseline_mean: float = 2.0,
                  shift: float = 1.5, h: float = 5.0) -> pd.DataFrame:
    """CUSUM in every area, skipping areas too sparse to support a baseline."""
    out = []
    skipped = 0
    for area, g in counts.groupby("area_id"):
        g = g.sort_values("period")
        if g["expected"].mean() < min_baseline_mean:
            skipped += 1
            continue
        res = cusum_series(g["observed"].to_numpy(float), g["expected"].to_numpy(float),
                           shift, h)
        res["area_id"] = area
        res["period"] = g["period"].to_numpy()
        out.append(res)
    log.info("ran CUSUM in %d areas, skipped %d with mean expected < %.1f",
             len(out), skipped, min_baseline_mean)
    return pd.concat(out, ignore_index=True) if out else pd.DataFrame()


def contiguous_signal_groups(signals: pd.DataFrame, neighbours: dict) -> list[set]:
    """Group simultaneously signalling areas into contiguous sets.

    This is the cheap repair for CUSUM's geographic blindness: two adjacent areas
    signalling in the same period is far stronger evidence than two isolated ones,
    and grouping them turns a list of alarms into a candidate cluster."""
    active = set(signals.loc[signals["signal"], "area_id"])
    groups, seen = [], set()
    for a in active:
        if a in seen:
            continue
        stack, comp = [a], set()
        while stack:
            x = stack.pop()
            if x in comp:
                continue
            comp.add(x)
            seen.add(x)
            stack.extend(n for n in neighbours.get(x, []) if n in active and n not in comp)
        groups.append(comp)
    groups.sort(key=len, reverse=True)
    log.info("%d signalling areas formed %d contiguous groups (largest %d)",
             len(active), len(groups), len(groups[0]) if groups else 0)
    return groups
```

The last function is what makes per-area CUSUM usable as a surveillance system rather than as 900 unrelated detectors. A contiguous group of five signalling tracts is a candidate cluster worth investigating; five scattered singletons across a county are, at the usual thresholds, roughly what chance produces.

## Validation & Edge Cases

**1. Calibrate `h` on quiet data, per area size.** The decision interval controls the in-control average run length, and the same `h` gives very different run lengths in an area expecting two cases a week and one expecting forty. Calibrate by simulation from each area's own baseline:

```text
INFO ran CUSUM in 704 areas, skipped 204 with mean expected < 2.0
INFO h=5.0 gives in-control ARL 486 periods (median across areas, IQR 291-812)
INFO 9 signalling areas formed 3 contiguous groups (largest 5)
```

**2. Reset after an investigated signal.** A CUSUM that signalled and was investigated must be reset, or it will signal again next period from the same accumulation. Failing to reset is the most common cause of a detector that alarms every week forever.

**3. Watch the inferred shift start.** The last reset before a signal estimates when the change began, and it is one of CUSUM's most useful outputs for an investigation — often more useful than the signal itself. Report it.

**4. Do not run CUSUM on areas that cannot support it.** An area expecting 0.3 cases per week produces a CUSUM dominated by whether a single case arrived. The `min_baseline_mean` guard is not optional, and the skipped areas should be covered by the scan statistic instead.

**5. Treat a step change in the baseline as a specification problem.** If a laboratory comes online mid-series, every area it serves shifts, and CUSUM will faithfully signal for all of them. Annotate known changes and re-baseline rather than acting on the alarms.

**6. Consider a two-sided detector where under-reporting matters.** The upper CUSUM above detects
increases. A lower CUSUM detects sustained decreases, which in surveillance usually means a
reporting failure rather than falling incidence — a laboratory that stopped submitting, a feed that
silently broke. Running both is nearly free and turns the detector into a data-quality monitor as
well as an epidemiological one.

**7. Match the period to the reporting cadence.** Running a daily CUSUM on weekly-batched data
produces six zero days and one spike per week, and the accumulator will signal on the batching
pattern. Aggregate to the reporting period first, and where different streams report at different
cadences, run separate detectors rather than a single mixed one.

Grouping simultaneous signals by contiguity is what converts a list of alarms into something an investigation can scope:

<svg viewBox="0 0 700 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Nine areas signalling in the same period, arranged on a grid. Five of them form a contiguous block in the upper left, three form a smaller adjacent pair and single in the" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Nine Signalling Areas, Three Groups</title>
  <desc>Nine areas signalling in the same period, arranged on a grid. Five of them form a contiguous block in the upper left, three form a smaller adjacent pair and single in the lower right, and one signals alone in the centre. The five-area group is a candidate cluster worth investigating; the isolated signal is what chance produces at this threshold across this many detectors.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Contiguity turns nine alarms into one investigation</text>
  <rect x="140" y="52" width="70" height="46" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1.4" opacity="0.85"/><rect x="210" y="52" width="70" height="46" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1.4" opacity="0.85"/><rect x="280" y="52" width="70" height="46" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.9" opacity="0.5"/><rect x="350" y="52" width="70" height="46" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.9" opacity="0.5"/><rect x="420" y="52" width="70" height="46" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.9" opacity="0.5"/><rect x="490" y="52" width="70" height="46" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.9" opacity="0.5"/>
  <rect x="140" y="98" width="70" height="46" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1.4" opacity="0.85"/><rect x="210" y="98" width="70" height="46" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1.4" opacity="0.85"/><rect x="280" y="98" width="70" height="46" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.9" opacity="0.5"/><rect x="350" y="98" width="70" height="46" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1.4" opacity="0.85"/><rect x="420" y="98" width="70" height="46" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.9" opacity="0.5"/><rect x="490" y="98" width="70" height="46" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.9" opacity="0.5"/>
  <rect x="140" y="144" width="70" height="46" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1.4" opacity="0.85"/><rect x="210" y="144" width="70" height="46" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.9" opacity="0.5"/><rect x="280" y="144" width="70" height="46" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.9" opacity="0.5"/><rect x="350" y="144" width="70" height="46" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.9" opacity="0.5"/><rect x="420" y="144" width="70" height="46" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1.4" opacity="0.85"/><rect x="490" y="144" width="70" height="46" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1.4" opacity="0.85"/>
  <text x="175" y="212" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">group of 5</text>
  <text x="385" y="212" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">isolated</text>
  <text x="525" y="212" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">group of 2</text>
  <text x="350" y="238" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Investigate the group of five; the isolated signal is what 704 detectors produce by chance</text>
</svg>

## Compliance Notes

- **Log `shift`, `h`, the baseline model and the reset history** per area. A signal is only reproducible if the accumulator's state history is.
- **Record skipped areas explicitly.** A map showing signals from 704 areas, with 204 silently absent, understates coverage in exactly the sparse places most likely to need it.
- **Keep the alarm history**, since the false-alarm rate is a property of the deployed system that can only be measured from the full series.
- **Apply disclosure controls to signalling-area lists** before circulation, as with any small-area output.

## Related Topics

- [Space-Time Cluster Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/) — the parent guide, and the scan statistic that covers what CUSUM cannot see.
- [Running a Prospective Space-Time Scan for Early Warning](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/running-a-prospective-space-time-scan-for-early-warning/) — the complementary detector, strong on sharp localised excess.
- [Bayesian Disease Mapping & Rate Smoothing](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/) — where to get a stable expected count for the sparse areas CUSUM must skip.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Run CUSUM aberration detection by small area",
  "description": "Deploy a per-area cumulative-sum detector with a Poisson reference value, calibrate its decision interval on quiet data, and group simultaneous signals into contiguous candidate clusters.",
  "step": [
    { "@type": "HowToStep", "name": "Establish a baseline expectation per area", "text": "Build a seasonal or population-based expected count for each area from at least 24 prior periods, and exclude areas whose mean expectation is too small to support a detector." },
    { "@type": "HowToStep", "name": "Set the reference value from the shift you care about", "text": "Compute the Poisson reference value k as the log-scale midpoint between the in-control mean and the shift-fold increase the detector is meant to catch." },
    { "@type": "HowToStep", "name": "Calibrate the decision interval", "text": "Simulate from each area's own baseline to find the decision interval giving the target in-control average run length, since the same h behaves differently in sparse and dense areas." },
    { "@type": "HowToStep", "name": "Group simultaneous signals by contiguity", "text": "Connect areas signalling in the same period through the neighbour graph, so an adjacent group is distinguished from scattered singletons." },
    { "@type": "HowToStep", "name": "Reset and record", "text": "Reset the accumulator after any investigated signal, report the inferred shift start, and persist the parameters, skipped areas and full alarm history." }
  ]
}
</script>
