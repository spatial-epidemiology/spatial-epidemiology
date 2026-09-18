---
title: "Building an Urban Heat Island Index by Census Block"
description: "Combining surface temperature, canopy, imperviousness and population into a block-level heat index that a cooling programme can act on — with explicit weighting, a stated rural reference, and a rank stability check."
slug: "building-an-urban-heat-island-index-by-census-block"
type: "howto"
breadcrumb: "Heat Island Index"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Building an Urban Heat Island Index by Census Block

This guide, part of [Remote Sensing Indices for Health Studies](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/remote-sensing-indices-for-health/), builds the composite index that a city heat programme actually uses: one number per census block, ranked, with enough documentation that the ranking survives a council meeting.

## Problem Context & Constraints

A heat vulnerability index is a policy instrument wearing a statistical costume. It combines several layers — surface temperature, tree canopy, impervious surface, sometimes air conditioning prevalence and age structure — into a score that decides where shade trees and cooling centres go. Each combination step embeds a value judgement about how much one factor matters relative to another, and those judgements are usually buried in an unstated weighting.

Three specific problems follow. **Scale mismatch:** surface temperature at 30 m, canopy at 1 m, population at block level, and air conditioning at survey-area level do not share a geography, and the index inherits the coarsest one whatever resolution it is rendered at. **Standardisation choice:** converting each layer to a comparable scale by z-score, by percentile rank or by min–max produces different rankings from identical inputs, and the difference is largest in the tails, which is where the programme acts. **Reference ambiguity:** "urban heat island" is a difference from a rural baseline, and the baseline — which rural area, measured when — is frequently left undefined, which makes the magnitude uninterpretable even when the ranking is useful.

The constraint that keeps this honest is separating the *measurement* from the *value judgement*. The layers and their standardisation are technical; the weights are policy. Both must be recorded, but only one of them is the analyst's to choose.

<svg viewBox="0 0 780 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Four input layers at different native resolutions combining into one block-level index, with the weighting step marked as a policy decision" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Where the Technical Work Ends and the Policy Begins</title>
  <desc>Four input layers with their native resolutions listed: surface temperature at thirty metres, tree canopy at one metre, impervious surface at thirty metres, and population and age structure at block level. Each is summarised to census blocks and standardised, which is marked as the technical stage. The standardised layers then pass through a weighting step which is marked as a policy decision requiring sign-off, not an analytic default. The weighted combination produces the block index and its rank, which feeds the cooling programme. A note observes that changing the weights changes which blocks receive resources.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The weights are not an analytic choice — they decide who gets the trees</text>
  <rect x="24" y="46" width="166" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="107" y="68" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Surface temperature</text>
  <text x="107" y="86" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">30 m, night composite</text>
  <rect x="204" y="46" width="166" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="287" y="68" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Tree canopy</text>
  <text x="287" y="86" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">1 m classification</text>
  <rect x="384" y="46" width="166" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="467" y="68" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Impervious surface</text>
  <text x="467" y="86" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">30 m, percent cover</text>
  <rect x="564" y="46" width="192" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="660" y="68" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Population and age</text>
  <text x="660" y="86" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">block level, decennial</text>
  <line x1="107" y1="98" x2="107" y2="128" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="287" y1="98" x2="287" y2="128" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="467" y1="98" x2="467" y2="128" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="660" y1="98" x2="660" y2="128" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <rect x="24" y="128" width="732" height="48" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="390" y="148" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Technical: summarise each layer to blocks, standardise on one declared scale</text>
  <text x="390" y="166" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">the index inherits the coarsest input geography regardless of render resolution</text>
  <line x1="390" y1="176" x2="390" y2="206" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <rect x="180" y="206" width="420" height="48" rx="8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="6 4" opacity="0.8"/>
  <text x="390" y="226" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Policy: the weights, signed off and published</text>
  <text x="390" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">not a default, not a principal component, not the analyst's alone</text>
  <line x1="390" y1="254" x2="390" y2="278" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <rect x="264" y="278" width="252" height="34" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="390" y="300" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Block index and rank</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `pandas` 2.2.2, `geopandas` 0.14.4, `rasterio` 1.3.10
- A night-time surface temperature composite derived as in the sibling guide
- Tree canopy and impervious surface layers with documented vintages
- Census block geometry and population, matched to the same vintage
- A declared rural reference area for the heat island differential

