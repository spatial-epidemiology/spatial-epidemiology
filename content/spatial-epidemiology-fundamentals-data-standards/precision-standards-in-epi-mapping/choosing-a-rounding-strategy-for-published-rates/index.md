---
title: "Choosing a Rounding Strategy for Published Rates"
description: "How many digits a published rate carries is a statement about its precision and, at small scale, a disclosure question. Rounding to the rate's own uncertainty, controlled rounding for tables that must add up, and the back-calculation risk of too many decimals."
slug: "choosing-a-rounding-strategy-for-published-rates"
type: "howto"
breadcrumb: "Rounding Published Rates"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Choosing a Rounding Strategy for Published Rates

This guide, part of [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/), treats the number of digits in a published rate as a decision with two consequences: what it claims about precision, and what it lets a reader recover.

## Problem Context & Constraints

A tract rate of 47.3829 per 100,000 is a statement that the rate is known to four decimal places. It is not; with a numerator of eleven cases its 95% interval spans roughly 24 to 85. Every digit beyond the first or second is noise presented as information, and it invites readers to rank tracts by differences that the data cannot support.

Excess precision has a second consequence that matters more. A rate is a count divided by a population, and if the population is published — or can be looked up in a public census table — a rate with enough decimal places can be multiplied back to recover the count exactly. A table that suppresses a count of three and publishes the rate to four decimals has published the three.

Three constraints shape a rounding strategy. **Digits should reflect uncertainty**, so a rate is rounded to a precision its interval can support. **Rounding must not re-enable back-calculation** of suppressed or small counts, which means the rounding granularity must exceed the change in rate that one case produces. And **tables that must add up** — counts by area that sum to a published total — need controlled rounding, because rounding each cell independently makes the published cells disagree with the published total.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A rate with four decimals allowing exact recovery of a suppressed count from a public population, compared with a rounded rate that does not" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Extra Decimals Can Undo Suppression</title>
  <desc>A tract with a publicly available population of 2 214 and a suppressed case count. The published rate carries four decimal places, 135.5014 per 100 000; multiplying back by the public population gives 3.0000 cases, recovering the suppressed count exactly. Rounded to the nearest 50 per 100 000, the rate becomes 150, which is consistent with any count from about two to four and recovers nothing. The rounding granularity has to exceed the change in rate produced by one case.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Rate × public population = the count you suppressed</text>
  <rect x="40" y="50" width="330" height="190" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="205" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Published to four decimals</text>
  <text x="205" y="104" text-anchor="middle" font-size="10" fill="currentColor">rate 135.5014 per 100 000</text>
  <text x="205" y="128" text-anchor="middle" font-size="10" fill="currentColor">population 2 214 (public)</text>
  <text x="205" y="162" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">135.5014 × 2 214 / 100 000</text>
  <text x="205" y="186" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">= 3.0000 cases</text>
  <text x="205" y="220" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">the suppressed count, recovered</text>
  <rect x="410" y="50" width="330" height="190" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="575" y="74" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Rounded to the nearest 50</text>
  <text x="575" y="104" text-anchor="middle" font-size="10" fill="currentColor">rate 150 per 100 000</text>
  <text x="575" y="128" text-anchor="middle" font-size="10" fill="currentColor">population 2 214 (public)</text>
  <text x="575" y="162" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">consistent with 2.2 to 4.4 cases</text>
  <text x="575" y="186" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">nothing recovered</text>
  <text x="575" y="220" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">granularity exceeds one case's effect</text>
  <text x="390" y="276" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">one case changes this tract's rate by about 45 per 100 000 — round coarser than that</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2, `numpy` 1.26.4
- Rates with their counts, denominators and confidence intervals, before any rounding
- The disclosure policy's small-cell threshold
- Knowledge of which denominators are publicly available, since those are the ones that enable back-calculation

## Step-by-Step Solution

