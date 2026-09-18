---
title: "Running a Disclosure Review Board Checklist"
description: "A disclosure review board works when every request arrives with the same evidence and leaves with the same kind of record. A request template, a reviewer checklist for spatial products, a decision record, and a small tool that keeps all three consistent."
slug: "running-a-disclosure-review-board-checklist"
type: "howto"
breadcrumb: "Review Board Checklist"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Running a Disclosure Review Board Checklist

This guide, part of [Disclosure Review & Release Governance](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/), sets out the working procedure for the board that reviews spatial data releases the automated checks cannot clear on their own.

## Problem Context & Constraints

A disclosure review board — sometimes a data release committee, sometimes two senior staff — exists to make judgement calls. Should a tract-level map of overdose deaths be published with suppression at 11 or at 20? Can a researcher receive geocoded birth records masked to 500 metres? Is a new dashboard's finest filter combination safe? These questions have no mechanical answer, and different reviewers, meeting on different days, will answer them differently unless the process gives them the same information and asks the same questions.

Boards fail in recognisable ways. **Incomplete requests**: the analyst submits a table with no information about what else has been published at that geography, and the board either approves blind or sends it back, costing weeks. **Inconsistent decisions**: similar requests get different answers because nobody remembered the precedent. **Lost reasoning**: the minutes say "approved", and a year later nobody knows what conditions applied or why. **Bottlenecks**: every release goes to the board, including routine ones that standing rules should have cleared.

A checklist fixes most of these. It does not replace judgement; it ensures judgement is exercised on the same evidence every time and recorded in the same shape.

<svg viewBox="0 0 780 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Board workflow from request template through checklist review to decision record" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Request, Review, Record</title>
  <desc>Three stages. The request template collects the product description, geography, measures, suppression or masking applied, automated check findings, related prior releases and intended audience. The reviewer checklist walks each board member through the same questions on identifiability, combination risk, audience and necessity. The decision record captures the outcome, conditions, residual risk statement and owner, and is written to the release register.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Same evidence in, same record out</text>
  <rect x="30" y="56" width="220" height="170" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="140" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Request template</text>
  <text x="140" y="110" text-anchor="middle" font-size="9.5" fill="currentColor">product and geography</text>
  <text x="140" y="128" text-anchor="middle" font-size="9.5" fill="currentColor">protections applied</text>
  <text x="140" y="146" text-anchor="middle" font-size="9.5" fill="currentColor">automated findings</text>
  <text x="140" y="164" text-anchor="middle" font-size="9.5" fill="currentColor">related prior releases</text>
  <text x="140" y="182" text-anchor="middle" font-size="9.5" fill="currentColor">audience and purpose</text>
  <line x1="250" y1="141" x2="280" y2="141" stroke="currentColor" stroke-width="1.5"/>
  <rect x="280" y="56" width="220" height="170" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="390" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Reviewer checklist</text>
  <text x="390" y="110" text-anchor="middle" font-size="9.5" fill="currentColor">identifiability</text>
  <text x="390" y="128" text-anchor="middle" font-size="9.5" fill="currentColor">combination risk</text>
  <text x="390" y="146" text-anchor="middle" font-size="9.5" fill="currentColor">audience and controls</text>
  <text x="390" y="164" text-anchor="middle" font-size="9.5" fill="currentColor">necessity and granularity</text>
  <line x1="500" y1="141" x2="530" y2="141" stroke="currentColor" stroke-width="1.5"/>
  <rect x="530" y="56" width="220" height="170" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/>
  <text x="640" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Decision record</text>
  <text x="640" y="110" text-anchor="middle" font-size="9.5" fill="currentColor">outcome and conditions</text>
  <text x="640" y="128" text-anchor="middle" font-size="9.5" fill="currentColor">residual risk statement</text>
  <text x="640" y="146" text-anchor="middle" font-size="9.5" fill="currentColor">owner and expiry</text>
  <text x="640" y="164" text-anchor="middle" font-size="9.5" fill="currentColor">precedent tags</text>
  <text x="390" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">incomplete requests are returned before the meeting, not discussed in it</text>
