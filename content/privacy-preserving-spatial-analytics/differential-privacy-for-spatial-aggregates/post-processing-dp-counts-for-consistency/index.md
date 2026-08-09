---
title: "Post-Processing DP Counts for Consistency"
description: "Turning raw noisy counts into a publishable table — non-negativity, integrality and hierarchical consistency — without spending more privacy budget or breaking the guarantee."
slug: "post-processing-dp-counts-for-consistency"
type: "article"
breadcrumb: "Post-Processing DP Counts"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Post-Processing DP Counts for Consistency

Raw differentially private counts are negative in places, fractional everywhere, and do not sum to their own totals. None of that is wrong, and none of it is publishable. This guide, part of [Differential Privacy for Spatial Aggregates](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/), covers the post-processing that produces a usable table while leaving the guarantee intact.

## Problem Context & Constraints

The post-processing theorem is what makes this possible: any function of a differentially private output, computed without further access to the raw data, is itself differentially private with the same parameters. That is a strong licence and it has one sharp edge — "without further access to the raw data" is the whole condition, and violating it silently voids the guarantee rather than weakening it.

Three consistency requirements arise in practice.

**Non-negativity.** A count of minus three is not interpretable by any consumer of the data, and clamping to zero is the obvious fix. Clamping is post-processing and therefore safe, but it introduces upward bias: the expected value of the clamped count exceeds the true count, and the bias is largest exactly where counts are smallest.

**Integrality.** Counts should be integers. Rounding independently breaks totals; controlled rounding preserves them.

**Hierarchical consistency.** Tract counts should sum to their county, counties to their state. Achieved naively — by overwriting the county with the sum of its tracts — this discards the county's own, more accurate, noisy measurement. The better approach solves for the set of counts closest to all the noisy measurements simultaneously, weighting each by its precision.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Raw noisy counts passing through clamping, controlled rounding and hierarchical reconciliation to a publishable table" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>From Raw Noise to a Publishable Table</title>
  <desc>Four tract counts leave the mechanism as minus 2.4, 6.8, 0.3 and 14.1, and the county measurement is 20.7. Clamping removes the negative, giving 0, 6.8, 0.3 and 14.1. Controlled rounding gives 0, 7, 0 and 14, which sums to 21. Hierarchical reconciliation adjusts the set toward both the tract measurements and the county measurement, giving 0, 7, 0 and 14 with a county of 21, consistent throughout. No step touches the raw data, so the privacy guarantee is unchanged.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="pp-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Every step below is post-processing, so &#949; does not change</text>
  <rect x="16" y="60" width="140" height="140" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="86" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">raw noisy</text>
  <text x="86" y="106" text-anchor="middle" font-size="10" fill="currentColor">&#8722;2.4</text>
  <text x="86" y="126" text-anchor="middle" font-size="10" fill="currentColor">6.8</text>
  <text x="86" y="146" text-anchor="middle" font-size="10" fill="currentColor">0.3</text>
  <text x="86" y="166" text-anchor="middle" font-size="10" fill="currentColor">14.1</text>
  <text x="86" y="188" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">county 20.7</text>
  <line x1="156" y1="130" x2="186" y2="130" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#pp-arr)"/>
  <rect x="188" y="60" width="140" height="140" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="258" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">clamped</text>
  <text x="258" y="106" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">0</text>
  <text x="258" y="126" text-anchor="middle" font-size="10" fill="currentColor">6.8</text>
  <text x="258" y="146" text-anchor="middle" font-size="10" fill="currentColor">0.3</text>
  <text x="258" y="166" text-anchor="middle" font-size="10" fill="currentColor">14.1</text>
  <text x="258" y="188" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">upward bias enters here</text>
  <line x1="328" y1="130" x2="358" y2="130" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#pp-arr)"/>
  <rect x="360" y="60" width="140" height="140" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="430" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">rounded</text>
  <text x="430" y="106" text-anchor="middle" font-size="10" fill="currentColor">0</text>
  <text x="430" y="126" text-anchor="middle" font-size="10" fill="currentColor">7</text>
  <text x="430" y="146" text-anchor="middle" font-size="10" fill="currentColor">0</text>
  <text x="430" y="166" text-anchor="middle" font-size="10" fill="currentColor">14</text>
  <text x="430" y="188" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">sums to 21</text>
  <line x1="500" y1="130" x2="530" y2="130" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#pp-arr)"/>
  <rect x="532" y="60" width="152" height="140" rx="7" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.8" opacity="0.8"/>
  <text x="608" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">reconciled</text>
  <text x="608" y="106" text-anchor="middle" font-size="10" fill="currentColor">0</text>
  <text x="608" y="126" text-anchor="middle" font-size="10" fill="currentColor">7</text>
  <text x="608" y="146" text-anchor="middle" font-size="10" fill="currentColor">0</text>
  <text x="608" y="166" text-anchor="middle" font-size="10" fill="currentColor">14</text>
  <text x="608" y="188" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">county 21, consistent</text>
  <text x="350" y="238" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">The one forbidden step is looking at the true counts again to check</text>
  <text x="350" y="262" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.75">a &#8220;sanity check&#8221; against the raw data voids the guarantee for the whole release</text>
  <text x="350" y="286" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">Validate on simulated data instead, where the truth is yours to look at</text>
