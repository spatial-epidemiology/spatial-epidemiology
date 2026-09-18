---
title: "Documenting Residual Disclosure Risk for a Release"
description: "No spatial release is risk-free, and the risk that remains after protection has to be stated, measured where possible and owned by someone. A residual risk statement template, the metrics that support it, and how to keep statements current as releases accumulate."
slug: "documenting-residual-disclosure-risk-for-a-release"
type: "howto"
breadcrumb: "Residual Risk Statements"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Documenting Residual Disclosure Risk for a Release

This guide, part of [Disclosure Review & Release Governance](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/), covers the record that turns an approval into an accountable decision: a statement of the disclosure risk that remains after all protections, with evidence and a named owner.

## Problem Context & Constraints

Suppression, geomasking, aggregation and noise reduce disclosure risk; none eliminates it. A tract-level rate table with cells below 11 suppressed can still be combined with local knowledge — a neighbour knows the family whose child was hospitalised — to learn something about an individual. A geomasked point file with spatial k-anonymity of 20 still places each case among 20 households. A differentially private count at epsilon 1 still leaks a bounded amount of information about each person.

When a release is approved, that remaining risk is accepted, whether or not anyone says so. The purpose of a residual risk statement is to make the acceptance explicit: what risk remains, how it was measured, why it is acceptable given the purpose, and who accepted it. Without it, an approval records only that a release happened, and when a question arises later — from a journalist, an auditor, a community — nobody can explain the reasoning.

Three constraints shape a good statement. **It must be specific to the release**: generic wording such as "risk is minimal" says nothing. **It must be supported by numbers where numbers exist**: minimum population per cell, spatial k-anonymity, privacy budget spent, differencing check results. And **it must be kept current**: a statement written for one release becomes wrong when later releases change what can be combined with it.

<svg viewBox="0 0 780 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Components of a residual risk statement" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>What a Residual Risk Statement Contains</title>
  <desc>Five components arranged left to right. Scenarios names who might attempt re-identification and with what knowledge. Metrics gives measured values such as minimum cell population, spatial k-anonymity and privacy budget. Combination states the differencing check result against the release register. Justification links the remaining risk to the release's public health purpose. Ownership names the person who accepted the risk and the date by which the statement must be reviewed.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Five parts, each specific to the release</text>
  <rect x="20" y="60" width="138" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="89" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Scenarios</text>
  <text x="89" y="114" text-anchor="middle" font-size="9" fill="currentColor">who could try</text>
  <text x="89" y="130" text-anchor="middle" font-size="9" fill="currentColor">with what</text>
  <text x="89" y="146" text-anchor="middle" font-size="9" fill="currentColor">knowledge</text>
  <rect x="172" y="60" width="138" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="241" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Metrics</text>
  <text x="241" y="114" text-anchor="middle" font-size="9" fill="currentColor">min cell population</text>
  <text x="241" y="130" text-anchor="middle" font-size="9" fill="currentColor">spatial k</text>
  <text x="241" y="146" text-anchor="middle" font-size="9" fill="currentColor">epsilon spent</text>
  <rect x="324" y="60" width="138" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="393" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Combination</text>
  <text x="393" y="114" text-anchor="middle" font-size="9" fill="currentColor">differencing result</text>
  <text x="393" y="130" text-anchor="middle" font-size="9" fill="currentColor">against register</text>
  <rect x="476" y="60" width="138" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="545" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Justification</text>
  <text x="545" y="114" text-anchor="middle" font-size="9" fill="currentColor">why this risk is</text>
  <text x="545" y="130" text-anchor="middle" font-size="9" fill="currentColor">worth the purpose</text>
  <rect x="628" y="60" width="138" height="150" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/>
  <text x="697" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Ownership</text>
  <text x="697" y="114" text-anchor="middle" font-size="9" fill="currentColor">named owner</text>
  <text x="697" y="130" text-anchor="middle" font-size="9" fill="currentColor">review-by date</text>
  <text x="390" y="252" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">"risk is minimal" is not a statement; numbers and scenarios are</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2, `numpy` 1.26.4, `pydantic` 2.7.1