</svg>

## Prerequisites

- `python` 3.11
- `pydantic` 2.7.1, `pyyaml` 6.0.1
- A board charter naming members, quorum, meeting cadence and the emergency subgroup
- The program's policy file and release register, as described in the parent guide
- Automated check output for the product under review
- A shared location for decision records that outlives individual staff accounts

## Step-by-Step Solution

Define the request as a validated schema so incomplete requests are rejected automatically, give every reviewer the same checklist, and write the decision as a structured record linked to the release register.

```python
# Structured request, checklist and decision record for a disclosure review board.
# Pinned: pydantic==2.7.1, pyyaml==6.0.1
import datetime as dt
import logging
from enum import Enum

import yaml
from pydantic import BaseModel, Field, field_validator

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("drb")


class Audience(str, Enum):
    public = "public"
    partner_agency = "partner_agency"
    named_researcher = "named_researcher"


class Request(BaseModel):
    product_id: str
    description: str = Field(min_length=40)
    geography: str                       # e.g. "tract_2020"
    finest_stratification: list[str]     # e.g. ["age_5yr", "sex", "month"]
    measures: list[str]
    protections: list[str]               # e.g. ["suppress<11", "complementary"]
    automated_findings: list[str]
    related_releases: list[str]          # register ids at overlapping geography/time
    audience: Audience
    purpose: str = Field(min_length=40)
    requested_by: str

    @field_validator("related_releases")
    @classmethod
    def must_consider_prior(cls, v):
        if v == []:
            raise ValueError("list related releases, or ['none-found'] after a register search")
        return v


CHECKLIST = [
    ("identifiability", "Could any released cell, point or record identify a person to someone with local knowledge?"),
    ("small_populations", "Are there areas or strata with very small populations, even where counts pass the threshold?"),
    ("combination", "Can any protected value be recovered by combining this release with listed prior releases?"),
    ("external_data", "Could public data (news, obituaries, property records) be linked to released values?"),
    ("audience_controls", "For non-public audiences, is a signed agreement forbidding re-identification in place?"),
    ("necessity", "Is the requested granularity necessary for the stated purpose, or would coarser data serve?"),
    ("revision_risk", "Will later revisions of this product create differencing pairs?"),
]


class Decision(BaseModel):
    product_id: str
    outcome: str                          # approved | approved_with_conditions | declined | returned
    conditions: list[str] = []
    checklist_answers: dict[str, str]
    residual_risk: str
    risk_owner: str
    members_present: list[str]
    decided_on: dt.date
    review_by: dt.date | None = None
    precedent_tags: list[str] = []


def intake(path: str) -> Request | None:
    try:
        req = Request(**yaml.safe_load(open(path)))
    except Exception as e:
        log.warning("request %s returned to submitter: %s", path, e)
        return None
    log.info("request %s accepted for agenda", req.product_id)
    return req


def decide(req: Request, answers: dict[str, str], outcome: str, quorum: list[str],
           min_quorum: int, **kw) -> Decision:
    missing = [k for k, _ in CHECKLIST if k not in answers]
    if missing:
        raise ValueError(f"checklist incomplete: {missing}")
    if len(quorum) < min_quorum:
        raise ValueError(f"quorum not met: {len(quorum)} < {min_quorum}")
    d = Decision(product_id=req.product_id, outcome=outcome, checklist_answers=answers,
                 members_present=quorum, decided_on=dt.date.today(), **kw)
    log.info("decision %s: %s (%d conditions)", d.product_id, d.outcome, len(d.conditions))
    return d
```

The validator on `related_releases` enforces the single most important habit: the requester must have searched the register before submitting. An empty list is rejected; a list containing `none-found` is accepted, and records that the search was done.

