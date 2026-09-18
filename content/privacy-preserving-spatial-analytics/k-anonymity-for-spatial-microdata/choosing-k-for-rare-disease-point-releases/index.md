---
title: "Choosing K for Rare Disease Point Releases"
description: "The k in spatial k-anonymity sets how many households each released case hides among, and for rare diseases the usual defaults can be either useless or destructive. Choosing k from the disease's rarity, the attacker's knowledge and the analysis the data must still support."
slug: "choosing-k-for-rare-disease-point-releases"
type: "howto"
breadcrumb: "Choosing K for Rare Diseases"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Choosing K for Rare Disease Point Releases

This guide, part of [Spatial K-Anonymity for Health Microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/), is about the single parameter that decides both how private and how useful a masked point release is.

## Problem Context & Constraints

Spatial k-anonymity requires that each released case location could plausibly belong to at least k households or people. With geomasking, that means each case is displaced far enough that at least k residential addresses lie within the area it could have come from. A higher k gives stronger protection and larger displacement; a lower k keeps points closer to where they belong and preserves more spatial detail for analysis.

Common defaults — k of 5, 10 or 20 — come from tabular disclosure practice and from studies of common conditions. They transfer poorly to rare diseases, for two opposite reasons. **Rarity raises risk.** For a disease with a dozen cases a year statewide, knowing that a masked point lies in a neighbourhood already narrows the possibilities sharply; a neighbour who knows someone was hospitalised with the condition needs little more. **Rarity also raises cost.** The analyses rare-disease programs run — cluster investigation around a suspected environmental source, for instance — depend on fine spatial detail, and a large k can displace the few cases so far that a real cluster disappears.

Choosing k is therefore a trade-off to be made explicitly for each release, informed by three things: the **number of cases** and their spatial spread, the **attacker's likely knowledge**, and the **analysis the release must support**, measured by how much the masked data distort the result that matters.

<svg viewBox="0 0 780 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Trade-off between protection and cluster detection as k increases" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Protection Rises, Detail Falls</title>
  <desc>Two curves against k from five to one hundred. The protection curve, the probability that a neighbour with local knowledge cannot single out a case, rises quickly and levels off. The utility curve, the probability that a planted cluster is still detected in the masked data, falls slowly at first and then steeply above about k equals forty for a rare disease with few cases. A shaded band between about k equals fifteen and thirty marks where both remain acceptable.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Find the band where both are acceptable</text>
  <rect x="210" y="50" width="120" height="180" fill="currentColor" fill-opacity="0.08"/>
  <text x="270" y="66" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">acceptable band</text>
  <line x1="100" y1="230" x2="680" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="100" y1="50" x2="100" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M100,200 C150,130 210,96 300,84 C420,76 560,72 680,70" fill="none" stroke="currentColor" stroke-width="2.4"/>
  <text x="600" y="62" font-size="9.5" fill="currentColor">protection</text>
  <path d="M100,80 C220,84 320,96 400,130 C480,170 560,200 680,214" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="7 4"/>
  <text x="560" y="182" font-size="9.5" fill="currentColor">cluster still detected</text>
  <text x="100" y="248" text-anchor="middle" font-size="9" fill="currentColor">5</text>
  <text x="270" y="248" text-anchor="middle" font-size="9" fill="currentColor">20</text>
  <text x="400" y="248" text-anchor="middle" font-size="9" fill="currentColor">40</text>
  <text x="680" y="248" text-anchor="middle" font-size="9" fill="currentColor">100</text>
  <text x="390" y="272" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">k (households per released case)</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `pandas` 2.2.2, `geopandas` 0.14.4, `scipy` 1.13.1
- Geocoded case points and a residential address point layer (or block-level household counts) in a projected metric coordinate reference system
- A geomasking routine that accepts a target k, such as the donut method in [Donut Geomasking for Patient Address Points](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/donut-geomasking-for-patient-address-points/)
- The analysis the release must support, stated in advance: a cluster test, a distance-to-source analysis or a density surface

## Step-by-Step Solution

