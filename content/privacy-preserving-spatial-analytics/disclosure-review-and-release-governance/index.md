---
title: "Disclosure Review & Release Governance"
description: "Suppression, masking and noise protect individual tables; disclosure review protects the program. Running a review before every spatial data release, checking combinations of tables for differencing risk, documenting residual risk and keeping a release register that survives staff turnover."
slug: "disclosure-review-and-release-governance"
type: "topic"
breadcrumb: "Disclosure Review & Governance"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Disclosure Review & Release Governance

This guide is part of the [Privacy-Preserving Spatial Analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/) section. It covers the process that sits around the technical protections in the rest of the section — the review, checks and records that decide whether a spatial data product can leave the building, and that let a program show afterwards why it decided as it did.

## Concept & Epidemiological Alignment

Every method elsewhere in this section protects a single product. Cell suppression protects one table; geomasking protects one point file; differential privacy protects one set of counts within a stated budget. Real disclosure risk rarely comes from a single product. It comes from combinations: a county table and a ZIP code table that together isolate a small area; this year's release and last year's that differ by one case; a dashboard filter that, set just so, shows a count the published table suppressed; a research extract joined with public data the analyst never considered.

**Disclosure review** is the practice of examining a release in the context of everything else that has been or will be released, before it goes out. It asks three questions. Does this product, on its own, meet the program's rules? Does it, combined with other releases, allow any protected value to be recovered? And is the residual risk — there is always some — documented and accepted by someone with the authority to accept it?

**Release governance** is the structure that makes review routine rather than heroic. It defines who reviews, what evidence they need, which releases can be approved by standing rules and which need a board, and where the record of each decision lives. Without it, disclosure control depends on the diligence of whichever analyst happens to produce a table, and on their memory of what was published before.

The epidemiological stakes run both ways. Too little review risks re-identifying patients, which harms them directly and damages the trust that surveillance depends on: people who fear disclosure avoid testing and treatment. Too much review delays data that communities, researchers and partner agencies need, and pushes them to less careful sources. A good governance process is fast for routine releases and careful for novel ones, and it gets that balance from standing rules for the routine and a documented review for everything else.

Spatial data raise the stakes because geography is a powerful quasi-identifier. A count of three cases in a rural census tract, a date of diagnosis and an age band may identify a person to their neighbours even though no table contains a name. Every spatial release is therefore a potential re-identification risk, and the review has to reason about what local knowledge a reader could bring.

## Method Choices

| Control | What it catches | Cost |
|---|---|---|
| Standing release rules | Routine tables meeting fixed thresholds | Low; automatic approval |
| Automated rule checks | Small cells, missing complementary suppression | Low; runs in the pipeline |
| Differencing checks across releases | Recoverable values from overlapping tables | Moderate; needs a release register |
| Disclosure review board | Novel products, research extracts, exceptions | High; meets on a schedule |
| Residual risk statement | Accepted risk recorded with an owner | Low; a template |

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tiered release governance: standing rules for routine releases, review for novel ones" style="width:100%;max-width:780px;display:block;margin:1.75rem auto">
  <title>Fast for the Routine, Careful for the Novel</title>
  <desc>A release request enters automated checks, which test small cells, complementary suppression and differencing against the release register. Routine releases that pass and match a standing rule are approved automatically and logged. Releases that are novel, fail a check or request an exception go to the disclosure review board, which approves, approves with changes or declines, and records a residual risk statement with an owner. Every outcome is written to the release register, which future checks read.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Two paths, one register</text>
  <rect x="30" y="100" width="150" height="80" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="105" y="136" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Release request</text>
  <text x="105" y="156" text-anchor="middle" font-size="9" fill="currentColor">product + context</text>
  <line x1="180" y1="140" x2="210" y2="140" stroke="currentColor" stroke-width="1.5"/>
  <rect x="210" y="100" width="160" height="80" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="290" y="130" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Automated checks</text>
  <text x="290" y="150" text-anchor="middle" font-size="9" fill="currentColor">cells, complements,</text>
  <text x="290" y="164" text-anchor="middle" font-size="9" fill="currentColor">differencing</text>
  <line x1="370" y1="120" x2="420" y2="120" stroke="currentColor" stroke-width="1.5"/>
  <line x1="370" y1="160" x2="420" y2="160" stroke="currentColor" stroke-width="1.5"/>
  <rect x="420" y="50" width="170" height="80" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/>
  <text x="505" y="80" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Standing rule</text>
  <text x="505" y="100" text-anchor="middle" font-size="9" fill="currentColor">routine, passes:</text>
  <text x="505" y="114" text-anchor="middle" font-size="9" fill="currentColor">auto-approve + log</text>
  <rect x="420" y="150" width="170" height="80" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="505" y="180" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Review board</text>
  <text x="505" y="200" text-anchor="middle" font-size="9" fill="currentColor">novel, failing or</text>
  <text x="505" y="214" text-anchor="middle" font-size="9" fill="currentColor">exception requested</text>
  <line x1="590" y1="90" x2="620" y2="90" stroke="currentColor" stroke-width="1.5"/>
  <line x1="590" y1="190" x2="620" y2="190" stroke="currentColor" stroke-width="1.5"/>
  <rect x="620" y="60" width="130" height="160" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="685" y="126" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Release</text>
  <text x="685" y="146" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">register</text>
  <text x="685" y="170" text-anchor="middle" font-size="9" fill="currentColor">read by future checks</text>
  <text x="390" y="272" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">the register is what makes differencing checks possible</text>
