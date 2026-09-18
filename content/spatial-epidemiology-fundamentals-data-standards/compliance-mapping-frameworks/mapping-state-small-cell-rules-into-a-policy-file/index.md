---
title: "Mapping State Small-Cell Rules Into a Policy File"
description: "Disclosure rules written in a data-release policy document become code only through interpretation. Encoding thresholds, complementary-suppression triggers, geography floors and exemptions as a versioned, machine-readable policy that the pipeline enforces and the audit trail cites."
slug: "mapping-state-small-cell-rules-into-a-policy-file"
type: "howto"
breadcrumb: "Small-Cell Policy File"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Mapping State Small-Cell Rules Into a Policy File

This guide, part of [Compliance Mapping Frameworks for Spatial Epidemiology Pipelines](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/), turns the small-cell suppression rules in a state data-release policy into a machine-readable file that a surveillance pipeline enforces directly — so the rule applied is provably the rule approved.

## Problem Context & Constraints

Data-release policies are written in prose for people. A typical one says that counts from 1 to 10 shall not be released for geographies below county level, that rates shall not be published where the numerator is below 20, that complementary suppression shall be applied to prevent recovery, and that certain conditions are exempt or stricter. Every one of those sentences is an interpretation problem when it becomes code.

Does "1 to 10" include zero? Most policies treat zero as releasable, some do not. Does "below county level" include a city that is coterminous with a county? Is the rate threshold of 20 applied before or after suppression of the count? When two rules conflict — a count of 12 that passes the count rule in a tract with a population of 90 — which wins? Analysts answer these questions one at a time, in code, and different analysts answer them differently. The result is that two products from the same agency apply subtly different rules, and neither matches the policy exactly.

Three constraints shape the fix. **The policy must be data, not code** — a structured file the pipeline reads, so the rule is stated once and every product applies the same one. **Every ambiguity must be resolved explicitly in the file**, with the resolution approved by whoever owns the policy, rather than resolved implicitly by whoever writes the code. And **the file must be versioned and hashed**, so each release can cite the exact policy version it was produced under.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A prose policy interpreted separately in several code paths compared with one policy file read by all of them" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>One Policy File Instead of Many Interpretations</title>
  <desc>On the left, a prose data-release policy is interpreted separately by three analysts writing three products, each resolving the same ambiguities differently: whether zero is suppressed, whether a coterminous city counts as sub-county, whether the rate threshold applies before or after count suppression. The three products apply three slightly different rules. On the right, the ambiguities are resolved once in a versioned policy file approved by the policy owner, and all three products read that file, so they apply one rule and can each cite its version.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Resolve each ambiguity once, where the policy owner can approve it</text>
  <rect x="30" y="50" width="340" height="200" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="200" y="72" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Prose policy, three readers</text>
  <rect x="50" y="90" width="300" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="200" y="112" text-anchor="middle" font-size="9" fill="currentColor">weekly map: zero suppressed</text>
  <rect x="50" y="134" width="300" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="200" y="156" text-anchor="middle" font-size="9" fill="currentColor">annual report: zero released</text>
  <rect x="50" y="178" width="300" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
  <text x="200" y="200" text-anchor="middle" font-size="9" fill="currentColor">partner feed: rate rule applied first</text>
  <text x="200" y="236" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">three rules, none cited</text>
  <rect x="410" y="50" width="340" height="200" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="580" y="72" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Policy file, three products</text>
  <rect x="480" y="92" width="200" height="54" rx="7" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.5" opacity="0.8"/>
  <text x="580" y="116" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">policy v3, sha256 on file</text>
  <text x="580" y="134" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">every ambiguity resolved</text>
  <line x1="580" y1="146" x2="580" y2="176" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <rect x="440" y="176" width="280" height="40" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.65"/>
  <text x="580" y="200" text-anchor="middle" font-size="9" fill="currentColor">map, report and feed all read v3</text>
  <text x="580" y="236" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">one rule, cited by version</text>
</svg>

## Prerequisites