For a grid of k values, mask the data many times, measure protection as the chance a local attacker can single out a case, measure utility as the chance the target analysis still gives the right answer, and choose the smallest k that meets the protection requirement while keeping utility above a floor.

```python
# Choose k for a rare-disease point release by simulating protection and utility.
# Pinned: numpy==1.26.4, pandas==2.2.2, geopandas==0.14.4, scipy==1.13.1
import logging

import numpy as np
import pandas as pd
from scipy.spatial import cKDTree

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("choose_k")

SEED = 20260918


def mask_to_k(cases_xy: np.ndarray, homes_xy: np.ndarray, k: int, rng) -> np.ndarray:
    """Donut mask: displace each case to a random point whose neighbourhood,
    out to the kth-nearest home, contains at least k homes."""
    tree = cKDTree(homes_xy)
    r_k = tree.query(cases_xy, k=k)[0][:, -1]           # distance to kth home
    r_min = 0.5 * r_k
    theta = rng.uniform(0, 2 * np.pi, len(cases_xy))
    dist = np.sqrt(rng.uniform(r_min ** 2, r_k ** 2))
    return cases_xy + np.column_stack([dist * np.cos(theta), dist * np.sin(theta)])


def local_attacker_success(true_xy, masked_xy, known_share: float, rng) -> float:
    """Attacker knows a random share of case households (e.g. neighbours' gossip)
    and guesses the nearest known case household to each masked point."""
    n = len(true_xy)
    known = rng.random(n) < known_share
    if not known.any():
        return 0.0
    tree = cKDTree(true_xy[known])
    _, idx = tree.query(masked_xy[known])
    return float(np.mean(idx == np.arange(known.sum())))


def cluster_detected(masked_xy, source_xy, radius_m: float, expected: float) -> bool:
    """Utility: is the excess of cases within radius of a suspected source still visible?"""
    obs = int((np.hypot(*(masked_xy - source_xy).T) <= radius_m).sum())
    return obs >= expected * 2.0 and obs >= 3


def sweep(true_xy, homes_xy, source_xy, radius_m, expected, ks=(5, 10, 15, 20, 30, 50),
          reps: int = 200, known_share: float = 0.3) -> pd.DataFrame:
    rng = np.random.default_rng(SEED)
    rows = []
    for k in ks:
        succ, det, disp = [], [], []
        for _ in range(reps):
            m = mask_to_k(true_xy, homes_xy, k, rng)
            succ.append(local_attacker_success(true_xy, m, known_share, rng))
            det.append(cluster_detected(m, source_xy, radius_m, expected))
            disp.append(np.median(np.hypot(*(m - true_xy).T)))
        rows.append({"k": k, "attacker_success": np.mean(succ),
                     "cluster_detected": np.mean(det), "median_disp_m": np.mean(disp)})
    df = pd.DataFrame(rows)
    log.info("sweep n_cases=%d:\n%s", len(true_xy), df.round(3).to_string(index=False))
    return df


def choose(df: pd.DataFrame, max_attack: float = 0.05, min_utility: float = 0.8) -> int | None:
    ok = df[(df.attacker_success <= max_attack) & (df.cluster_detected >= min_utility)]
    if ok.empty:
        log.warning("no k meets both targets; release aggregated counts instead")
        return None
    return int(ok["k"].min())
```

The attacker model is deliberately concrete. It assumes the attacker already knows which households have a case for some share of cases — the realistic threat for rare diseases, where neighbours and relatives often know — and asks whether the masked points let them match those known cases to released records, which would reveal the other attributes in the release. A 30 percent known share is a reasonable starting assumption for small communities; use a higher value where the disease carries visible signs or requires frequent treatment.

The utility test should mirror what the release is for. A release meant for cluster investigation around a suspected source measures whether the excess near the source survives masking. A release meant for kernel density maps would measure how far the masked density surface departs from the true one.