</svg>

## Spatial Data Prerequisites

Disclosure review needs a **release register**: a structured record of every product released, with its geography, time period, stratification, suppression and masking applied, and the actual released values or a pointer to them. Without it, differencing checks are impossible, because there is nothing to check a new table against. The register should hold enough to recompute any released cell, stored securely, since the pre-suppression values are protected.

It needs a **policy file** that encodes the program's rules — minimum cell sizes, which denominators trigger suppression, complementary suppression requirements, geographic minimums — in machine-readable form, as described in [Mapping State Small-Cell Rules Into a Policy File](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/mapping-state-small-cell-rules-into-a-policy-file/). Automated checks read the policy; the board interprets it where it is silent.

It needs **geographic hierarchy and crosswalk files** for every geography the program publishes: tracts, ZIP Code Tabulation Areas, counties, health districts, legislative districts. Differencing risk arises where geographies nest imperfectly, so the review has to know exactly how a tract splits across ZIP codes and districts.

And it needs **population counts at every geography**, because risk depends on the population behind a count, not only the count. Five cases in a tract of 8,000 is a different risk from five cases in a block group of 400.

## Production Implementation

The automated part of review runs as a pipeline step that takes the candidate product, the policy file and the release register, and returns a structured finding list. Findings either clear the release for a standing rule or route it to the board.

```python
# Automated pre-release disclosure checks against policy and release register.
# Pinned: pandas==2.2.2, numpy==1.26.4, pyyaml==6.0.1
import logging
from dataclasses import dataclass, field

import numpy as np
import pandas as pd
import yaml

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("disclosure_review")


@dataclass
class Finding:
    check: str
    severity: str          # "block" or "review"
    detail: str


@dataclass
class Review:
    product_id: str
    findings: list[Finding] = field(default_factory=list)

    @property
    def route(self) -> str:
        # Any finding sends the release to the board; "block" findings must be
        # fixed or granted an exception there, "review" findings need judgement.
        return "board" if self.findings else "standing_rule"


def check_small_cells(tbl: pd.DataFrame, policy: dict, r: Review) -> None:
    k = policy["min_cell"]
    shown = tbl["count"].notna()
    small = shown & (tbl["count"] > 0) & (tbl["count"] < k)
    if small.any():
        r.findings.append(Finding("small_cells", "block", f"{int(small.sum())} cells below {k}"))


def check_complements(tbl: pd.DataFrame, r: Review) -> None:
    """A suppressed cell must not be the only suppressed cell in its row or column group."""
    for key in ("row_group", "col_group"):
        per = tbl.groupby(key)["count"].apply(lambda s: int(s.isna().sum()))
        lone = per[per == 1]
        if len(lone):
            r.findings.append(Finding("complementary", "block",
                                      f"{len(lone)} {key}s with a single suppressed cell"))


def check_differencing(tbl: pd.DataFrame, register: pd.DataFrame, xwalk: pd.DataFrame,
                       policy: dict, r: Review) -> None:
    """Flag geographies where a new table and a registered one differ by a small remainder."""
    prior = register[(register["measure"] == tbl.attrs["measure"]) &
                     (register["period"] == tbl.attrs["period"])]
    if prior.empty:
        return
    new_on_common = tbl.merge(xwalk, on="geoid").groupby("common_id")["count"].sum(min_count=1)
    old_on_common = prior.merge(xwalk, on="geoid").groupby("common_id")["count"].sum(min_count=1)
    diff = (new_on_common - old_on_common).abs()
    risky = diff[(diff > 0) & (diff < policy["min_cell"])]
    if len(risky):
        r.findings.append(Finding("differencing", "review",
                                  f"{len(risky)} common areas recoverable as a small remainder"))


def review(tbl: pd.DataFrame, register, xwalk, policy_path: str) -> Review:
    policy = yaml.safe_load(open(policy_path))
    r = Review(product_id=tbl.attrs["product_id"])
    check_small_cells(tbl, policy, r)
    check_complements(tbl, r)
    check_differencing(tbl, register, xwalk, policy, r)
    log.info("product=%s findings=%d route=%s", r.product_id, len(r.findings), r.route)
    return r
```

