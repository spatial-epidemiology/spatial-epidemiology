---
title: "Reconciling Case Counts Across Geographic Levels"
description: "Counting the same cases two ways and requiring agreement catches failed joins, dropped records and boundary mismatches whatever their cause. A zero-tolerance reconciliation with an exclusions ledger that makes zero tolerance workable."
slug: "reconciling-case-counts-across-geographic-levels"
type: "howto"
breadcrumb: "Count Reconciliation"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Reconciling Case Counts Across Geographic Levels

This guide, part of [Spatial Data Quality Monitoring](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/spatial-data-quality-monitoring/), implements the single most effective quality gate in a spatial surveillance pipeline: the requirement that every way of counting the same cases gives the same answer.

## Problem Context & Constraints

A spatial pipeline counts cases several ways: raw records ingested, records successfully geocoded, cases assigned to tracts, cases assigned to counties, cases in the published state total. Each of those should be derivable from the one before by an explicit rule. When they disagree, something between them lost, duplicated or misassigned records — and in spatial work the something is almost always a join.

The join failures that reconciliation catches are exactly the ones nothing else does. A point-in-polygon join against a boundary layer with a sliver gap drops the cases that fall in the gap. A join against a boundary layer with an overlap assigns those cases to two areas. A tract identifier with a leading zero stripped by a spreadsheet no longer matches its county. A partition that failed to load is simply absent. None raise an error; all produce a total that is slightly wrong.

Two constraints make reconciliation work in practice. **Zero tolerance** — counts either reconcile or they do not, and a tolerance converts the strongest check into a weak one, because the errors it catches are frequently small. And **an exclusions ledger** — records are legitimately dropped at several stages (out-of-jurisdiction residents, duplicate reports, unassignable addresses), and unless every such drop is recorded with its reason, the counts never reconcile and the check gets disabled.

<svg viewBox="0 0 780 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A waterfall from records ingested to the published total with every deliberate exclusion accounted for" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Every Record Accounted For, From Ingestion to Publication</title>
  <desc>A waterfall chart beginning with records ingested. Successive bars subtract ledgered exclusions: duplicate reports, residents of other jurisdictions, and addresses that could not be assigned to any area. What remains must equal the sum of tract counts, which must equal the sum of county counts, which must equal the published state total. A final bar labelled unexplained difference must be zero, and when it is not, the chart marks the level at which the disagreement first appears, which names the join that failed.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The unexplained difference must be exactly zero</text>
  <line x1="40" y1="244" x2="740" y2="244" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <rect x="50" y="60" width="72" height="184" fill="currentColor" fill-opacity="0.3"/>
  <text x="86" y="262" text-anchor="middle" font-size="8.5" fill="currentColor">ingested</text>
  <text x="86" y="54" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">48 900</text>
  <rect x="136" y="60" width="72" height="14" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2" opacity="0.7"/>
  <text x="172" y="262" text-anchor="middle" font-size="8.5" fill="currentColor">duplicates</text>
  <text x="172" y="90" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">−612</text>
  <rect x="222" y="74" width="72" height="10" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2" opacity="0.7"/>
  <text x="258" y="262" text-anchor="middle" font-size="8.5" fill="currentColor">out of state</text>
  <text x="258" y="100" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">−418</text>
  <rect x="308" y="84" width="72" height="22" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2" opacity="0.7"/>
  <text x="344" y="262" text-anchor="middle" font-size="8.5" fill="currentColor">unassignable</text>
  <text x="344" y="122" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">−1 104</text>
  <rect x="394" y="106" width="72" height="138" fill="currentColor" fill-opacity="0.24"/>
  <text x="430" y="262" text-anchor="middle" font-size="8.5" fill="currentColor">tract sum</text>
  <rect x="480" y="106" width="72" height="138" fill="currentColor" fill-opacity="0.24"/>
  <text x="516" y="262" text-anchor="middle" font-size="8.5" fill="currentColor">county sum</text>
  <rect x="566" y="106" width="72" height="138" fill="currentColor" fill-opacity="0.24"/>
  <text x="602" y="262" text-anchor="middle" font-size="8.5" fill="currentColor">state total</text>
  <text x="516" y="98" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">46 766 at every level</text>
  <rect x="652" y="236" width="72" height="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="688" y="262" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">unexplained</text>
  <text x="688" y="228" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">0</text>
  <text x="390" y="296" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">When the last bar is not zero, the first level where totals disagree names the failed join</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2, `geopandas` 0.14.4