<svg viewBox="0 0 740 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Results table from the k sweep with the chosen k highlighted" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Reading the Sweep</title>
  <desc>A table with rows for k equal to five, ten, twenty and fifty. Attacker success falls from eighteen percent at k five to seven percent at k ten, three percent at k twenty and one percent at k fifty. Cluster detection falls from ninety-six percent to ninety-three, eighty-four and fifty-one percent. Median displacement rises from ninety metres to one hundred and forty, two hundred and forty and five hundred and ten metres. With targets of at most five percent attacker success and at least eighty percent detection, k equals twenty is chosen.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Smallest k meeting both targets</text>
  <text x="120" y="58" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">k</text>
  <text x="280" y="58" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Attacker success</text>
  <text x="450" y="58" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Cluster detected</text>
  <text x="610" y="58" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Median shift</text>
  <line x1="60" y1="68" x2="680" y2="68" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="120" y="94" text-anchor="middle" font-size="10" fill="currentColor">5</text>
  <text x="280" y="94" text-anchor="middle" font-size="10" fill="currentColor">18%</text>
  <text x="450" y="94" text-anchor="middle" font-size="10" fill="currentColor">96%</text>
  <text x="610" y="94" text-anchor="middle" font-size="10" fill="currentColor">90 m</text>
  <text x="120" y="126" text-anchor="middle" font-size="10" fill="currentColor">10</text>
  <text x="280" y="126" text-anchor="middle" font-size="10" fill="currentColor">7%</text>
  <text x="450" y="126" text-anchor="middle" font-size="10" fill="currentColor">93%</text>
  <text x="610" y="126" text-anchor="middle" font-size="10" fill="currentColor">140 m</text>
  <rect x="64" y="140" width="612" height="28" fill="currentColor" fill-opacity="0.1"/>
  <text x="120" y="159" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">20</text>
  <text x="280" y="159" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">3%</text>
  <text x="450" y="159" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">84%</text>
  <text x="610" y="159" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">240 m</text>
  <text x="120" y="192" text-anchor="middle" font-size="10" fill="currentColor">50</text>
  <text x="280" y="192" text-anchor="middle" font-size="10" fill="currentColor">1%</text>
  <text x="450" y="192" text-anchor="middle" font-size="10" fill="currentColor">51%</text>
  <text x="610" y="192" text-anchor="middle" font-size="10" fill="currentColor">510 m</text>
  <line x1="60" y1="206" x2="680" y2="206" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="370" y="240" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">targets: attacker success at most 5%, detection at least 80%</text>
</svg>

## Validation & Edge Cases

**No k satisfies both targets.** With very few cases, any k large enough to protect them may destroy the analysis. That is a finding, not a failure: release aggregated counts at a geography that meets tabular rules, or provide the point data to a named researcher under a data use agreement in a secure enclave rather than as a masked file.

**Rural sparsity.** In rural areas the kth-nearest household can be kilometres away, so the same k produces much larger displacement than in towns. That is correct — the protection is the same — but the utility loss concentrates in rural areas. Report median displacement by urbanicity so users know where the data are least precise.

**Institutional addresses.** Cases in nursing homes, prisons or group quarters share one address with many residents. Counting households there by address points undercounts people, so k is overstated. Use population counts for group quarters rather than address counts.

**Repeated releases.** Masking the same cases independently in two releases lets an attacker average the two masked locations and approach the true one. Mask once and reuse the masked locations, or release each case only once.

**Attributes that re-identify.** Point location is only one quasi-identifier. Age, sex, onset date and race, released alongside a masked point, can identify a case even when k is large. Choose k together with the attribute generalisation, and test the attacker model with the attributes that will be released.

**Choosing the targets.** The 5 percent attacker and 80 percent utility thresholds are policy choices. Set them with the review board before running the sweep, so the chosen k follows from agreed targets rather than the targets being adjusted to fit a preferred k.

**Changing case counts.** A k chosen for a year with 14 cases may not hold for a year with 40, or with 6. Rerun the sweep for each release rather than carrying a k forward, since both the protection and the utility curves move with the number and spread of cases.

```text
INFO choose_k sweep n_cases=14:
 k  attacker_success  cluster_detected  median_disp_m
 5             0.181             0.960           91.2
10             0.071             0.930          139.8
20             0.029             0.845          238.4
50             0.009             0.510          507.1
INFO choose_k chosen k=20
```