- The released product and the pre-protection data it was derived from, inside the secure environment
- Population counts at the release geography and stratification
- Results of the differencing check, as in [Detecting Differencing Attacks Across Published Tables](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/detecting-differencing-attacks-across-published-tables/)
- For masked point data, spatial k-anonymity results from [Validating Geomasks With Spatial K-Anonymity](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/validating-geomasks-with-spatial-k-anonymity/)
- For differentially private products, the privacy budget ledger

## Step-by-Step Solution

Compute the metrics that apply to the product type, fill a structured statement with scenarios, metrics, combination results and justification, have the owner sign it, and register it with a review date.

```python
# Residual disclosure risk statement with computed metrics.
# Pinned: pandas==2.2.2, numpy==1.26.4, pydantic==2.7.1
import datetime as dt
import logging

import numpy as np
import pandas as pd
from pydantic import BaseModel, Field

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("residual_risk")


class Metrics(BaseModel):
    min_cell_population: float | None = None
    p05_cell_population: float | None = None
    share_cells_pop_under_500: float | None = None
    min_spatial_k: int | None = None
    median_spatial_k: float | None = None
    epsilon_spent: float | None = None
    epsilon_cumulative: float | None = None
    determined_small_atoms: int | None = None


class Statement(BaseModel):
    product_id: str
    scenarios: list[str] = Field(min_length=1)
    metrics: Metrics
    combination: str
    justification: str = Field(min_length=80)
    residual_summary: str = Field(min_length=40)
    owner: str
    accepted_on: dt.date
    review_by: dt.date


def table_metrics(released: pd.DataFrame, pop: pd.Series) -> Metrics:
    """released: one row per shown cell with geo_id and stratum; pop indexed alike."""
    shown = released[released["count"].notna()]
    p = pop.reindex(pd.MultiIndex.from_frame(shown[["geo_id", "stratum"]])).to_numpy(float)
    return Metrics(min_cell_population=float(np.nanmin(p)),
                   p05_cell_population=float(np.nanpercentile(p, 5)),
                   share_cells_pop_under_500=float(np.nanmean(p < 500)))


def point_metrics(k_values: np.ndarray) -> Metrics:
    return Metrics(min_spatial_k=int(k_values.min()), median_spatial_k=float(np.median(k_values)))


def dp_metrics(ledger: pd.DataFrame, product_id: str, population_id: str) -> Metrics:
    mine = ledger[ledger["product_id"] == product_id]["epsilon"].sum()
    total = ledger[ledger["population_id"] == population_id]["epsilon"].sum()
    return Metrics(epsilon_spent=float(mine), epsilon_cumulative=float(total))


def register_statement(st: Statement, register: list[dict]) -> None:
    if st.review_by <= st.accepted_on:
        raise ValueError("review_by must be after accepted_on")
    register.append(st.model_dump(mode="json"))
    log.info("statement %s owner=%s review_by=%s", st.product_id, st.owner, st.review_by)
```

Population metrics matter more than count metrics. A table that suppresses counts below 11 passes the rule whether the smallest shown cell covers 11 people or 11,000, but the risk differs enormously. Reporting the minimum and 5th-percentile population behind shown cells, and the share of cells covering fewer than 500 people, tells the owner how close the release comes to identifying individuals by local knowledge.

The cumulative epsilon for differentially private products is the figure that matters over time. A single release at epsilon 1 is modest; the twelfth monthly release against the same population brings cumulative privacy loss to a level the program may not have intended when it approved the first. The statement for a recurring product should therefore state the ceiling the program has agreed for that population, how much of it has been used, and at which release the ceiling will be reached if nothing changes.