Compute, per area, the change in rate that one case produces; set the rounding granularity above it; check that rounding also matches the rate's own uncertainty; and use controlled rounding where published cells must sum to a total.

```python
# Rounding published rates to their precision without enabling back-calculation.
# Pinned: pandas==2.2.2, numpy==1.26.4
import logging
import math

import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("rounding")

PER = 100_000
NICE_STEPS = [0.1, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500]


def one_case_step(pop: pd.Series) -> pd.Series:
    """Change in the published rate caused by a single case."""
    return PER / pop.replace(0, np.nan)


def granularity(rates: pd.DataFrame, pop_col: str = "population",
                ci_lo: str = "lo", ci_hi: str = "hi") -> pd.DataFrame:
    """Rounding step per area: coarser than one case, and no finer than the interval."""
    out = rates.copy()
    step_case = one_case_step(out[pop_col])
    # Uncertainty-based precision: a tenth of the interval width is a generous ceiling.
    step_ci = (out[ci_hi] - out[ci_lo]) / 10.0
    need = np.maximum(step_case * 1.01, step_ci)
    out["round_to"] = [next((s for s in NICE_STEPS if s >= n), NICE_STEPS[-1])
                       if np.isfinite(n) else np.nan for n in need]
    out["rate_published"] = (out["rate"] / out["round_to"]).round() * out["round_to"]
    log.info("rounding steps assigned: %s", out["round_to"].value_counts().sort_index().to_dict())
    return out


def back_calculation_check(pub: pd.DataFrame, pop_col: str = "population",
                           count_col: str = "cases") -> pd.DataFrame:
    """Can the published rate and public population pin the count to one integer?"""
    lo = (pub["rate_published"] - pub["round_to"] / 2) * pub[pop_col] / PER
    hi = (pub["rate_published"] + pub["round_to"] / 2) * pub[pop_col] / PER
    candidates = np.floor(hi) - np.ceil(lo) + 1
    pub = pub.assign(count_candidates=candidates)
    pinned = pub["count_candidates"] <= 1
    if pinned.any():
        log.error("%d published rates pin their count to a single value", int(pinned.sum()))
    else:
        log.info("no published rate identifies its count uniquely")
    return pub


def controlled_round(cells: pd.Series, total: int, base: int = 5) -> pd.Series:
    """Round counts to a base so the rounded cells sum to the rounded total.

    Cells are rounded down, then the remainder is distributed to the cells with
    the largest fractional parts — a deterministic largest-remainder scheme.
    """
    q = cells / base
    down = np.floor(q)
    target = int(round(total / base))
    short = target - int(down.sum())
    order = (q - down).sort_values(ascending=False, kind="mergesort").index
    add = pd.Series(0, index=cells.index)
    add.loc[order[:max(short, 0)]] = 1
    out = ((down + add) * base).astype(int)
    assert out.sum() == target * base
    return out
```

Setting the step from the one-case effect, not from a fixed number of decimals, is the design point. A fixed rule — one decimal place everywhere — is too coarse for a large county, where one case moves the rate by a fraction of a unit, and dangerously fine for a small tract, where one case moves it by dozens. Deriving the step per area gives each rate the precision it can safely carry.