<svg viewBox="0 0 740 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Decision flow when no k meets both targets" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>When No K Works</title>
  <desc>A decision flow. If some k meets both the protection and utility targets, release masked points at the smallest such k. If none does, there are two alternatives: release aggregated counts at a geography that satisfies tabular rules, which sacrifices spatial detail for everyone, or provide the true points to a named researcher in a secure enclave under a data use agreement, which preserves detail for one approved analysis.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">If masking cannot serve both goals</text>
  <rect x="270" y="44" width="200" height="50" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/>
  <text x="370" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Any k meets both?</text>
  <line x1="370" y1="94" x2="370" y2="114" stroke="currentColor" stroke-width="1.4"/>
  <line x1="130" y1="114" x2="610" y2="114" stroke="currentColor" stroke-width="1.4"/>
  <line x1="130" y1="114" x2="130" y2="134" stroke="currentColor" stroke-width="1.4"/>
  <line x1="370" y1="114" x2="370" y2="134" stroke="currentColor" stroke-width="1.4"/>
  <line x1="610" y1="114" x2="610" y2="134" stroke="currentColor" stroke-width="1.4"/>
  <rect x="30" y="134" width="200" height="70" rx="8" fill="none" stroke="currentColor" stroke-width="1.5"/>
  <text x="130" y="162" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Yes: mask at</text>
  <text x="130" y="180" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">smallest such k</text>
  <rect x="270" y="134" width="200" height="70" rx="8" fill="none" stroke="currentColor" stroke-width="1.5"/>
  <text x="370" y="162" text-anchor="middle" font-size="10" fill="currentColor">No: aggregated</text>
  <text x="370" y="180" text-anchor="middle" font-size="10" fill="currentColor">counts for all</text>
  <rect x="510" y="134" width="200" height="70" rx="8" fill="none" stroke="currentColor" stroke-width="1.5"/>
  <text x="610" y="162" text-anchor="middle" font-size="10" fill="currentColor">No: true points in</text>
  <text x="610" y="180" text-anchor="middle" font-size="10" fill="currentColor">a secure enclave</text>
  <text x="370" y="230" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">the review board chooses between the two alternatives</text>
</svg>

## Compliance Notes

Record the case count, the household source, the masking method, the attacker model and its known share, the utility test and its parameters, the targets and who set them, the full sweep results and the chosen k, together with median displacement by urbanicity.

Rare-disease point data are among the highest-risk products a program can release. The chosen k, the sweep and the attacker assumptions belong in the residual risk statement for the release, and the review board should see the sweep, not only the chosen value, so it can judge the margin between the chosen k and the point where protection or utility fails.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose K for a Rare Disease Masked Point Release",
  "description": "Sweep candidate k values, simulate a local attacker and the target analysis on repeatedly masked data, and choose the smallest k that meets agreed protection and utility targets.",
  "step": [
    { "@type": "HowToStep", "name": "Agree targets", "text": "Set maximum acceptable attacker success and minimum analysis utility with the review board before simulating." },
    { "@type": "HowToStep", "name": "Define the attacker", "text": "Model an attacker who knows a realistic share of case households and matches them to masked points." },
    { "@type": "HowToStep", "name": "Define utility", "text": "Specify the analysis the release must support, such as detecting an excess near a suspected source." },
    { "@type": "HowToStep", "name": "Sweep k", "text": "For each candidate k, mask many times and record attacker success, utility and median displacement." },
    { "@type": "HowToStep", "name": "Choose or fall back", "text": "Pick the smallest k meeting both targets, or release aggregated counts or enclave access if none does." }
  ]
}
</script>

## Related Topics

- [Spatial K-Anonymity for Health Microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/) — the parent guide.
- [Enforcing Spatial K-Anonymity on Case Point Releases](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/enforcing-spatial-k-anonymity-on-case-point-releases/) — checking the chosen k is actually achieved.
- [Measuring Utility Loss After Geomasking](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/measuring-utility-loss-after-geomasking/) — broader utility metrics for the sweep.