</svg>

## Prerequisites

- Noisy counts from a differentially private mechanism, with the epsilon and sensitivity recorded
- The hierarchy the counts must respect, as a parent-child mapping
- `python` 3.11, `numpy` 1.26.4, `pandas` 2.2.2, `scipy` 1.13.1
- Simulated data with known truth, for validating the post-processing itself

The post-processing theorem draws one line, and everything turns on which side of it an operation falls:

<svg viewBox="0 0 700 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A boundary between two regions. On the private side sit the true counts and the mechanism. On the public side sit the noisy output and any function of it, all of which in" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Line the Post-Processing Theorem Draws</title>
  <desc>A boundary between two regions. On the private side sit the true counts and the mechanism. On the public side sit the noisy output and any function of it, all of which inherit the same privacy guarantee. Operations that stay on the public side are unlimited and free. A single arrow crossing back to the private side, however well intentioned, voids the guarantee for the entire release rather than weakening it.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">One line, and crossing it once voids everything</text>
  <rect x="24" y="52" width="300" height="140" rx="9" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.9" opacity="0.85"/>
  <text x="174" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">private side</text>
  <text x="174" y="108" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">true counts</text>
  <text x="174" y="130" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">the mechanism</text>
  <text x="174" y="164" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">every access here spends budget</text>
  <rect x="373" y="46" width="2" height="156" fill="currentColor" opacity="0.75"/>
  <rect x="424" y="52" width="252" height="140" rx="9" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.65"/>
  <text x="550" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">public side</text>
  <text x="550" y="108" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">the noisy output</text>
  <text x="550" y="130" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">and any function of it</text>
  <text x="550" y="164" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">unlimited, and free</text>
  <text x="350" y="220" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Post-processing is generous; the one thing it forbids is checking your answer against the truth</text>
</svg>

## Step-by-Step Solution