The back-calculation check verifies the rule rather than trusting it. For each published rate it computes how many integer counts are consistent with the rounded value and the public population; any rate that admits only one count has disclosed that count, whatever the rounding rule intended.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Independent rounding making cells disagree with the total compared with controlled rounding that preserves the sum" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Controlled Rounding Keeps the Table Adding Up</title>
  <desc>Five area counts that sum to a total of 104. Rounded independently to the nearest five, the cells become 25, 20, 15, 30 and 20, summing to 110, which no longer matches the total rounded to 105. Readers notice the mismatch and, worse, the discrepancy can leak information about which cells were rounded up. Controlled rounding rounds cells down and distributes the remainder to the cells with the largest fractional parts, breaking ties in a fixed order, giving 25, 20, 15, 25 and 20, which sum exactly to 105.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Independent rounding breaks the total; controlled rounding does not</text>
  <text x="140" y="62" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">true</text>
  <text x="200" y="62" text-anchor="middle" font-size="9.5" fill="currentColor">23</text>
  <text x="270" y="62" text-anchor="middle" font-size="9.5" fill="currentColor">18</text>
  <text x="340" y="62" text-anchor="middle" font-size="9.5" fill="currentColor">13</text>
  <text x="410" y="62" text-anchor="middle" font-size="9.5" fill="currentColor">28</text>
  <text x="480" y="62" text-anchor="middle" font-size="9.5" fill="currentColor">22</text>
  <text x="580" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">total 104</text>
  <text x="140" y="116" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">independent</text>
  <text x="200" y="116" text-anchor="middle" font-size="9.5" fill="currentColor">25</text>
  <text x="270" y="116" text-anchor="middle" font-size="9.5" fill="currentColor">20</text>
  <text x="340" y="116" text-anchor="middle" font-size="9.5" fill="currentColor">15</text>
  <text x="410" y="116" text-anchor="middle" font-size="9.5" fill="currentColor">30</text>
  <text x="480" y="116" text-anchor="middle" font-size="9.5" fill="currentColor">20</text>
  <text x="580" y="116" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">sums to 110 ≠ 105</text>
  <text x="140" y="170" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">controlled</text>
  <text x="200" y="170" text-anchor="middle" font-size="9.5" fill="currentColor">25</text>
  <text x="270" y="170" text-anchor="middle" font-size="9.5" fill="currentColor">20</text>
  <text x="340" y="170" text-anchor="middle" font-size="9.5" fill="currentColor">15</text>
  <text x="410" y="170" text-anchor="middle" font-size="9.5" fill="currentColor">25</text>
  <text x="480" y="170" text-anchor="middle" font-size="9.5" fill="currentColor">20</text>
  <text x="580" y="170" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">sums to 105 = 105</text>
  <line x1="150" y1="84" x2="640" y2="84" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <line x1="150" y1="138" x2="640" y2="138" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <text x="370" y="220" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">round down, then give the remainder to the largest fractional parts, deterministically</text>
  <text x="370" y="246" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">the same input always produces the same rounded table</text>
</svg>

## Validation & Edge Cases

**Rounding a suppressed count's neighbours.** Rounding does not replace suppression. A cell below the small-cell threshold is suppressed first; rounding applies to what remains, and the back-calculation check confirms the combination is safe.

**Public denominators you did not publish.** A rate paired with a population you withheld is still back-calculable if the population is in a public census table. Assume every census and survey population is available to the reader.

**Rounding ties.** Round-half-to-even and round-half-up differ at exact halves, which occur more often than expected with small integers. Choose one, record it, and apply it everywhere; the controlled rounding above uses a stable sort so ties resolve deterministically.

**Rates near zero.** Rounding a small positive rate to zero states that the rate is zero, which is false and may imply suppression where none occurred. Publish "less than" the smallest step instead of zero.

**Percentages and proportions.** The same logic applies: a proportion of 33.33% from a denominator of three is a disclosure. The one-case step for a proportion is one over the denominator.

```text
INFO rounding rounding steps assigned: {0.5: 58, 1: 214, 5: 611, 10: 402, 50: 188}
ERROR rounding 4 published rates pin their count to a single value
```