The differencing check is necessarily approximate. It compares the new table with registered tables for the same measure and period on a common geography built from the crosswalk, and flags areas where the difference is a small positive number — the signature of a value recoverable by subtraction. It catches the common cases. The full method, including overlapping geographies and time periods, is in [Detecting Differencing Attacks Across Published Tables](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/detecting-differencing-attacks-across-published-tables/).

The board's part is procedural: a checklist, a quorum and a record, covered in [Running a Disclosure Review Board Checklist](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/running-a-disclosure-review-board-checklist/). What the board accepts it must document, and the form that documentation should take is in [Documenting Residual Disclosure Risk for a Release](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/documenting-residual-disclosure-risk-for-a-release/).

<svg viewBox="0 0 780 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two individually safe tables that together reveal a suppressed small count by subtraction" style="width:100%;max-width:780px;display:block;margin:1.75rem auto">
  <title>Two Safe Tables, One Disclosure</title>
  <desc>A county table shows forty-two cases in county A. A health district table, published separately, shows thirty-nine cases in a district that covers county A except for one small town. Each table passes the small-cell rule on its own. Subtracting the district from the county gives three cases in the small town, a value below the suppression threshold that neither table shows directly. The differencing check catches this by comparing both tables on a common geography.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Each table passes; together they fail</text>
  <rect x="50" y="56" width="200" height="110" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="150" y="84" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">County table</text>
  <text x="150" y="120" text-anchor="middle" font-size="11" fill="currentColor">County A: 42</text>
  <text x="150" y="146" text-anchor="middle" font-size="9" fill="currentColor">passes: 42 ≥ 11</text>
  <text x="290" y="118" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor">−</text>
  <rect x="330" y="56" width="200" height="110" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="430" y="84" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">District table</text>
  <text x="430" y="120" text-anchor="middle" font-size="11" fill="currentColor">District 4: 39</text>
  <text x="430" y="146" text-anchor="middle" font-size="9" fill="currentColor">passes: 39 ≥ 11</text>
  <text x="570" y="118" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor">=</text>
  <rect x="610" y="56" width="140" height="110" rx="8" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.6"/>
  <text x="680" y="84" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Small town</text>
  <text x="680" y="120" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">3</text>
  <text x="680" y="146" text-anchor="middle" font-size="9" fill="currentColor">recovered</text>
  <text x="390" y="206" text-anchor="middle" font-size="10" fill="currentColor">district 4 = county A minus one town, so the town's count is exposed</text>
  <text x="390" y="240" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">only a register of past releases and a crosswalk reveal this</text>
</svg>

## Parameter Selection & Tuning

**Which releases get standing rules.** Candidates are products released repeatedly in a fixed format: monthly county counts, annual tract rates, dashboard tiles at a fixed geography. Each standing rule names the product, geography, measures, thresholds and checks it must pass. Anything outside those parameters goes to review, however small the change.

**Differencing tolerance.** A difference below the minimum cell size flags a potential disclosure. Some programs also flag differences below twice the minimum, since a remainder of 12 in a population of 300 can still be sensitive. Tune by the population of the remainder area, not the count alone.