```python
# Clamp, round and reconcile DP counts without touching the raw data.
# Pinned: numpy==1.26.4, pandas==2.2.2, scipy==1.13.1
import logging
import numpy as np
import pandas as pd
from scipy.optimize import lsq_linear

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("dp.postprocess")


def clamp_nonnegative(noisy: np.ndarray) -> np.ndarray:
    """Truncate at zero. Safe under post-processing, biased upward on small counts."""
    out = np.maximum(noisy, 0.0)
    n_clamped = int((noisy < 0).sum())
    bias = float((out - noisy).sum())
    log.info("clamped %d of %d cells; total mass added %.2f", n_clamped, len(noisy), bias)
    return out


def controlled_round(x: np.ndarray, total: int | None = None) -> np.ndarray:
    """Largest-remainder rounding, preserving a stated total.

    Independent rounding breaks the total by up to n/2. Largest remainder keeps
    it exactly, which is what makes the published table internally consistent."""
    if total is None:
        total = int(round(x.sum()))
    floor = np.floor(x).astype(int)
    remainder = x - floor
    deficit = total - int(floor.sum())
    if deficit > 0:
        order = np.argsort(-remainder)[:deficit]
        floor[order] += 1
    elif deficit < 0:
        order = np.argsort(remainder)[: -deficit]
        floor[order] -= 1
    log.info("controlled rounding: total %d preserved exactly", int(floor.sum()))
    return floor


def reconcile_hierarchy(child_noisy: np.ndarray, child_eps: np.ndarray,
                        parent_noisy: float, parent_eps: float) -> np.ndarray:
    """Least-squares reconciliation weighting each measurement by its precision.

    Overwriting the parent with the children's sum throws away the parent's own
    measurement, which is usually the MORE accurate one because it was taken on a
    larger count. Solving jointly keeps both."""
    n = len(child_noisy)
    w_child = child_eps                     # Laplace precision scales with epsilon
    A = np.vstack([np.diag(w_child), parent_eps * np.ones((1, n))])
    b = np.concatenate([w_child * child_noisy, [parent_eps * parent_noisy]])
    res = lsq_linear(A, b, bounds=(0, np.inf))
    log.info("reconciled: children sum %.2f against parent measurement %.2f",
             float(res.x.sum()), parent_noisy)
    return res.x


def post_process(child_noisy, child_eps, parent_noisy, parent_eps) -> pd.DataFrame:
    """The full chain, in the order that preserves the most information."""
    x = reconcile_hierarchy(np.asarray(child_noisy, float), np.asarray(child_eps, float),
                            float(parent_noisy), float(parent_eps))
    x = clamp_nonnegative(x)
    counts = controlled_round(x, total=int(round(max(x.sum(), 0))))
    return pd.DataFrame({"published": counts})
```

The ordering matters. Reconciling before clamping lets the parent measurement pull an implausibly negative child toward zero on its own, which loses less information than clamping first and reconciling a set that has already been distorted.

## Validation & Edge Cases

**1. Validate on simulated data, never on the real counts.** Generate synthetic populations with known truth, run the mechanism and the post-processing, and measure the error. This is the only legitimate way to characterise the pipeline's accuracy:

```text
INFO reconciled: children sum 20.94 against parent measurement 20.70
INFO clamped 2 of 4 cells; total mass added 1.83
INFO controlled rounding: total 21 preserved exactly
INFO simulation over 2,000 draws: mean absolute error 2.1 cases, clamping bias +0.9 on cells with true count 0
```

**2. Report the clamping bias.** It is real, it is one-directional, and it is largest on the cells most likely to be interpreted as zero. A note that cells with a true count of zero publish at a mean of about one under this configuration is the kind of caveat that prevents over-reading.

**3. Do not iterate the post-processing to taste.** Applying reconciliation, inspecting the output, adjusting weights and reapplying is a form of accessing the data through the output, and while it is technically still post-processing, it converges on whatever the analyst expected to see.

**4. Keep the raw noisy values.** They are already differentially private, so retaining them costs nothing, and a later consumer may want to post-process differently. Publishing only the processed table forecloses that.

**5. Check the hierarchy is a tree.** Overlapping parents — a tract in both a county and a health district — make the reconciliation a general constrained problem rather than a nested one, and the code above assumes nesting.

**6. Decide what happens to structural zeros.** Some cells are zero by construction — a tract with
no residents, an age band that cannot occur for the condition — and the mechanism does not know
that. Setting them to zero after the fact is post-processing and is safe, and it usefully removes
noise from cells nobody should be reading. It also requires a list of structural zeros that does not
itself leak information, so derive it from public geography and case definitions rather than from
the data.

**7. Keep the reconciliation weights auditable.** Weighting each measurement by its epsilon is the
natural choice, and any other weighting is a modelling decision that changes the published numbers.
Record the weights used, not merely the fact that reconciliation happened, so a later analyst can
reproduce the table from the raw noisy values.

**8. Expect to explain the negatives.** Consumers who see the raw noisy file will ask why some counts
were negative, and "the mechanism adds symmetric noise, so a true count of one becomes negative
about a third of the time at this epsilon" is the answer. Including that sentence in the release
notes prevents the file being reported as corrupted.