- `python` 3.11
- `pydantic` 2.7.4, `pyyaml` 6.0.1, `pandas` 2.2.2
- The prose policy document, and access to the person or body who owns its interpretation
- A list of every product the agency releases, with the geographies and measures each contains
- Version control for the policy file, separate from the pipeline code

## Step-by-Step Solution

Write the policy as a structured file with every ambiguity resolved, validate it against a schema, and give the pipeline a single function that applies it and returns the reason for each decision.

```yaml
# disclosure_policy.yaml — approved by the Data Release Committee, 2026-08-14
policy_id: state-dph-small-cell
version: 3
effective_from: 2026-09-01
count_rule:
  suppress_min: 1          # counts 1..10 suppressed
  suppress_max: 10
  zero_is_releasable: true # RESOLVED: zero is not a small cell (committee minute 14.3)
rate_rule:
  min_numerator: 20        # rates with fewer events are not published
  applies_after_count_rule: true   # RESOLVED: a suppressed count has no rate
geography:
  sub_county_levels: [tract, block_group, zcta]
  coterminous_city_is_county: true # RESOLVED: consolidated city-county treated as county
complementary:
  required_when_primary_in_row: true
  row_definitions: [geography_hierarchy, demographic_margin]
exemptions:
  - condition_group: vaccination_coverage
    count_rule: {suppress_min: 1, suppress_max: 4}   # stricter-than-default rules listed too
stricter:
  - condition_group: hiv
    count_rule: {suppress_min: 1, suppress_max: 19}
```

```python
# Load, validate and apply a machine-readable small-cell policy.
# Pinned: pydantic==2.7.4, pyyaml==6.0.1, pandas==2.2.2
import hashlib
import logging

import pandas as pd
import yaml
from pydantic import BaseModel, Field

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("policy")


class CountRule(BaseModel):
    suppress_min: int = Field(ge=0)
    suppress_max: int = Field(ge=0)
    zero_is_releasable: bool = True


class Policy(BaseModel):
    policy_id: str
    version: int
    effective_from: str
    count_rule: CountRule
    rate_rule: dict
    geography: dict
    complementary: dict
    exemptions: list = []
    stricter: list = []


def load_policy(path: str) -> tuple[Policy, str]:
    raw = open(path, "rb").read()
    digest = hashlib.sha256(raw).hexdigest()
    pol = Policy(**yaml.safe_load(raw))
    log.info("policy %s v%d loaded, effective %s, sha256=%s",
             pol.policy_id, pol.version, pol.effective_from, digest[:16])
    return pol, digest


def rule_for(pol: Policy, condition_group: str) -> CountRule:
    for entry in pol.stricter + pol.exemptions:
        if entry["condition_group"] == condition_group:
            return CountRule(**{**pol.count_rule.model_dump(), **entry["count_rule"]})
    return pol.count_rule


def apply_primary(cells: pd.DataFrame, pol: Policy) -> pd.DataFrame:
    """Primary suppression with a reason per cell. Complementary is a later step."""
    out = cells.copy()
    reasons = []
    for r in out.itertuples():
        cr = rule_for(pol, r.condition_group)
        sub_county = r.level in pol.geography["sub_county_levels"]
        if r.count == 0 and cr.zero_is_releasable:
            reasons.append("release:zero")
        elif sub_county and cr.suppress_min <= r.count <= cr.suppress_max:
            reasons.append(f"suppress:count {cr.suppress_min}-{cr.suppress_max}")
        elif r.count < pol.rate_rule["min_numerator"]:
            reasons.append("release_count_only:rate below numerator floor")
        else:
            reasons.append("release")
    out["decision"] = reasons
    out["suppressed"] = out["decision"].str.startswith("suppress")
    out["rate_publishable"] = out["decision"] == "release"
    log.info("primary suppression under v%d: %s", pol.version,
             out["decision"].str.split(":").str[0].value_counts().to_dict())
    return out
```

The comments marked `RESOLVED` are the point of the exercise. Each is an ambiguity in the prose policy that the policy owner decided, with a reference to where the decision was made. When an analyst later asks whether zero is suppressed, the answer is in the file with its provenance, rather than in someone's memory or in whichever product happened to be written first.