## Step-by-Step Solution

Summarise each layer to blocks, standardise on one declared scale, apply published weights, and test how much the ranking moves under reasonable alternatives.

```python
# Block-level heat vulnerability index with explicit weights and a rank stability check.
# Pinned: numpy==1.26.4, pandas==2.2.2, geopandas==0.14.4
import logging

import numpy as np
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.heat")

# Published weights. These come from the programme's governance body, not from
# this script, and they are part of the released documentation.
WEIGHTS = {"lst_night": 0.40, "canopy_deficit": 0.25,
           "impervious": 0.20, "age65_share": 0.15}


def standardise(s: pd.Series, method: str = "percentile") -> pd.Series:
    """Put a layer on a common 0-1 scale. The METHOD changes the ranking tails."""
    x = s.astype(float)
    if method == "percentile":
        return x.rank(pct=True, na_option="keep")
    if method == "zscore":
        return (x - x.mean()) / x.std(ddof=0)
    if method == "minmax":
        rng = x.max() - x.min()
        return (x - x.min()) / rng if rng > 0 else x * 0.0
    raise ValueError(f"unknown standardisation: {method}")


def heat_index(blocks: pd.DataFrame, weights: dict = WEIGHTS,
               method: str = "percentile", min_pop: int = 20) -> pd.DataFrame:
    """Weighted composite index per block, with sparse blocks excluded."""
    missing = [c for c in weights if c not in blocks.columns]
    if missing:
        raise KeyError(f"index inputs missing: {missing}")
    if abs(sum(weights.values()) - 1.0) > 1e-9:
        raise ValueError("weights must sum to one so the score is interpretable")

    df = blocks.copy()
    keep = df["population"] >= min_pop
    log.info("blocks: %d total, %d below population floor excluded",
             len(df), int((~keep).sum()))
    df = df[keep].copy()

    z = pd.DataFrame({c: standardise(df[c], method) for c in weights}, index=df.index)
    df["heat_index"] = sum(z[c] * w for c, w in weights.items())
    df["heat_rank"] = df["heat_index"].rank(ascending=False, method="min").astype(int)
    df["heat_decile"] = pd.qcut(df["heat_index"], 10, labels=False, duplicates="drop") + 1
    log.info("index computed for %d blocks, method=%s, weights=%s",
             len(df), method, weights)
    return df


def rank_stability(blocks: pd.DataFrame, weights: dict = WEIGHTS,
                   methods=("percentile", "zscore", "minmax"),
                   jitter: float = 0.10, n_draws: int = 200,
                   seed: int = 20260918) -> pd.DataFrame:
    """How often does a block stay in the top decile under reasonable alternatives?"""
    rng = np.random.default_rng(seed)
    base = heat_index(blocks, weights, methods[0])
    top = set(base.loc[base["heat_decile"] == 10, "geoid"])
    hits = {g: 0 for g in base["geoid"]}
    trials = 0
    for m in methods:
        for _ in range(n_draws):
            w = {k: max(0.0, v + rng.uniform(-jitter, jitter)) for k, v in weights.items()}
            total = sum(w.values())
            w = {k: v / total for k, v in w.items()}
            d = heat_index(blocks, w, m)
            for g in d.loc[d["heat_decile"] == 10, "geoid"]:
                hits[g] = hits.get(g, 0) + 1
            trials += 1
    out = pd.DataFrame({"geoid": list(hits), "top_decile_frequency":
                        [hits[g] / trials for g in hits]})
    out["in_base_top_decile"] = out["geoid"].isin(top)
    stable = out[(out["in_base_top_decile"]) & (out["top_decile_frequency"] > 0.8)]
    log.info("rank stability over %d variants: %d/%d base top-decile blocks stable",
             trials, len(stable), len(top))
    return out
```

The rank stability check is what turns this from an index into a defensible allocation. It perturbs the weights within a stated tolerance and swaps the standardisation method, then reports how often each block stays in the top decile. Blocks that remain there across every variant are robust priorities; blocks that appear in half the variants are on a boundary, and a programme that treats them as identical to the robust ones is claiming a precision the data do not support.