Each checklist answer is free text, not a tick box. "No — all tracts exceed 1,200 residents in every age band" is useful to a future reviewer; "No" is not. The `precedent_tags` field lets later reviewers find earlier decisions on similar products — "tract-level mortality", "masked points for research" — so decisions stay consistent.

<svg viewBox="0 0 740 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Distribution of board outcomes with conditions commonly attached" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>What the Board Decides</title>
  <desc>Bars show a year of board outcomes. Twenty-two percent of requests were approved as submitted. Forty-six percent were approved with conditions, most commonly coarser geography, a higher suppression threshold, removal of one stratification, or a signed agreement. Twelve percent were declined. Twenty percent were returned before the meeting as incomplete, a share that fell over the year as the request template was adopted.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A year of board outcomes</text>
  <text x="200" y="68" text-anchor="end" font-size="10" fill="currentColor">approved as submitted</text>
  <rect x="210" y="54" width="99" height="22" fill="currentColor" fill-opacity="0.3"/>
  <text x="316" y="70" font-size="10" font-weight="700" fill="currentColor">22%</text>
  <text x="200" y="104" text-anchor="end" font-size="10" fill="currentColor">approved with conditions</text>
  <rect x="210" y="90" width="207" height="22" fill="currentColor" fill-opacity="0.42"/>
  <text x="424" y="106" font-size="10" font-weight="700" fill="currentColor">46%</text>
  <text x="200" y="140" text-anchor="end" font-size="10" fill="currentColor">declined</text>
  <rect x="210" y="126" width="54" height="22" fill="currentColor" fill-opacity="0.2"/>
  <text x="272" y="142" font-size="10" font-weight="700" fill="currentColor">12%</text>
  <text x="200" y="176" text-anchor="end" font-size="10" fill="currentColor">returned incomplete</text>
  <rect x="210" y="162" width="90" height="22" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 3"/>
  <text x="308" y="178" font-size="10" font-weight="700" fill="currentColor">20%</text>
  <text x="520" y="92" font-size="9.5" fill="currentColor">common conditions:</text>
  <text x="520" y="110" font-size="9.5" fill="currentColor">coarser geography</text>
  <text x="520" y="126" font-size="9.5" fill="currentColor">higher threshold</text>
  <text x="520" y="142" font-size="9.5" fill="currentColor">drop one stratum</text>
  <text x="520" y="158" font-size="9.5" fill="currentColor">signed agreement</text>
  <text x="370" y="230" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">conditions are the board's main tool; outright refusals should be rare</text>
</svg>

## Validation & Edge Cases

**Conflicts of interest.** The analyst who produced a product should not sit in judgement of it, and a board member whose program requested the release should declare that interest. Record declarations in the decision.

**Precedent drift.** Consistency requires looking back. Before deciding, search earlier decisions by precedent tag and note in the record whether this decision follows or departs from them, and why. A board that silently departs from precedent confuses everyone who submits requests.

**Conditional approvals nobody checks.** A condition such as "suppress at 20 rather than 11" is useless if nobody confirms it was applied. Require the requester to resubmit the final product for automated checks against the conditions, and record the confirmation before release.

**Time-limited approvals.** Approvals for recurring products should expire, typically after a year, so they are revisited as populations, geographies and other releases change. The `review_by` date drives that.

**Emergency decisions.** Decisions by the emergency subgroup use the same template and checklist, marked as emergency, and are reviewed by the full board at its next meeting. That review can confirm, add conditions for future releases, or withdraw the product.

**Declined requests that come back unchanged.** A requester who was declined may resubmit the same product with a different description. Link resubmissions to the earlier decision by product identifier and precedent tag, and require the new request to state what changed. A board that reviews the same product twice without knowing it risks approving on the second attempt what it rightly declined on the first.

**Split decisions.** When members disagree, record the dissent and its reasoning alongside the majority decision. Dissents are often where the next incident was foreseen, and they give the annual review of standing rules something concrete to examine.