Returning a reason per cell, rather than a bare boolean, is what lets the audit trail explain each decision. A reviewer asking why a particular tract count was released can see that it was a zero under an explicit zero-is-releasable rule, which is a very different conversation from finding that the code simply did not suppress it.

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Decision order for a single cell under the policy file, from zero check through condition rule to rate rule" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>The Order in Which the Rules Are Applied</title>
  <desc>A decision sequence for one cell. First, a zero count is released if the policy treats zero as releasable. Second, the condition group's count rule is looked up, using a stricter or exempted rule where the policy lists one. Third, at sub-county geographies, counts inside the suppression range are suppressed. Fourth, counts that survive but fall below the rate numerator floor are released as counts without a rate. Otherwise the count and its rate are both released. Each outcome carries a reason string into the audit trail.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The order is part of the policy, so it is written down too</text>
  <rect x="24" y="56" width="130" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="89" y="82" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">1 · zero?</text>
  <text x="89" y="100" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">release if allowed</text>
  <rect x="170" y="56" width="130" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="235" y="82" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">2 · which rule</text>
  <text x="235" y="100" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">stricter or exempt?</text>
  <rect x="316" y="56" width="130" height="62" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="381" y="82" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">3 · count rule</text>
  <text x="381" y="100" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">sub-county range</text>
  <rect x="462" y="56" width="130" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="527" y="82" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">4 · rate floor</text>
  <text x="527" y="100" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">count only if low</text>
  <rect x="608" y="56" width="110" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="663" y="82" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">5 · release</text>
  <text x="663" y="100" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">count and rate</text>
  <line x1="154" y1="87" x2="170" y2="87" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="300" y1="87" x2="316" y2="87" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="446" y1="87" x2="462" y2="87" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="592" y1="87" x2="608" y2="87" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <rect x="120" y="160" width="500" height="54" rx="8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="370" y="182" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">every outcome carries a reason string into the audit trail</text>
  <text x="370" y="200" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">release:zero · suppress:count 1-10 · release_count_only · release</text>
  <text x="370" y="252" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">complementary suppression runs afterwards, on the primary result</text>
</svg>

## Validation & Edge Cases

**Ambiguities discovered after deployment.** New products expose new questions — does the rule apply to a count of zero cases among a denominator of zero? Add each resolution to the file as a new version with the approving reference, rather than handling it in the product that found it.

**Conflicting rules for one cell.** A cell may fall under both a stricter condition rule and a general exemption. The file must define precedence — stricter wins is the usual choice — and the loader should reject a file where precedence is undefined.

**Policy changes mid-series.** A version change on 1 September means weekly products before and after apply different thresholds, and a series spanning the change is inconsistent. Either reprocess the earlier weeks under the new version or mark the discontinuity in every product that crosses it.

**Test coverage of the policy itself.** Build a table of boundary cases — counts of 0, 1, 10, 11, 19, 20 at each geography level and condition group — with the expected decision for each, and assert the function reproduces them. That table doubles as the plain-language explanation of the policy for new staff.

**Rules that belong to complementary suppression.** Primary suppression cannot see what else is released. Keep the complementary rules in the same file but apply them in a separate step that considers the whole release, as in [Complementary Suppression to Defeat Back-Calculation](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/complementary-suppression-to-defeat-back-calculation/).

```text
INFO policy policy state-dph-small-cell v3 loaded, effective 2026-09-01, sha256=5e21c08a7fd4b913
INFO policy primary suppression under v3: {'release': 1427, 'suppress': 318, 'release_count_only': 97}
```