<svg viewBox="0 0 740 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cumulative privacy loss rising across monthly releases towards an agreed ceiling" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Residual Risk Accumulates</title>
  <desc>A step chart of cumulative epsilon across twelve monthly releases against the same population, each spending epsilon of zero point five. The cumulative total rises steadily from zero point five to six. A horizontal line marks the program's agreed ceiling of five, which the total reaches at the tenth release and passes at the eleventh. The residual risk statement for the first release was accurate when written but understated the risk by the tenth, which is why statements carry review dates.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Each release is modest; the total is not</text>
  <line x1="80" y1="220" x2="680" y2="220" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="50" x2="80" y2="220" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M80,206 L130,206 L130,192 L180,192 L180,178 L230,178 L230,164 L280,164 L280,150 L330,150 L330,136 L380,136 L380,122 L430,122 L430,108 L480,108 L480,94 L530,94 L530,80 L580,80 L580,66 L630,66 L630,52 L680,52" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <line x1="80" y1="80" x2="680" y2="80" stroke="currentColor" stroke-width="1.2" stroke-dasharray="5 4" opacity="0.7"/>
  <text x="90" y="74" font-size="9.5" fill="currentColor">agreed ceiling ε = 5</text>
  <text x="555" y="112" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">reached at release 10</text>
  <text x="380" y="242" text-anchor="middle" font-size="9.5" fill="currentColor">monthly releases, ε = 0.5 each</text>
  <text x="380" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">statements carry review dates because the register keeps growing</text>
</svg>

## Validation & Edge Cases

**Scenarios without an adversary model.** A statement should name realistic attackers: a neighbour with local knowledge, a journalist with public records, an insurer with claims data, a researcher with a linked dataset. Each implies different risks. A table safe against a journalist may not be safe against a neighbour.

**Metrics that do not apply.** Not every metric fits every product. Leave inapplicable fields empty rather than filling them with values that look reassuring but mean nothing; an empty field is honest, a meaningless number is not.

**Justification that restates the approval.** "The release is necessary for public health" is not a justification. Say what decision or action the release supports, why coarser data would not serve, and what harm withholding it would cause.

**Owners who have left.** A statement owned by someone no longer with the program has no owner. When staff leave, transfer ownership of their open statements explicitly, and let the review date trigger re-evaluation by the new owner.

**Statements invalidated by later releases.** When a new release is registered, re-run the differencing check against every release whose statement is still open, and flag any whose combination result changes. That flag should prompt an early review.

**Risk that depends on the reader's location.** The same table carries different risk for different readers. For most of the state, a tract-level count of seven is anonymous; for residents of a small town where everyone knows who was sick, it is not. Scenarios should consider the reader closest to the data — a neighbour, a co-worker, a relative — because that is the reader most able to connect a released value to a person. Where the product covers small, close-knit communities, the statement should say so and explain what was done about it.

**Quantifying what cannot be measured.** Some risks resist metrics: the chance that a journalist links a masked case to a news report, or that an employer infers a diagnosis from sick leave. Do not invent a number. Describe the scenario, the protections that bear on it, and a qualitative judgement of likelihood and impact, so that the owner accepts an honestly described risk rather than a precise-looking figure.

**Public versions.** Some programs publish a short public disclosure note with each release. It should describe the protections and the general level of residual risk without revealing which areas are close to thresholds — the detailed metrics stay internal.

**Statements for withdrawn releases.** Withdrawing a release does not withdraw it from the world; copies persist in caches, downloads and archives. Keep the statement open and owned after withdrawal, note the withdrawal date and reason, and continue to include the release in differencing checks.

```text
INFO residual_risk statement od-tract-2025 owner=chief.epidemiologist review_by=2027-09-18
WARNING residual_risk open statement flu-zcta-monthly: combination result changed after release flu-district-q3
```