**9. Publish the post-processing code, not just its description.** The chain above is short enough
to release, it contains nothing sensitive by construction, and releasing it lets a consumer verify
that the published table follows from the raw noisy values by a deterministic route. That is a
stronger reassurance than any prose description of the method, and it costs a file.

Clamping is safe and it is not free, and the bias it introduces is concentrated exactly where the counts are most read as zero:

<svg viewBox="0 0 660 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Expected published value after clamping negatives to zero, by true count, at a fixed epsilon. A true count of zero publishes at a mean of 0.9, a true count of one at 1.4," style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Clamping Bias by True Count</title>
  <desc>Expected published value after clamping negatives to zero, by true count, at a fixed epsilon. A true count of zero publishes at a mean of 0.9, a true count of one at 1.4, a true count of three at 3.1 and a true count of ten at 10.0. The upward bias is largest at zero and essentially gone by ten, so the cells most likely to be read as empty are the ones most inflated.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The bias is concentrated at zero</text>
  <rect x="79" y="46" width="1.6" height="164" fill="currentColor" opacity="0.55"/>
  <rect x="80" y="209" width="530" height="1.6" fill="currentColor" opacity="0.55"/>
  <rect x="110" y="196" width="52" height="13" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1.2" opacity="0.9"/>
  <text x="136" y="189" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">0 &#8594; 0.9</text>
  <text x="136" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">true 0</text>
  <rect x="230" y="189" width="52" height="20" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1.2" opacity="0.9"/>
  <text x="256" y="182" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">1 &#8594; 1.4</text>
  <text x="256" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">true 1</text>
  <rect x="350" y="165" width="52" height="44" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.8"/>
  <text x="376" y="158" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">3 &#8594; 3.1</text>
  <text x="376" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">true 3</text>
  <rect x="470" y="66" width="52" height="143" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.8"/>
  <text x="496" y="59" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">10 &#8594; 10.0</text>
  <text x="496" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">true 10</text>
</svg>

## Compliance Notes

- **State that post-processing was applied and which steps**, since the published counts are not the mechanism's raw output and a reader reproducing the noise distribution will not match them.
- **Record epsilon per level** and confirm the total against the budget ledger described in the companion guide.
- **Never document a comparison against the true counts**, even internally in the release package, since that comparison is the access the guarantee forbids.
- **Publish the simulation-based accuracy summary** so consumers know the error scale without needing the truth.

## Related Topics

- [Differential Privacy for Spatial Aggregates](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/) — the parent guide, covering epsilon and the mechanism itself.
- [Allocating a Privacy Budget Across Nested Geographies](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/allocating-a-privacy-budget-across-nested-geographies/) — where the per-level epsilons this reconciliation weights by come from.
- [Small-Count Cell Suppression in Rate Maps](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/small-count-cell-suppression-in-rate-maps/) — the alternative control, and one that composes badly with this one.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Post-process differentially private counts for consistency",
  "description": "Reconcile noisy counts across a geographic hierarchy, clamp negatives, apply controlled rounding, and validate the pipeline on simulated data without ever consulting the true counts.",
  "step": [
    { "@type": "HowToStep", "name": "Reconcile the hierarchy first", "text": "Solve for counts closest to both the child and parent noisy measurements, weighting each by its epsilon, rather than overwriting the parent with the children's sum." },
    { "@type": "HowToStep", "name": "Clamp negatives after reconciliation", "text": "Truncate at zero once the parent measurement has already pulled implausible values upward, and record how much mass the clamping added." },
    { "@type": "HowToStep", "name": "Round with a largest-remainder rule", "text": "Preserve the total exactly rather than rounding independently, which breaks the published table's internal consistency." },
    { "@type": "HowToStep", "name": "Validate on simulated truth", "text": "Characterise accuracy and clamping bias by running the whole pipeline on synthetic populations with known counts, never on the real data." },
    { "@type": "HowToStep", "name": "Publish raw and processed together", "text": "Retain the already-private raw noisy values alongside the processed table so consumers can post-process differently, and state which steps were applied." }
  ]
}
</script>