- A nesting relationship between geographic levels — every tract belongs to exactly one county in the vintage used
- An exclusions ledger written by every stage that drops records, with a reason code
- Stable record keys that survive every stage

## Step-by-Step Solution

Build the waterfall from the ledger, compute the count at every geographic level, check each level against the next and against the ledgered expectation, and locate the first disagreement.

```python
# Zero-tolerance count reconciliation with an exclusions ledger.
# Pinned: pandas==2.2.2, geopandas==0.14.4
import logging

import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("dq.reconcile")

REASONS = {"duplicate", "out_of_jurisdiction", "unassignable", "test_record",
           "withdrawn_by_reporter"}


class ExclusionLedger:
    """Every stage that drops a record must say so, with a declared reason."""

    def __init__(self):
        self.rows: list[dict] = []

    def exclude(self, record_keys, stage: str, reason: str) -> None:
        if reason not in REASONS:
            raise ValueError(f"undeclared exclusion reason: {reason!r}")
        keys = list(record_keys)
        self.rows.extend({"record_key": k, "stage": stage, "reason": reason} for k in keys)
        log.info("excluded %d records at stage=%s reason=%s", len(keys), stage, reason)

    def frame(self) -> pd.DataFrame:
        df = pd.DataFrame(self.rows, columns=["record_key", "stage", "reason"])
        dup = df["record_key"].duplicated(keep=False)
        if dup.any():
            # A record excluded twice would be subtracted twice.
            raise AssertionError(f"{int(dup.sum())} records excluded more than once")
        return df


def reconcile(n_ingested: int, ledger: ExclusionLedger,
              levels: dict[str, pd.DataFrame], nesting: dict[str, tuple[str, str]],
              value: str = "cases") -> dict:
    """Check every level against the ledgered expectation and against its parent.

    levels:  {"tract": df, "county": df, "state": df}, each with an id and value
    nesting: {"tract": ("county", "county_geoid"), "county": ("state", "state_fips")}
    """
    ex = ledger.frame()
    expected = n_ingested - len(ex)
    by_reason = ex["reason"].value_counts().to_dict()
    report = {"ingested": n_ingested, "excluded": len(ex), "by_reason": by_reason,
              "expected": expected, "levels": {}, "first_disagreement": None}

    for name, df in levels.items():
        total = int(df[value].sum())
        report["levels"][name] = total
        gap = total - expected
        if gap != 0 and report["first_disagreement"] is None:
            report["first_disagreement"] = {"level": name, "vs": "ledger", "gap": gap}
        log.info("level %-8s total=%d expected=%d gap=%+d", name, total, expected, gap)

    for child, (parent, parent_key) in nesting.items():
        rolled = levels[child].groupby(parent_key)[value].sum()
        pdf = levels[parent].set_index(parent_key)[value]
        diff = rolled.reindex(pdf.index.union(rolled.index)).fillna(0) - \
               pdf.reindex(pdf.index.union(rolled.index)).fillna(0)
        bad = diff[diff != 0]
        if len(bad):
            log.error("%s does not roll up to %s: %d %s units disagree (net %+d)",
                      child, parent, len(bad), parent, int(bad.sum()))
            if report["first_disagreement"] is None:
                report["first_disagreement"] = {"level": child, "vs": parent,
                                                "units": int(len(bad)),
                                                "net": int(bad.sum())}

    report["reconciled"] = report["first_disagreement"] is None
    (log.info if report["reconciled"] else log.error)(
        "reconciliation %s: %s", "PASSED" if report["reconciled"] else "FAILED",
        report["first_disagreement"])
    return report
```

The ledger's refusal of undeclared reasons and double exclusions is what keeps the arithmetic honest. An exclusion with a free-text reason becomes a place where records disappear without explanation; a record excluded at two stages is subtracted twice and makes the counts appear to reconcile when they do not.