**Board cadence.** A board that meets monthly suits research extracts and novel products. An emergency response needs a faster path: a small standing subgroup with authority to approve time-critical releases, whose decisions the full board reviews afterwards.

**Register retention.** Differencing risk persists as long as prior releases are available, which on the internet is indefinitely. Keep the register for as long as any registered product is publicly available, and in practice for the life of the program.

**Look-back scope.** Checking a new release against every past release is expensive. Scope the look-back to releases that share a measure and overlap in time and geography; that covers almost all practical differencing risk and keeps the check fast enough to run in the pipeline.

## Edge Cases & Failure Modes

**Dashboards and interactive tools.** A dashboard is not one release but every combination of filters it allows. Review the dashboard's query space: the finest geography, the smallest strata, and whether a filter combination can produce a suppressed cell by subtraction from two others. Enforce suppression on the server, not in the browser, where a user can read the underlying data.

**Releases by other agencies.** A county health department may publish its own counts at a geography the state never used. Differencing against those is outside the state's register but not outside the risk. Where partners publish related data, share release schedules and geographies, and include their products in the register if possible.

**Corrections and revisions.** Revising a published table after late case reports creates a pair of tables that differ by the late cases — sometimes exactly one. Treat a revision as a new release subject to differencing against the version it replaces, and consider publishing revisions only at coarser geographies or after a fixed lag.

**Research extracts.** Extracts released under a data use agreement to a named researcher are protected by the agreement rather than by suppression. They still need review of what the researcher could combine them with, and the agreement must forbid linking and re-identification.

**Staff turnover.** The analyst who knew which tables were published last year leaves. The register, the policy file and the board's records are what survive. A governance process that lives in people's memories fails at exactly the moment new staff start producing releases.

**Pressure during emergencies.** During an outbreak, demand for fine-grained, fast data is intense and review can feel like an obstacle. Pre-approve emergency products — which geographies, which measures, which thresholds — before the emergency, so the fast path is already defined.

<svg viewBox="0 0 740 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Share of releases by route and median time to approval" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Most Releases Should Never Reach the Board</title>
  <desc>A horizontal bar divides a year's releases by route. About eighty-two percent passed automated checks under a standing rule and were approved the same day. About fourteen percent went to the review board, with a median of nine days to decision. About four percent used the emergency subgroup, with a median of one day. A healthy process keeps the board for the releases that need judgement.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A year of releases by route</text>
  <rect x="60" y="70" width="508" height="60" fill="currentColor" fill-opacity="0.34"/>
  <text x="314" y="98" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">82% standing rule</text>
  <text x="314" y="116" text-anchor="middle" font-size="9.5" fill="currentColor">same day</text>
  <rect x="568" y="70" width="87" height="60" fill="currentColor" fill-opacity="0.16"/>
  <text x="611" y="152" text-anchor="middle" font-size="9.5" fill="currentColor">14% board, 9 days</text>
  <rect x="655" y="70" width="25" height="60" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 3"/>
  <text x="667" y="176" text-anchor="middle" font-size="9.5" fill="currentColor">4% emergency, 1 day</text>
  <text x="370" y="220" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">standing rules keep the board's time for releases that need judgement</text>
</svg>

## Compliance & Audit Controls

For every release, the register records the product, geography, period, measures, the checks run and their findings, the route taken, the approver, any residual risk statement, and the release date and channel. For board decisions, it also records the members present, the evidence considered and the decision with its conditions.

The policy file is versioned, and each release records the policy version it was checked against, so a later change in rules does not cast doubt on releases made under earlier ones. Standing rules are reviewed at least annually, and whenever a disclosure incident or near miss occurs.

Disclosure incidents — a release later found to reveal a protected value — are recorded with their cause and the change made to prevent recurrence. The purpose is learning, not blame: most incidents trace to a gap in the register or a combination nobody anticipated, and each one improves the checks.

## Production Implementation Checklist