The population floor exists because a block with four residents can top the index on a hot parking lot. Excluding them is a policy choice too, and the floor belongs in the documentation alongside the weights.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Blocks in the top decile split into those that are stable across index variants and those that appear only sometimes" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Which Priority Blocks Survive a Change of Method</title>
  <desc>A distribution of blocks by how often they land in the top decile across six hundred index variants with perturbed weights and different standardisation methods. A cluster at the right stays in the top decile in almost every variant and is labelled robust priority. A broad middle group appears between thirty and seventy per cent of the time and is labelled boundary: their inclusion depends on the weights chosen. A cluster at the left almost never appears. A note records that a programme should fund the robust group first and treat the boundary group as requiring a separate decision.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Not every top-decile block is equally a priority</text>
  <line x1="80" y1="230" x2="80" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="230" x2="660" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <rect x="96" y="176" width="46" height="54" fill="currentColor" fill-opacity="0.12"/>
  <rect x="150" y="190" width="46" height="40" fill="currentColor" fill-opacity="0.12"/>
  <rect x="204" y="166" width="46" height="64" fill="currentColor" fill-opacity="0.16"/>
  <rect x="258" y="142" width="46" height="88" fill="currentColor" fill-opacity="0.16"/>
  <rect x="312" y="128" width="46" height="102" fill="currentColor" fill-opacity="0.16"/>
  <rect x="366" y="136" width="46" height="94" fill="currentColor" fill-opacity="0.16"/>
  <rect x="420" y="158" width="46" height="72" fill="currentColor" fill-opacity="0.16"/>
  <rect x="474" y="148" width="46" height="82" fill="currentColor" fill-opacity="0.24"/>
  <rect x="528" y="110" width="46" height="120" fill="currentColor" fill-opacity="0.3"/>
  <rect x="582" y="70" width="46" height="160" fill="currentColor" fill-opacity="0.34"/>
  <line x1="466" y1="230" x2="466" y2="56" stroke="currentColor" stroke-width="1.3" opacity="0.5" stroke-dasharray="5 3"/>
  <text x="474" y="52" font-size="9.5" font-weight="700" fill="currentColor">80% threshold</text>
  <text x="300" y="98" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">boundary blocks</text>
  <text x="300" y="114" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">inclusion depends on the weights</text>
  <text x="600" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">robust</text>
  <text x="80" y="250" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0%</text>
  <text x="370" y="250" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">50%</text>
  <text x="640" y="250" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">100%</text>
  <text x="370" y="272" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">share of index variants placing the block in the top decile</text>
  <text x="370" y="290" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">Fund the robust group first; the boundary group needs a decision, not an algorithm</text>
</svg>

## Validation & Edge Cases

**Blocks with no valid temperature cells.** Small downtown blocks after masking can end up empty. Report them rather than filling them, and consider aggregating to block groups where the emptiness is widespread.

**A canopy layer from a different year.** High-resolution canopy products are updated irregularly. A 2018 canopy layer combined with a 2024 temperature composite will misrepresent any block where planting or removal happened, which is exactly where a programme wants to measure change.

**Correlated inputs.** Impervious surface and surface temperature correlate strongly, so weighting both effectively double-weights the same construct. Report the correlation matrix alongside the index; where two inputs correlate above roughly 0.8, the programme should decide whether it means to weight that construct twice.

**Standardisation on a clipped extent.** Percentile ranks are relative to whatever area is included. Adding the suburbs to a city-only index moves every rank. Fix the extent before computing and state it.

**The rural reference.** Where a heat island *differential* is reported rather than a rank, the rural reference area and its measurement dates must be stated. A differential against a nearby irrigated agricultural area and one against dry scrubland differ by several degrees.

```text
INFO exposure.heat blocks: 14208 total, 2166 below population floor excluded
INFO exposure.heat index computed for 12042 blocks, method=percentile, weights={'lst_night': 0.4, 'canopy_deficit': 0.25, 'impervious': 0.2, 'age65_share': 0.15}
INFO exposure.heat rank stability over 600 variants: 812/1204 base top-decile blocks stable
```