Locating the first disagreement is what turns the check from an alarm into a diagnosis. A tract-to-county roll-up that fails in three counties with a net loss of 41 cases says, with high specificity, that 41 cases fell into tracts whose county identifier did not match — a stripped leading zero, a boundary vintage mismatch, or a tract that moved counties between vintages.

<svg viewBox="0 0 740 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Typical reconciliation failure signatures and the join problem each one points to" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Reading a Reconciliation Failure</title>
  <desc>Four failure signatures mapped to their usual causes. Tract sum below the ledgered expectation points to cases falling into a gap in the tract layer. Tract sum above expectation points to cases assigned to two overlapping tracts. Tract roll-up disagreeing with county totals in a handful of counties points to identifier formatting or a vintage mismatch in the nesting table. A whole county missing points to a partition that failed to load. The signature of the disagreement narrows the search before any record is inspected.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The shape of the disagreement names the join that failed</text>
  <line x1="330" y1="44" x2="330" y2="236" stroke="currentColor" stroke-width="1.1" opacity="0.3"/>
  <text x="180" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.75">signature</text>
  <text x="530" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.75">usual cause</text>
  <text x="34" y="94" font-size="10" fill="currentColor">tract sum below expected</text>
  <text x="344" y="94" font-size="10" font-weight="700" fill="currentColor">sliver gaps in the tract layer</text>
  <line x1="30" y1="106" x2="710" y2="106" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="34" y="136" font-size="10" fill="currentColor">tract sum above expected</text>
  <text x="344" y="136" font-size="10" font-weight="700" fill="currentColor">overlapping tracts, double assignment</text>
  <line x1="30" y1="148" x2="710" y2="148" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="34" y="178" font-size="10" fill="currentColor">roll-up fails in a few counties</text>
  <text x="344" y="178" font-size="10" font-weight="700" fill="currentColor">identifier formatting or vintage mismatch</text>
  <line x1="30" y1="190" x2="710" y2="190" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="34" y="220" font-size="10" fill="currentColor">one county entirely absent</text>
  <text x="344" y="220" font-size="10" font-weight="700" fill="currentColor">a partition that failed to load</text>
  <text x="370" y="266" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">Each is found in minutes from the report, rather than in days from the records</text>
</svg>

## Validation & Edge Cases

**Tracts that cross county lines.** In some vintages a small number of tracts genuinely straddle a county boundary, which breaks strict nesting. Use the published tract-to-county relationship for the vintage, not a spatial join, and treat any tract without a single parent as a declared exception.

**Weighted allocations.** Where cases are allocated to areas fractionally, as in areal interpolation, the fine-level sums are not integers and floating-point rounding produces tiny non-zero gaps. Reconcile the totals with a tolerance of a fraction of one case, and reconcile the integer record counts exactly.

**Suppressed publication levels.** A published table with small cells suppressed does not sum to the total by design. Reconcile before suppression, never after.

**Late-arriving records.** A record that arrived after the run started but before the level counts were computed appears in one level and not another. Snapshot the input at the start of the run and reconcile against the snapshot.

**A reconciliation that passes for the wrong reason.** Two errors of opposite sign — a gap dropping
forty cases and an overlap double-counting forty — cancel at the total and pass. The roll-up
comparison at each nesting level catches most of these because the errors rarely fall in the same
parent unit, but where it matters, reconcile record keys rather than counts: every surviving record
key must appear in exactly one area at each level, which no pair of offsetting errors can satisfy.

**Stage restarts that duplicate ledger rows.** A stage that failed halfway and restarted can write
its exclusions twice. The ledger's double-exclusion guard will stop the run, which is correct, but
the fix belongs in the stage: write the stage's ledger rows atomically with its output so a restart
replaces them rather than appending.

**Ledger written but not persisted.** An exclusion recorded in memory and lost when a stage restarts leaves a permanent unexplained gap. Persist the ledger with the stage output, atomically.

```text
INFO dq.reconcile level tract    total=46725 expected=46766 gap=-41
ERROR dq.reconcile tract does not roll up to county: 3 county units disagree (net -41)
ERROR dq.reconcile reconciliation FAILED: {'level': 'tract', 'vs': 'ledger', 'gap': -41}
```