- [ ] Release register holds every product with geography, period, measures and protections
- [ ] Policy file encodes small-cell, complementary and geographic rules in machine-readable form
- [ ] Crosswalks exist between every pair of published geographies
- [ ] Automated checks run in the pipeline before any release
- [ ] Standing rules defined for recurring products, each with explicit parameters
- [ ] Differencing checks compare new products with registered releases on common geographies
- [ ] Review board has a charter, quorum, checklist and decision record
- [ ] Emergency approval path defined before it is needed
- [ ] Residual risk statements recorded with a named owner
- [ ] Dashboards reviewed for their full query space with server-side suppression
- [ ] Incidents and near misses logged with causes and fixes

## Frequently Asked Questions

**Is a disclosure review board necessary for a small program?**
A small program may not need a formal board, but it needs the same functions: someone other than the analyst reviews novel releases, the decision is recorded, and a register of releases exists. Two people and a shared spreadsheet can do this well.

**Can automated checks replace human review?**
For routine products under standing rules, yes. For novel products, exceptions and research extracts, automated checks provide evidence but cannot judge context — what local knowledge a reader might have, or what another agency has published.

**How far back should differencing checks look?**
As far as any overlapping product is still publicly available. In practice, scope the check to releases sharing a measure and overlapping in time and geography.

**What if a past release is found to be disclosive?**
Withdraw or replace it where possible, record the incident with its cause, assess whether affected individuals must be notified under applicable law, and update the checks so the same combination is caught next time.

**Does differential privacy remove the need for review?**
It removes the need for differencing checks among products released under a shared, tracked privacy budget. Products released outside that budget — suppressed tables, research extracts — still need review against the DP releases and each other.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Set Up Disclosure Review and Release Governance for Spatial Health Data",
  "description": "Maintain a release register and policy file, run automated disclosure checks in the pipeline, route novel releases to a review board, and document residual risk.",
  "step": [
    { "@type": "HowToStep", "name": "Build a release register", "text": "Record every released product with its geography, period, measures, protections and values or pointers to them." },
    { "@type": "HowToStep", "name": "Encode the policy", "text": "Write small-cell, complementary suppression and geographic rules into a versioned machine-readable policy file." },
    { "@type": "HowToStep", "name": "Automate checks", "text": "Run small-cell, complementary and differencing checks in the pipeline before any release." },
    { "@type": "HowToStep", "name": "Define routes", "text": "Approve recurring products that pass under standing rules and route novel, failing or exceptional releases to the review board." },
    { "@type": "HowToStep", "name": "Record decisions", "text": "Log every outcome, approver and residual risk statement in the register, and review standing rules annually." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Is a disclosure review board necessary for a small program?", "acceptedAnswer": { "@type": "Answer", "text": "A formal board may not be needed, but the functions are: independent review of novel releases, a recorded decision and a register of releases." } },
    { "@type": "Question", "name": "Can automated checks replace human review?", "acceptedAnswer": { "@type": "Answer", "text": "For routine products under standing rules, yes. Novel products, exceptions and research extracts need human judgement about context." } },
    { "@type": "Question", "name": "How far back should differencing checks look?", "acceptedAnswer": { "@type": "Answer", "text": "As far as any overlapping product remains publicly available, scoped to releases sharing a measure and overlapping in time and geography." } },
    { "@type": "Question", "name": "What if a past release is found to be disclosive?", "acceptedAnswer": { "@type": "Answer", "text": "Withdraw or replace it where possible, record the incident and cause, assess notification duties, and update checks to catch the combination." } },
    { "@type": "Question", "name": "Does differential privacy remove the need for review?", "acceptedAnswer": { "@type": "Answer", "text": "It removes differencing checks among products under a shared tracked budget, but products released outside that budget still need review." } }
  ]
}
</script>

## Related Topics

- [Running a Disclosure Review Board Checklist](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/running-a-disclosure-review-board-checklist/) — the board's procedure step by step.
- [Detecting Differencing Attacks Across Published Tables](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/detecting-differencing-attacks-across-published-tables/) — the check that needs a release register.
- [Documenting Residual Disclosure Risk for a Release](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/documenting-residual-disclosure-risk-for-a-release/) — recording what was accepted and by whom.
- [Dasymetric Suppression and Small-Count Disclosure Control](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/) — the table-level protections the review checks.
- [Producing an Audit Trail for a Spatial Data Release](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/producing-an-audit-trail-for-a-spatial-data-release/) — the provenance record each release carries.