<svg viewBox="0 0 740 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Lifecycle of a residual risk statement from acceptance to review or early review" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>A Statement Stays Open Until Reviewed</title>
  <desc>A statement is accepted and registered with an owner and review date. It stays open while its release is available. Two events trigger review: reaching the review date, or a new release changing its combination result. Review either confirms the statement with a new review date, revises it with updated metrics, or leads to withdrawing or replacing the release.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Open until reviewed, not closed at release</text>
  <rect x="30" y="80" width="150" height="80" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="105" y="116" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Accepted</text>
  <text x="105" y="136" text-anchor="middle" font-size="9" fill="currentColor">owner + review date</text>
  <line x1="180" y1="120" x2="210" y2="120" stroke="currentColor" stroke-width="1.5"/>
  <rect x="210" y="80" width="150" height="80" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="285" y="116" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Open</text>
  <text x="285" y="136" text-anchor="middle" font-size="9" fill="currentColor">while release available</text>
  <line x1="360" y1="100" x2="400" y2="100" stroke="currentColor" stroke-width="1.5"/>
  <line x1="360" y1="140" x2="400" y2="140" stroke="currentColor" stroke-width="1.5"/>
  <rect x="400" y="50" width="150" height="60" rx="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
  <text x="475" y="84" text-anchor="middle" font-size="9.5" fill="currentColor">review date reached</text>
  <rect x="400" y="130" width="150" height="60" rx="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
  <text x="475" y="164" text-anchor="middle" font-size="9.5" fill="currentColor">combination changed</text>
  <line x1="550" y1="80" x2="580" y2="80" stroke="currentColor" stroke-width="1.5"/>
  <line x1="550" y1="160" x2="580" y2="160" stroke="currentColor" stroke-width="1.5"/>
  <rect x="580" y="50" width="140" height="140" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/>
  <text x="650" y="96" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Review</text>
  <text x="650" y="120" text-anchor="middle" font-size="9" fill="currentColor">confirm, revise,</text>
  <text x="650" y="136" text-anchor="middle" font-size="9" fill="currentColor">or withdraw</text>
  <text x="370" y="222" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">a new release can reopen an old statement</text>
</svg>

## Compliance Notes

Keep every statement, its supporting metrics, the owner's acceptance, and each review with its outcome in the release register. Statements are internal governance records; they may reference small populations and should be access-controlled accordingly.

Where law or policy requires a privacy impact assessment or a data protection impact assessment, the residual risk statement for each release is a natural attachment to it, and the assessment should reference the statements for the products it covers. Auditors will ask who accepted the risk and on what evidence; the statement answers both.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Document Residual Disclosure Risk for a Spatial Data Release",
  "description": "Compute disclosure metrics for the release type, write a structured residual risk statement with scenarios, combination results and justification, and register it with an owner and review date.",
  "step": [
    { "@type": "HowToStep", "name": "Name realistic scenarios", "text": "Describe who might attempt re-identification and what knowledge or data they could bring." },
    { "@type": "HowToStep", "name": "Compute applicable metrics", "text": "Report minimum and low-percentile cell populations, spatial k-anonymity, or privacy budget spent and cumulative, as the product type requires." },
    { "@type": "HowToStep", "name": "Record the combination result", "text": "State the differencing check result against the release register." },
    { "@type": "HowToStep", "name": "Justify and assign", "text": "Link the remaining risk to the release's purpose and have a named owner accept it with a review date." },
    { "@type": "HowToStep", "name": "Keep statements current", "text": "Re-run checks when new releases are registered and review statements when triggered or when the review date arrives." }
  ]
}
</script>

## Related Topics

- [Disclosure Review & Release Governance](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/) — the parent guide.
- [Running a Disclosure Review Board Checklist](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/running-a-disclosure-review-board-checklist/) — where statements are accepted.
- [Allocating a Privacy Budget Across Nested Geographies](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/allocating-a-privacy-budget-across-nested-geographies/) — tracking cumulative privacy loss.