<svg viewBox="0 0 740 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A boundary-case test table covering counts at each threshold edge across geography levels" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Test the Policy at Its Edges</title>
  <desc>A grid of test cases with counts across the columns — zero, one, ten, eleven, nineteen and twenty — and geography levels down the rows — county and tract. Each cell shows the expected decision. At county level every non-zero count is released, with a rate from twenty. At tract level zero is released, one to ten are suppressed, eleven to nineteen are released as counts without a rate, and twenty is released with a rate. The table is both an automated test and the clearest explanation of the policy for new staff.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The edge cases are the policy, stated as a test</text>
  <text x="200" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">0</text>
  <text x="280" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">1</text>
  <text x="360" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">10</text>
  <text x="440" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">11</text>
  <text x="520" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">19</text>
  <text x="600" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">20</text>
  <text x="140" y="98" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">county</text>
  <text x="200" y="98" text-anchor="middle" font-size="8.5" fill="currentColor">release</text>
  <text x="280" y="98" text-anchor="middle" font-size="8.5" fill="currentColor">count</text>
  <text x="360" y="98" text-anchor="middle" font-size="8.5" fill="currentColor">count</text>
  <text x="440" y="98" text-anchor="middle" font-size="8.5" fill="currentColor">count</text>
  <text x="520" y="98" text-anchor="middle" font-size="8.5" fill="currentColor">count</text>
  <text x="600" y="98" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">+ rate</text>
  <text x="140" y="140" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">tract</text>
  <text x="200" y="140" text-anchor="middle" font-size="8.5" fill="currentColor">release</text>
  <rect x="244" y="124" width="152" height="24" rx="4" fill="currentColor" fill-opacity="0.2"/>
  <text x="320" y="140" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">suppress</text>
  <text x="440" y="140" text-anchor="middle" font-size="8.5" fill="currentColor">count</text>
  <text x="520" y="140" text-anchor="middle" font-size="8.5" fill="currentColor">count</text>
  <text x="600" y="140" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">+ rate</text>
  <line x1="160" y1="72" x2="640" y2="72" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <line x1="160" y1="114" x2="640" y2="114" stroke="currentColor" stroke-width="1" opacity="0.3"/>
  <text x="370" y="190" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">"count" means count released without a rate, because the numerator is below 20</text>
  <text x="370" y="226" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">assert every cell in CI; add a row for every condition group with its own rule</text>
</svg>

## Compliance Notes

Store the policy file in version control with its approval record: who approved each version, when, and the minute or decision reference for each resolved ambiguity. Record in every release's provenance the policy identifier, version and content hash, so any published cell can be traced to the exact rule that governed it.

The policy file is the interface between the people who own disclosure risk and the people who write code. Keeping it readable by the former — plain keys, comments explaining each resolution — is what allows the committee to review what the pipeline actually enforces, rather than trusting that the code matches a document they approved. That review should happen whenever the file changes, and the change log is its agenda.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Encode a Small-Cell Disclosure Policy as a Versioned Policy File",
  "description": "Resolve every ambiguity in a prose data-release policy with its owner, express the rules as a validated machine-readable file, and have the pipeline apply it with a reason recorded for each cell.",
  "step": [
    { "@type": "HowToStep", "name": "Collect the ambiguities", "text": "Read the prose policy against every released product and list each question it leaves open, such as zero handling, coterminous geographies and rule order." },
    { "@type": "HowToStep", "name": "Resolve them with the owner", "text": "Have the policy owner decide each ambiguity and record the decision reference beside the resolved value in the file." },
    { "@type": "HowToStep", "name": "Write the structured file", "text": "Express thresholds, geography levels, rule order, complementary triggers, stricter rules and exemptions as keys in a versioned file." },
    { "@type": "HowToStep", "name": "Validate and hash on load", "text": "Check the file against a schema, reject undefined precedence, and compute a content hash to cite in every release." },
    { "@type": "HowToStep", "name": "Apply with reasons", "text": "Run primary suppression through one function that returns a reason string per cell, leaving complementary suppression to a separate whole-release step." },
    { "@type": "HowToStep", "name": "Test the edges", "text": "Assert expected decisions for counts at each threshold boundary across geography levels and condition groups in continuous integration." }
  ]
}
</script>

## Related Topics

- [Compliance Mapping Frameworks for Spatial Epidemiology Pipelines](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) — the parent guide on turning regulations into pipeline controls.
- [Small-Count Cell Suppression in Rate Maps](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/small-count-cell-suppression-in-rate-maps/) — the suppression the policy file drives.
- [Producing an Audit Trail for a Spatial Data Release](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/producing-an-audit-trail-for-a-spatial-data-release/) — where the policy version and per-cell reasons end up.