Those four rates are exactly the cases the check exists for: tracts with very large public populations where even a coarse step is finer than one case's effect on the rate would suggest, because the interval-based step dominated. Raising their step to the next value in the list, or rounding the population used for the rate as well, resolves them; the choice should be recorded against each area.

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Rounding step assigned per area as population grows, with the one-case step shown for comparison" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>The Safe Step Shrinks as Population Grows</title>
  <desc>The effect of a single case on a rate per 100 000 plotted against area population, falling steeply as population grows. The rounding step assigned by the procedure is drawn as a staircase that always sits above the one-case curve, so no published rate can pin its count. Small tracts receive coarse steps of fifty or a hundred; counties receive steps of one or less. A fixed one-decimal rule would sit far below the curve for small areas, which is where back-calculation happens.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The rounding staircase must stay above the one-case curve</text>
  <line x1="90" y1="216" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="216" x2="650" y2="216" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M100,62 C170,120 250,160 350,184 C450,198 550,204 645,206" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <text x="260" y="140" font-size="9.5" font-weight="700" fill="currentColor">one-case effect</text>
  <path d="M100,56 L180,56 L180,110 L270,110 L270,150 L380,150 L380,178 L500,178 L500,196 L645,196" fill="none" stroke="currentColor" stroke-width="2" opacity="0.6" stroke-dasharray="6 4"/>
  <text x="540" y="188" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">assigned step</text>
  <line x1="90" y1="212" x2="650" y2="212" stroke="currentColor" stroke-width="1.4" opacity="0.5" stroke-dasharray="2 3"/>
  <text x="120" y="208" font-size="9" fill="currentColor" opacity="0.8">fixed one-decimal rule</text>
  <text x="100" y="234" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">small tract</text>
  <text x="645" y="234" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">county</text>
  <text x="370" y="252" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">area population</text>
</svg>

## Compliance Notes

Record the rounding rule — the one-case criterion, the interval ceiling, the list of permitted steps, the tie-breaking rule and the controlled-rounding base — as configuration, and record per area the step applied and the result of the back-calculation check. Any published table with rounded rates should state the rounding rule in a footnote, because a reader comparing your rates with an unrounded source needs to know the difference is deliberate.

Rounding is a disclosure control as well as a presentation choice, and it belongs in the disclosure review alongside suppression. The two interact — a suppressed cell with rounded neighbours can still be recovered from a row total — so they should be evaluated together over the whole release, following [Detecting Differencing Attacks Across Published Tables](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/detecting-differencing-attacks-across-published-tables/).

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Round Published Rates to Their Precision Without Enabling Back-Calculation",
  "description": "Set each area's rounding step above the rate change one case produces and near its uncertainty, verify no rate pins its count, and use controlled rounding where cells must sum to a total.",
  "step": [
    { "@type": "HowToStep", "name": "Compute the one-case effect", "text": "Divide the rate base by each area's population to find how much a single case moves its published rate." },
    { "@type": "HowToStep", "name": "Set the step per area", "text": "Choose a rounding step above the one-case effect and no finer than a fraction of the rate's confidence interval, from a declared list of steps." },
    { "@type": "HowToStep", "name": "Check back-calculation", "text": "Count the integer case counts consistent with each rounded rate and the public population, and raise the step for any rate that admits only one." },
    { "@type": "HowToStep", "name": "Suppress before rounding", "text": "Apply small-cell suppression first and round only what remains, treating rounding as a complement to suppression rather than a replacement." },
    { "@type": "HowToStep", "name": "Use controlled rounding for totals", "text": "Round cells down and distribute the remainder deterministically to the largest fractional parts so published cells sum to the published total." },
    { "@type": "HowToStep", "name": "Document the rule", "text": "Record the rounding criteria, tie rule and per-area steps, and state the rule in a footnote on every published table." }
  ]
}
</script>

## Related Topics

- [Precision Standards in Epi-Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/) — the parent guide on precision governance for coordinates and values.
- [Setting Decimal Precision for Disease Coordinate Mapping](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/precision-standards-in-epi-mapping/setting-decimal-precision-for-disease-coordinate-mapping/) — the same principle applied to coordinates.
- [Small-Count Cell Suppression in Rate Maps](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/small-count-cell-suppression-in-rate-maps/) — the suppression rounding must work alongside.
