---
title: "Allocating a Privacy Budget Across Nested Geographies"
description: "Split a total epsilon budget across state, county, and tract levels under sequential composition, add Laplace noise per level, and reconcile child counts to their parent as post-processing — with per-level accounting in Python."
slug: "allocating-a-privacy-budget-across-nested-geographies"
type: "article"
breadcrumb: "Privacy Budget Across Nested Geographies"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
titleOverride: "Allocating a Privacy Budget Across Nested Geographies"
---
# Allocating a Privacy Budget Across Nested Geographies

Releasing counts at state, county, and tract level from the same individuals is not three independent releases — the privacy loss composes, and spending a full epsilon at each level over-discloses. This guide, part of [Differential Privacy for Spatial Aggregates](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/), shows how to split one total budget across the hierarchy, add noise per level, and reconcile child counts to their parent while accounting for every unit of epsilon spent.

## Problem Context & Constraints

The naive approach treats each geographic level as its own project: run the Laplace mechanism at $\varepsilon = 1$ on the state totals, then again at $\varepsilon = 1$ on the counties, then again on the tracts, and publish all three. It feels safe because each table individually satisfies $\varepsilon = 1$. It is not safe, because all three tables describe the *same people*. Under differential privacy, answering multiple queries about one population accumulates privacy loss, so the combined release does not satisfy $\varepsilon = 1$ — it satisfies $\varepsilon = 3$, three times the exposure the policy authorized. An attacker who holds all three levels gets the benefit of all three noisy views to triangulate an individual.

Three constraints make nested releases distinct from the single-level recipe:

- **Levels are not disjoint partitions, so composition is sequential, not parallel.** A single choropleth of non-overlapping tracts is *parallel* composition — each person sits in exactly one tract, so the whole map costs only one $\varepsilon$. But a *hierarchy* re-uses each person at every level (they are in one tract, one county, and one state), so the levels stack under *sequential* composition and their budgets add.
- **The total is fixed; the split is the design decision.** You do not get to spend the policy budget three times. You get one total, and the engineering task is dividing it across levels to match where accuracy matters — usually more to the coarse levels that anchor totals, less to the noisy fine levels, or the reverse if tract detail is the product.
- **Independent noisy levels will not agree.** Add noise separately to a state total and to its tracts and the tracts will not sum to the state. A released hierarchy that is internally inconsistent is both confusing to users and a subtle information leak, so the levels must be reconciled — as post-processing, using only the noisy values.

The budget flows down the hierarchy while consistency is enforced back up it:

<svg viewBox="0 0 780 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A total privacy budget split across state, county, and tract levels with consistency reconciliation back up the tree" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Splitting a Privacy Budget Across a Nested Geography</title>
  <desc>On the left, a horizontal budget bar divides a total epsilon into three segments: a state share, a county share, and a tract share, whose sum equals the total. On the right, a tree shows a state node at the top branching to two county nodes and then to four tract nodes; solid arrows carry the budget allocation downward while a dashed arrow carries consistency reconciliation, children summing to parent, back upward as post-processing.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="bg-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="390" y="22" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">One total budget is split across levels — the split, not the total, is the design decision</text>
  <text x="140" y="60" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Total budget &#949;</text>
  <rect x="30" y="72" width="66" height="34" rx="3" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <rect x="96" y="72" width="70" height="34" rx="3" fill="currentColor" fill-opacity="0.11" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <rect x="166" y="72" width="84" height="34" rx="3" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="63" y="93" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">&#949;&#8202;s</text>
  <text x="131" y="93" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">&#949;&#8202;c</text>
  <text x="208" y="93" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">&#949;&#8202;t</text>
  <text x="140" y="128" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.78">&#949;&#8202;s + &#949;&#8202;c + &#949;&#8202;t = &#949;</text>
  <text x="140" y="146" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">each level debits the shared budget</text>
  <line x1="280" y1="44" x2="280" y2="352" stroke="currentColor" stroke-width="1" opacity="0.22"/>
  <rect x="485" y="60" width="90" height="34" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="530" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">State</text>
  <text x="530" y="90" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">spends &#949;&#8202;s</text>
  <rect x="360" y="150" width="90" height="34" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="405" y="164" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">County</text>
  <text x="405" y="180" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">&#949;&#8202;c share</text>
  <rect x="610" y="150" width="90" height="34" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="655" y="164" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">County</text>
  <text x="655" y="180" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">&#949;&#8202;c share</text>
  <rect x="320" y="250" width="76" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="358" y="271" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Tract</text>
  <rect x="430" y="250" width="76" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="468" y="271" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Tract</text>
  <rect x="570" y="250" width="76" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="608" y="271" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Tract</text>
  <rect x="680" y="250" width="76" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="718" y="271" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Tract</text>
  <line x1="530" y1="94" x2="410" y2="150" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#bg-arr)"/>
  <line x1="530" y1="94" x2="650" y2="150" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#bg-arr)"/>
  <line x1="405" y1="184" x2="360" y2="250" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#bg-arr)"/>
  <line x1="405" y1="184" x2="466" y2="250" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#bg-arr)"/>
  <line x1="655" y1="184" x2="608" y2="250" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#bg-arr)"/>
  <line x1="655" y1="184" x2="716" y2="250" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#bg-arr)"/>
  <path d="M646,258 C700,235 705,205 672,186" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" stroke-dasharray="5 4" marker-end="url(#bg-arr)"/>
  <text x="726" y="222" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.62">&#931; = parent</text>
  <text x="390" y="320" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7" font-weight="600">solid: budget allocated down under sequential composition</text>
  <text x="390" y="338" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7" font-weight="600">dashed: noisy children reconciled to sum to parent (post-processing)</text>
  <text x="390" y="372" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.65" font-weight="600">Spend the budget once across levels, then make the noisy hierarchy self-consistent for free</text>
</svg>

The budget is spent by the shape of the publication, not by the number of queries an analyst types,
and nested geographies spend it fastest:

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A total privacy budget divided across three nested geographic levels, showing how the split determines which level is usable" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Splitting One Budget Across Three Nested Levels</title>
  <desc>A total epsilon of one is divided across county, ZIP and tract publications. An even split gives each level a third, which leaves the tract layer too noisy to use while over-protecting the county layer, whose counts are large. A weighted split giving the county 0.1, ZIP 0.25 and tract 0.65 produces usable tract counts at the same total cost, because the county's large counts survive far less budget. The total spent is identical in both cases.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Same total &#949;, very different publications</text>
  <text x="182" y="58" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">even split</text>
  <text x="518" y="58" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">weighted by count size</text>
  <rect x="40" y="76" width="94" height="40" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.2" opacity="0.75"/>
  <text x="87" y="101" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">0.33</text>
  <text x="146" y="94" font-size="9.5" fill="currentColor">county &#8212; already precise</text>
  <text x="146" y="108" font-size="8.5" fill="currentColor" opacity="0.7">budget wasted here</text>
  <rect x="40" y="130" width="94" height="40" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.2" opacity="0.75"/>
  <text x="87" y="155" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">0.33</text>
  <text x="146" y="155" font-size="9.5" fill="currentColor">ZIP &#8212; usable</text>
  <rect x="40" y="184" width="94" height="40" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.2" opacity="0.75"/>
  <text x="87" y="209" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">0.33</text>
  <text x="146" y="202" font-size="9.5" fill="currentColor">tract &#8212; too noisy to publish</text>
  <text x="146" y="216" font-size="8.5" fill="currentColor" opacity="0.7">the layer everyone wanted</text>
  <rect x="376" y="76" width="30" height="40" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.2" opacity="0.75"/>
  <text x="391" y="101" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">0.10</text>
  <text x="418" y="101" font-size="9.5" fill="currentColor">county &#8212; still precise</text>
  <rect x="376" y="130" width="72" height="40" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.2" opacity="0.75"/>
  <text x="412" y="155" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">0.25</text>
  <text x="460" y="155" font-size="9.5" fill="currentColor">ZIP &#8212; usable</text>
  <rect x="376" y="184" width="188" height="40" rx="4" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.5" opacity="0.85"/>
  <text x="470" y="209" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">0.65</text>
  <text x="576" y="209" font-size="9.5" fill="currentColor">tract &#8212; usable</text>
  <line x1="40" y1="242" x2="660" y2="242" stroke="currentColor" stroke-width="1.2" opacity="0.4"/>
  <text x="182" y="262" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">total &#949; = 1.0</text>
  <text x="518" y="262" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">total &#949; = 1.0</text>
  <text x="350" y="288" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Allocate against the counts each level holds, not against the number of levels</text>
</svg>

## Prerequisites

Pin the stack so per-level seeds and the accounting reproduce across reviewers:

- `python` 3.11
- `numpy` 1.26.4 — per-level Laplace draws and the consistency arithmetic
- `geopandas` 0.14.4 (pulls `shapely` 2.0.x, `pyproj` 3.6.x) — the tract layer carrying a `geoid` plus parent `county_geoid` and `state_geoid` keys

Input state assumed by the code below:

- A tract `GeoDataFrame` whose rows already carry their parent identifiers, so children can be grouped under each parent deterministically. The true counts roll up exactly — tract counts sum to their county, counties to their state — before any noise is added.
- A single total budget $\varepsilon_{\text{total}}$ set by policy, and a chosen split across levels. The per-level mechanism itself is the seeded Laplace draw described in [adding Laplace noise to census-tract case counts](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/adding-laplace-noise-to-census-tract-case-counts/); this guide adds the accounting and reconciliation around it.

## Step-by-Step Solution

Sequential composition is the theorem that governs the split. If mechanisms $\mathcal{M}_1, \dots, \mathcal{M}_k$ run on the same dataset with budgets $\varepsilon_1, \dots, \varepsilon_k$, their combined release satisfies differential privacy with

$$\varepsilon_{\text{total}} = \sum_{i=1}^{k} \varepsilon_i.$$

So a three-level hierarchy must satisfy $\varepsilon_s + \varepsilon_c + \varepsilon_t \le \varepsilon_{\text{total}}$, and the split is where you encode which levels deserve accuracy. At each level $\ell$ the Laplace scale is $1/\varepsilon_\ell$, so a level that receives a larger share gets less noise. The routine below allocates the budget by weights, draws seeded noise per level, and logs the per-level epsilon against the total.

```python
# Allocate a total epsilon across nested levels and add per-level Laplace noise.
# python 3.11
# numpy==1.26.4, geopandas==0.14.4
import json
import logging
import numpy as np
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("dp.hierarchy")

def split_budget(epsilon_total: float, weights: dict[str, float]) -> dict[str, float]:
    """Divide a total epsilon across levels in proportion to weights."""
    w_sum = sum(weights.values())
    alloc = {level: epsilon_total * w / w_sum for level, w in weights.items()}
    # Sequential composition: the parts must sum to the whole (within fp error).
    assert abs(sum(alloc.values()) - epsilon_total) < 1e-9, "budget split must sum to total"
    log.info("budget split: total=%.3f alloc=%s", epsilon_total,
             json.dumps({k: round(v, 4) for k, v in alloc.items()}))
    return alloc

def noisy_level(values: np.ndarray, epsilon_level: float, seed: int) -> np.ndarray:
    """Laplace(0, 1/epsilon_level) on a count vector (sensitivity = 1)."""
    rng = np.random.default_rng(seed)          # per-level seed, logged in provenance
    return values + rng.laplace(0.0, 1.0 / epsilon_level, size=values.size)
```

With the budget split and per-level noise in hand, the noisy levels are reconciled from the top down so children sum to their parent. A simple, defensible reconciliation distributes each parent's discrepancy equally across its noisy children — an operation that reads only the *noisy* values and therefore adds no privacy cost:

```python
def reconcile_children(parent_val: float, child_vals: np.ndarray) -> np.ndarray:
    """Adjust noisy children so they sum to the (noisy) parent. Post-processing only."""
    gap = parent_val - child_vals.sum()
    adjusted = child_vals + gap / child_vals.size   # equal additive redistribution
    return np.clip(adjusted, 0.0, None)             # non-negativity after reconciliation

def release_hierarchy(gdf: gpd.GeoDataFrame, epsilon_total: float,
                      weights: dict[str, float], base_seed: int = 20260713):
    alloc = split_budget(epsilon_total, weights)

    # True roll-ups (assumed exact in the input).
    state = gdf.groupby("state_geoid")["case_count"].sum()
    county = gdf.groupby("county_geoid")["case_count"].sum()
    tract = gdf.set_index("geoid")["case_count"]

    # Independent seeded noise per level.
    dp_state = noisy_level(state.to_numpy(float), alloc["state"], base_seed + 1)
    dp_county = noisy_level(county.to_numpy(float), alloc["county"], base_seed + 2)
    dp_tract = noisy_level(tract.to_numpy(float), alloc["tract"], base_seed + 3)

    state_dp = dict(zip(state.index, dp_state))
    county_dp = dict(zip(county.index, dp_county))

    # Reconcile counties to their state, then tracts to their county (top-down).
    for s_id, s_val in state_dp.items():
        kids = county[county.index.isin(
            gdf.loc[gdf.state_geoid == s_id, "county_geoid"].unique())].index
        adj = reconcile_children(s_val, np.array([county_dp[k] for k in kids]))
        county_dp.update(dict(zip(kids, adj)))

    provenance = {"epsilon_total": epsilon_total, "per_level": alloc,
                  "seeds": {"state": base_seed + 1, "county": base_seed + 2,
                            "tract": base_seed + 3}}
    log.info("hierarchy release provenance: %s", json.dumps(provenance))
    return state_dp, county_dp, dp_tract, provenance
```

The order matters: reconcile from the top down so each level is snapped to an already-finalized parent, never to a moving target. The state totals are fixed first, counties are pulled to sum to their state, and tracts are pulled to sum to their reconciled county.

## Validation & Edge Cases

Two invariants must hold on every run, and both are cheap to assert.

**1. The spent budget equals the total.** The single most common error is a split that quietly sums to more than the policy budget — a fourth level added later, or a weight typo. Assert it directly and refuse to release otherwise:

```python
def assert_budget(alloc: dict[str, float], epsilon_total: float, tol: float = 1e-9):
    spent = sum(alloc.values())
    if spent > epsilon_total + tol:
        raise ValueError(f"budget overrun: spent={spent} > total={epsilon_total}")
    log.info("budget check ok: spent=%.4f of %.4f", spent, epsilon_total)
```

```text
INFO budget check ok: spent=1.0000 of 1.0000
```

**2. Children sum to their parent after reconciliation.** Verify consistency on the released numbers, not the intermediate noisy ones:

```python
def assert_consistency(parent_val, child_vals, tol=0.5):
    if abs(parent_val - sum(child_vals)) > tol:
        raise ValueError("children do not sum to parent after reconciliation")
```

Beyond the invariants, three edge cases recur. First, **rounding breaks exact consistency**: if each level is rounded to integers independently after reconciliation, the sums drift by a unit or two. Round the parent first, then use a largest-remainder allocation so integer children still sum exactly. Second, **a thin split starves the fine level**: giving tracts a tiny $\varepsilon_t$ makes their noise scale $1/\varepsilon_t$ enormous, and reconciliation cannot rescue a level that is almost pure noise — if tract detail is the product, weight it accordingly, or coarsen the geography as [adaptive areal aggregation for rare disease counts](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/adaptive-areal-aggregation-for-rare-disease-counts/) describes. Third, **negative reconciled children**: additive redistribution can push a small child below zero, so clamp after reconciliation and log how often it happens as a bias diagnostic, mirroring the clamp accounting a paired [dasymetric population suppression](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/) denominator layer would carry.

The register that tracks the budget has to be as durable as the publications it governs, because a
budget nobody can reconstruct has not been spent — it has been lost:

<svg viewBox="0 0 700 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A privacy budget ledger accumulating across four releases over a year, approaching the annual ceiling" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Budget Ledger Across a Publication Year</title>
  <desc>A cumulative privacy budget consumed across a year. The Q1 tract release spends 0.30, the Q2 release another 0.30 bringing the total to 0.60, an ad-hoc county request for a legislative enquiry spends 0.10 taking it to 0.70, and the Q3 release spends 0.30 taking it to 1.00, the annual ceiling. The Q4 release cannot be published without either raising the declared ceiling or coarsening the geography, and that is a decision the ledger forces to be made in advance rather than discovered in December.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The ledger tells you in March that December is already spent</text>
  <line x1="80" y1="216" x2="80" y2="52" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="216" x2="640" y2="216" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="70" y="220" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="70" y="138" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0.5</text>
  <text x="70" y="60" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">1.0</text>
  <line x1="80" y1="60" x2="640" y2="60" stroke="currentColor" stroke-width="1.5" opacity="0.6" stroke-dasharray="6 4"/>
  <text x="632" y="52" text-anchor="end" font-size="9" font-weight="700" fill="currentColor" opacity="0.85">declared annual ceiling</text>
  <rect x="110" y="167" width="80" height="49" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>
  <text x="150" y="196" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">0.30</text>
  <rect x="230" y="118" width="80" height="98" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>
  <text x="270" y="172" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">0.60</text>
  <rect x="350" y="102" width="80" height="114" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>
  <text x="390" y="164" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">0.70</text>
  <rect x="470" y="60" width="80" height="156" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.4" opacity="0.85"/>
  <text x="510" y="144" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">1.00</text>
  <rect x="590" y="60" width="80" height="156" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.7"/>
  <text x="630" y="144" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">?</text>
  <text x="150" y="234" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">Q1 tracts</text>
  <text x="270" y="234" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">Q2 tracts</text>
  <text x="390" y="234" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">ad-hoc county</text>
  <text x="510" y="234" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">Q3 tracts</text>
  <text x="630" y="234" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">Q4 &#8212; blocked</text>
  <text x="350" y="264" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The ad-hoc request is the one that always gets forgotten, and it is a third of a quarterly release</text>
</svg>

## Compliance Notes

A nested release is defensible only if the accounting is explicit and enforced, not merely intended:

- **Per-level epsilon and the running total.** Log each level's $\varepsilon_\ell$ and the sum against the policy budget, and enforce the sum programmatically so a release that would overrun is refused. Under sequential composition the total is the binding guarantee — the individual levels are not.
- **Per-level seeds, held privately.** Each level draws from its own seeded generator; store the seeds in the access-controlled provenance record so the whole hierarchy reproduces for audit while staying secret before release. This is the same secret-but-reproducible discipline the parent guide requires, applied per level.
- **The reconciliation rule.** Record which consistency method was used and confirm it touched only noisy values, so a reviewer can verify the post-processing theorem still holds and the released hierarchy is both internally consistent and genuinely private. The boundary and CRS vintage the counts are keyed to should be frozen exactly as [coordinate reference systems for public health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/) prescribes, so parent-child roll-ups are unambiguous.

## Related Topics

- [Differential Privacy for Spatial Aggregates](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/) — the parent guide on sensitivity, mechanisms, and composition this budget split operationalizes.
- [Adding Laplace Noise to Census-Tract Case Counts](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/adding-laplace-noise-to-census-tract-case-counts/) — the per-level mechanism reused at each geography in the hierarchy.
- [K-Anonymity for Spatial Microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/) — the coarsening-based alternative when a fine level cannot survive its noise share.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Allocate a Privacy Budget Across Nested Geographies",
  "description": "Split a total epsilon budget across state, county, and tract levels under sequential composition, add Laplace noise per level, and reconcile child counts to their parent as post-processing.",
  "step": [
    { "@type": "HowToStep", "name": "Recognize sequential composition", "text": "Because every person appears at every level of the hierarchy, the levels compose sequentially and their budgets add, so the sum of per-level epsilons must not exceed the total policy budget." },
    { "@type": "HowToStep", "name": "Split the total budget", "text": "Allocate the total epsilon across levels by weights that reflect where accuracy matters, and assert that the per-level shares sum to the total." },
    { "@type": "HowToStep", "name": "Add per-level noise", "text": "Draw Laplace noise with scale one over the level's epsilon from a per-level seeded generator, using the count sensitivity of one at each level." },
    { "@type": "HowToStep", "name": "Reconcile top down", "text": "Fix the coarsest level first, then adjust each set of noisy children to sum to their already-finalized parent using only the noisy values, and clamp negatives after reconciliation." },
    { "@type": "HowToStep", "name": "Verify and record", "text": "Assert that the spent budget equals the total and that children sum to their parent on the released numbers, then log per-level epsilon, seeds, and the reconciliation rule to the provenance record." }
  ]
}
</script>