**Research extracts.** For releases to named researchers, the board's checklist answers depend heavily on the data use agreement. Attach the agreement to the decision, confirm it forbids linkage and re-identification and requires destruction at the end of the project, and note the agreement's expiry.

**Board members new to spatial data.** Members from legal or program backgrounds may not see how geography interacts with small counts. A short briefing pack — two or three past cases showing differencing and local-knowledge disclosure — does more for decision quality than any amount of written policy, and should be part of onboarding for every new member.

```text
WARNING drb request req-2026-114.yaml returned to submitter: related_releases: list related releases, or ['none-found'] after a register search
INFO drb decision od-tract-2025: approved_with_conditions (2 conditions)
```

<svg viewBox="0 0 740 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Lifecycle of a conditional approval from decision to confirmation to expiry" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>A Conditional Approval's Lifecycle</title>
  <desc>Four stages in sequence. The board approves with conditions. The requester applies the conditions and resubmits the final product. Automated checks confirm the conditions are met, and the product is released and registered. At the review-by date, the approval expires and the recurring product returns to the board or to a standing rule.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Conditions are only real once confirmed</text>
  <rect x="24" y="60" width="160" height="110" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="104" y="92" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Approve with</text>
  <text x="104" y="110" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">conditions</text>
  <line x1="184" y1="115" x2="204" y2="115" stroke="currentColor" stroke-width="1.5"/>
  <rect x="204" y="60" width="160" height="110" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="284" y="92" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Apply and</text>
  <text x="284" y="110" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">resubmit</text>
  <line x1="364" y1="115" x2="384" y2="115" stroke="currentColor" stroke-width="1.5"/>
  <rect x="384" y="60" width="160" height="110" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="464" y="92" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Confirm, release,</text>
  <text x="464" y="110" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">register</text>
  <line x1="544" y1="115" x2="564" y2="115" stroke="currentColor" stroke-width="1.5"/>
  <rect x="564" y="60" width="152" height="110" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/>
  <text x="640" y="92" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Expire at</text>
  <text x="640" y="110" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">review date</text>
  <text x="370" y="210" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">recurring products return to the board or move to a standing rule</text>
</svg>

## Compliance Notes

Keep the charter, every request, every decision record with checklist answers, conflict declarations, condition confirmations and expiry reviews. Store them in a system with access controls and retention that outlast the board's current membership.

Decision records may themselves contain sensitive detail — descriptions of small populations or of why a release was risky. Restrict access to board members and designated staff, and publish only a summary of decisions, such as counts by outcome and the general conditions applied, if transparency reporting requires it.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Run a Disclosure Review Board Checklist for Spatial Data Releases",
  "description": "Use a validated request template, a common reviewer checklist and a structured decision record so board decisions on spatial releases are consistent and traceable.",
  "step": [
    { "@type": "HowToStep", "name": "Validate requests", "text": "Accept only requests that describe the product, geography, protections, automated findings, related prior releases, audience and purpose." },
    { "@type": "HowToStep", "name": "Apply the checklist", "text": "Have reviewers answer identifiability, combination, external data, audience, necessity and revision questions in free text." },
    { "@type": "HowToStep", "name": "Check precedent and conflicts", "text": "Search earlier decisions by tag and record conflicts of interest before deciding." },
    { "@type": "HowToStep", "name": "Record the decision", "text": "Write the outcome, conditions, residual risk, owner, quorum and review date to a structured record linked to the register." },
    { "@type": "HowToStep", "name": "Confirm conditions", "text": "Require resubmission of the final product and confirm conditions by automated check before release." }
  ]
}
</script>

## Related Topics

- [Disclosure Review & Release Governance](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/) — the parent guide.
- [Documenting Residual Disclosure Risk for a Release](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/documenting-residual-disclosure-risk-for-a-release/) — writing the residual risk statement the decision requires.
- [Validating Geomasks With Spatial K-Anonymity](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/validating-geomasks-with-spatial-k-anonymity/) — evidence the board needs for masked point releases.