The offsetting-errors case in that list is why record-level reconciliation exists alongside the count-level check:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A gap dropping cases and an overlap double-counting cases cancelling at the total, caught only by record-level reconciliation" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Two Errors That Cancel at the Total</title>
  <desc>Two join errors in the same run. A sliver gap drops forty cases in one county, and an overlap between two tracts assigns forty other cases twice in another county. At the state total the two cancel and the count reconciles exactly. The county roll-up exposes both because they fall in different counties. Record-level reconciliation, which requires every surviving record key to appear in exactly one area per level, exposes both regardless of where they fall.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A total that reconciles can still hide two opposite errors</text>
  <rect x="40" y="56" width="200" height="68" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="140" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">County A: sliver gap</text>
  <text x="140" y="104" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">−40 cases</text>
  <rect x="270" y="56" width="200" height="68" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="370" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">County B: overlap</text>
  <text x="370" y="104" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">+40 cases</text>
  <rect x="500" y="56" width="200" height="68" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="600" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">State total</text>
  <text x="600" y="104" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">reconciles: 0 gap</text>
  <rect x="40" y="160" width="310" height="68" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.65"/>
  <text x="195" y="186" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">County roll-up check</text>
  <text x="195" y="206" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">catches both, because they differ by county</text>
  <rect x="390" y="160" width="310" height="68" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="545" y="186" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Record-level check</text>
  <text x="545" y="206" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">catches both wherever they fall</text>
  <text x="370" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">every surviving record key must appear in exactly one area at each level</text>
</svg>

## Compliance Notes

Record the full waterfall for every run: ingested count, exclusions by stage and reason, expected total, the count at every level, every roll-up comparison, and the first disagreement where one exists. That record is the evidence that a published total accounts for every record the agency received, which is a question auditors and oversight bodies do ask.

The exclusions ledger lists individual record keys with reasons such as out-of-jurisdiction or withdrawn, which makes it a protected artifact in its own right. Keep it inside the protected environment under the case file's retention rules, and surface only its aggregate counts in the scorecard and provenance. The aggregate counts by reason are themselves informative — a sudden rise in out-of-jurisdiction exclusions often means a geocoding problem at a state border, not a change in who is reporting.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Reconcile Case Counts Across Geographic Levels With Zero Tolerance",
  "description": "Record every deliberate exclusion in a ledger, compute counts at each geographic level, require exact agreement with the ledgered expectation and between nested levels, and locate the first disagreement.",
  "step": [
    { "@type": "HowToStep", "name": "Keep an exclusions ledger", "text": "Have every stage that drops a record write it to a ledger with a declared reason, rejecting free-text reasons and double exclusions." },
    { "@type": "HowToStep", "name": "Snapshot the input", "text": "Freeze the ingested records at the start of the run so late arrivals cannot appear at one level and not another." },
    { "@type": "HowToStep", "name": "Compute the expected total", "text": "Subtract ledgered exclusions from the ingested count to obtain the total every geographic level must reach." },
    { "@type": "HowToStep", "name": "Check every level", "text": "Sum each geographic level and compare it with the expected total and with its parent level using the published nesting relationship." },
    { "@type": "HowToStep", "name": "Reconcile before suppression", "text": "Run the check on unsuppressed counts, since a suppressed table does not sum to its total by design." },
    { "@type": "HowToStep", "name": "Locate the first disagreement", "text": "Report the first level and parent where totals diverge, with the net gap and number of units affected, to name the failed join." }
  ]
}
</script>

## Related Topics

- [Spatial Data Quality Monitoring](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/spatial-data-quality-monitoring/) — the parent guide and why this is the strongest single gate.
- [Writing Geometry Validity Assertions for a Pipeline](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/spatial-data-quality-monitoring/writing-geometry-validity-assertions-for-a-pipeline/) — the tessellation check that prevents the gap and overlap failures above.
- [Allocating ZIP Code Case Counts to Census Tracts](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/allocating-zip-code-case-counts-to-census-tracts/) — the fractional allocation that needs a tolerance on totals.