The standardisation method matters most in the tails, which is exactly where a cooling programme allocates its resources:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The same blocks ranked under percentile and z-score standardisation, with the top-ranked set differing" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Two Standardisations, Two Different Top Tens</title>
  <desc>Ten blocks ranked by the composite heat index under two standardisation methods. The middle of the ranking is almost identical. At the top, the z-score method gives extra weight to a block with one extreme value on a single input, pushing it into first place, while the percentile method caps that extreme and ranks a block that is consistently high on every input first. The difference in the top positions is where resources are allocated, which is why the method must be chosen deliberately and tested for stability.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The methods agree in the middle and disagree where the money goes</text>
  <text x="200" y="54" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">percentile ranks</text>
  <text x="540" y="54" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">z-scores</text>
  <text x="200" y="80" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">1 · block 214 (high on all)</text>
  <text x="200" y="102" text-anchor="middle" font-size="9.5" fill="currentColor">2 · block 087</text>
  <text x="200" y="124" text-anchor="middle" font-size="9.5" fill="currentColor">3 · block 331</text>
  <text x="200" y="146" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">4 · block 102</text>
  <text x="200" y="168" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">5 · block 059</text>
  <text x="540" y="80" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">1 · block 418 (one extreme input)</text>
  <text x="540" y="102" text-anchor="middle" font-size="9.5" fill="currentColor">2 · block 214</text>
  <text x="540" y="124" text-anchor="middle" font-size="9.5" fill="currentColor">3 · block 087</text>
  <text x="540" y="146" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">4 · block 102</text>
  <text x="540" y="168" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">5 · block 059</text>
  <line x1="370" y1="64" x2="370" y2="180" stroke="currentColor" stroke-width="1.1" opacity="0.35"/>
  <rect x="80" y="196" width="580" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="370" y="216" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">Positions 4 and 5 agree; positions 1 to 3 do not</text>
  <text x="370" y="232" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">choose the method deliberately and report the stability check</text>
  <text x="370" y="266" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">same inputs, same weights, only the standardisation changed</text>
</svg>

## Compliance Notes

Publish the index with its recipe. The record needs every input layer with vintage and native resolution, the summarisation method to blocks, the standardisation method, the weights with the body that approved them and the date, the population floor, the excluded-block count, the correlation matrix among inputs, and the rank stability results.

Heat indices drive resource allocation, so they attract scrutiny from the communities they rank. Two practices reduce avoidable conflict. Publish the block-level inputs alongside the score, so a neighbourhood association can see why their block scored as it did rather than only the score. And publish the stability analysis, because a block that sits on the boundary deserves to be described as such rather than presented as a precise fifty-first place.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Build a Block-Level Urban Heat Vulnerability Index With a Stability Check",
  "description": "Summarise temperature, canopy, imperviousness and population to census blocks, standardise and weight them under published governance, and test how far the ranking depends on those choices.",
  "step": [
    { "@type": "HowToStep", "name": "Summarise layers to blocks", "text": "Aggregate each input layer to census blocks, recording native resolution and vintage, and accept that the index inherits the coarsest input geography." },
    { "@type": "HowToStep", "name": "Standardise on one declared scale", "text": "Convert every layer with the same standardisation method, chosen and stated in advance because the method changes the ranking in the tails." },
    { "@type": "HowToStep", "name": "Apply published weights", "text": "Use weights approved by the programme's governance body, require them to sum to one, and record the approval date with them." },
    { "@type": "HowToStep", "name": "Apply a population floor", "text": "Exclude blocks with too few residents so an unpopulated hot surface cannot top the priority list, and document the floor." },
    { "@type": "HowToStep", "name": "Check rank stability", "text": "Perturb the weights within a stated tolerance and swap the standardisation method, reporting how often each block remains in the top decile." },
    { "@type": "HowToStep", "name": "Publish inputs with the score", "text": "Release the block-level input values, the correlation matrix and the stability results alongside the index so the ranking can be examined rather than only received." }
  ]
}
</script>

## Related Topics

- [Deriving Land Surface Temperature for Heat Vulnerability](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/remote-sensing-indices-for-health/deriving-land-surface-temperature-for-heat-vulnerability/) — producing the thermal input this index depends on.
- [Remote Sensing Indices for Health Studies](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/remote-sensing-indices-for-health/) — the parent guide on what each index measures.
- [Calculating the Two-Step Floating Catchment Area Index](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/calculating-the-two-step-floating-catchment-area-index/) — a composite index built with the same separation of measurement from policy weighting.
