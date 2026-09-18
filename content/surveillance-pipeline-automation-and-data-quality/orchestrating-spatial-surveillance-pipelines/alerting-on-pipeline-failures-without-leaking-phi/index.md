---
title: "Alerting on Pipeline Failures Without Leaking Protected Data"
description: "A stack trace is a data export. Structuring exceptions, log records and alert payloads so an operator can act at 3 a.m. without any address, record identifier or small-cell count leaving the protected environment."
slug: "alerting-on-pipeline-failures-without-leaking-phi"
type: "howto"
breadcrumb: "Safe Alerting"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Alerting on Pipeline Failures Without Leaking Protected Data

This guide, part of [Orchestrating Spatial Surveillance Pipelines](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/orchestrating-spatial-surveillance-pipelines/), addresses a disclosure route that almost every automated surveillance system has and almost no threat model covers: the alerting channel.

## Problem Context & Constraints

An unhandled exception in a geocoding stage produces a traceback containing local variables, and those variables contain addresses. A validation error from a suppression stage prints the cell that failed, and that cell is a count of one. A monitoring system that ingests application logs then stores both outside the protected boundary, indexes them, and shows them to whoever can read the dashboard.

This is a disclosure incident with no attacker in it. It happens because the default behaviour of every logging and alerting stack is to be as informative as possible, and because the people configuring it are thinking about operability rather than confidentiality.

The constraint that resolves it is a strict separation between the *fact* of a failure and its *detail*. The fact — run identifier, stage, failure class, counts — is not protected and can travel anywhere an operator needs it. The detail — which record, which address, which cell — stays inside the protected environment and is retrieved by someone with access, using the run identifier as the key.

Two secondary constraints matter. The alert must still be actionable: "stage failed" with no class of failure sends the operator to the logs, which defeats the purpose. And the redaction must be structural rather than a filter, because a regular expression that strips things that look like addresses will miss some and will give false confidence about the rest.

<svg viewBox="0 0 780 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A failure splitting into a content-free alert that leaves the boundary and a detailed record that stays inside" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>The Fact Leaves, the Detail Stays</title>
  <desc>A pipeline failure inside the protected environment splits into two paths. The detail record, containing the offending values, the traceback and the record identifiers, is written to protected storage keyed by run identifier and never crosses the boundary. The alert payload, containing only the run identifier, the stage name, a failure class, counts and a link back into the protected system, crosses the boundary to reach the operator's phone and the monitoring dashboard. A dashed line marks the protected boundary, and a note states that anything crossing it has been published.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Anything that crosses the boundary has been published</text>
  <rect x="26" y="46" width="352" height="238" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.7" opacity="0.8"/>
  <text x="202" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Protected environment</text>
  <rect x="52" y="86" width="300" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.65"/>
  <text x="202" y="108" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Failure occurs in a stage</text>
  <text x="202" y="126" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">locals hold addresses and record keys</text>
  <line x1="202" y1="138" x2="202" y2="168" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="52" y="168" width="300" height="88" rx="7" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <text x="202" y="192" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Detail record, keyed by run id</text>
  <text x="202" y="212" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">traceback · offending values</text>
  <text x="202" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">record identifiers · failing cells</text>
  <text x="202" y="246" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">never leaves</text>
  <line x1="404" y1="40" x2="404" y2="292" stroke="currentColor" stroke-width="1.8" opacity="0.6" stroke-dasharray="7 5"/>
  <text x="404" y="304" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">protected boundary</text>
  <rect x="430" y="46" width="324" height="238" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="592" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Operator and dashboard</text>
  <rect x="456" y="96" width="272" height="112" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.65"/>
  <text x="592" y="120" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Alert payload</text>
  <text x="592" y="142" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">run id · stage · failure class</text>
  <text x="592" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">affected count · elapsed time</text>
  <text x="592" y="178" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">link into the protected system</text>
  <text x="592" y="198" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">enough to decide what to do</text>
  <path d="M290,212 L420,212 L420,152 L456,152" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="592" y="238" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">the operator opens the link and</text>
  <text x="592" y="254" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">authenticates to see the detail</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2
- A protected store for detail records, keyed by run identifier
- An alerting transport that accepts structured fields rather than a free-text body
- A defined failure taxonomy — the small set of classes an operator can act on
- Agreement on which counts are safe to transmit, from the disclosure policy

## Step-by-Step Solution

Raise structured exceptions that carry a class and a safe summary separately from their detail, write the detail inside the boundary, and emit only the safe summary.

```python
# Structured failure handling: safe summaries out, detail inside the boundary.
# Pinned: pandas==2.2.2
import json
import logging
import os
import traceback
from dataclasses import dataclass, field

import pandas as pd

log = logging.getLogger("pipeline.alert")

# The operator can act on exactly these. A class outside the taxonomy is itself
# a defect: it means a failure mode nobody has decided how to respond to.
FAILURE_CLASSES = {
    "upstream_missing", "upstream_implausible", "schema_mismatch",
    "geometry_invalid", "reconciliation_failed", "suppression_failed",
    "service_unavailable", "quota_exhausted", "timeout", "internal_error",
}
# Counts below this are not transmitted even as counts, per the disclosure policy.
MIN_SAFE_COUNT = 11


@dataclass
class StageFailure(Exception):
    """A failure that knows what is safe to say about itself."""
    failure_class: str
    stage: str
    affected: int = 0
    detail: dict = field(default_factory=dict)   # NEVER transmitted

    def __post_init__(self):
        if self.failure_class not in FAILURE_CLASSES:
            raise ValueError(f"undeclared failure class: {self.failure_class!r}")

    def safe_summary(self, run_id: str) -> dict:
        """The payload that may cross the boundary. Nothing else does."""
        return {
            "run_id": run_id,
            "stage": self.stage,
            "failure_class": self.failure_class,
            # Small counts are themselves disclosive; report a band instead.
            "affected": (int(self.affected) if self.affected >= MIN_SAFE_COUNT
                         else f"<{MIN_SAFE_COUNT}"),
            "detail_ref": f"run://{run_id}/failures/{self.stage}",
        }


def record_failure(exc: BaseException, run_id: str, stage: str,
                   protected_dir: str) -> dict:
    """Write full detail inside the boundary; return only the safe summary."""
    if isinstance(exc, StageFailure):
        failure, summary = exc, exc.safe_summary(run_id)
    else:
        # An unexpected exception is internal_error; its message may contain
        # anything, so it is never used in the summary.
        failure = StageFailure(failure_class="internal_error", stage=stage,
                               detail={"message": str(exc)})
        summary = failure.safe_summary(run_id)

    os.makedirs(protected_dir, exist_ok=True)
    path = os.path.join(protected_dir, f"{run_id}.{stage}.failure.json")
    with open(path, "w", encoding="utf-8") as fh:
        json.dump({"summary": summary,
                   "detail": failure.detail,
                   "traceback": traceback.format_exc()}, fh, default=str)
    log.error("stage=%s class=%s run=%s detail_written=%s",
              summary["stage"], summary["failure_class"], run_id, path)
    return summary


def emit_alert(summary: dict, send_fn) -> None:
    """Transmit the summary. The transport never sees anything else."""
    allowed = {"run_id", "stage", "failure_class", "affected", "detail_ref"}
    extra = set(summary) - allowed
    if extra:
        # Fail rather than transmit an unexpected field that somebody added.
        raise ValueError(f"alert payload contains undeclared fields: {sorted(extra)}")
    send_fn(summary)
    log.info("alert emitted run=%s stage=%s class=%s",
             summary["run_id"], summary["stage"], summary["failure_class"])
```

The whitelist in `emit_alert` is the structural control. Redaction by pattern matching fails eventually because somebody adds a helpful field; a whitelist fails safely, because the unexpected field raises rather than transmits. It is the difference between a policy that depends on everyone remembering and one that depends on the code.

Banding small counts matters more than it first appears. "Suppression failed for 3 cells" is a statement about three cells containing small numbers, and in a sparse disease that is close to a statement about three individuals. Reporting "fewer than 11" costs the operator nothing and removes the question entirely.

<svg viewBox="0 0 740 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A failure taxonomy mapping each class to the action an operator should take" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>A Failure Class Is a Decision, Not a Description</title>
  <desc>A table mapping failure classes to operator actions. Upstream missing means wait and retry later. Upstream implausible means contact the data provider and do not re-run. Schema mismatch means the pipeline needs a code change and must not be retried. Reconciliation failed means investigate before any publication. Suppression failed means nothing publishes and the disclosure officer is informed. Service unavailable and quota exhausted mean retry with backoff. Internal error means escalate to the developer on call. The point of the taxonomy is that every class has exactly one correct response.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">If a class does not imply an action, it is not a class</text>
  <line x1="300" y1="44" x2="300" y2="272" stroke="currentColor" stroke-width="1.1" opacity="0.3"/>
  <text x="150" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.75">failure class</text>
  <text x="520" y="62" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.75">what the operator does</text>
  <text x="30" y="92" font-size="10" fill="currentColor">upstream_missing</text>
  <text x="314" y="92" font-size="10" font-weight="700" fill="currentColor">wait, retry later, no escalation</text>
  <line x1="26" y1="102" x2="714" y2="102" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="30" y="124" font-size="10" fill="currentColor">upstream_implausible</text>
  <text x="314" y="124" font-size="10" font-weight="700" fill="currentColor">contact the provider, do not re-run</text>
  <line x1="26" y1="134" x2="714" y2="134" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="30" y="156" font-size="10" fill="currentColor">schema_mismatch</text>
  <text x="314" y="156" font-size="10" font-weight="700" fill="currentColor">code change needed, retry is futile</text>
  <line x1="26" y1="166" x2="714" y2="166" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="30" y="188" font-size="10" fill="currentColor">reconciliation_failed</text>
  <text x="314" y="188" font-size="10" font-weight="700" fill="currentColor">investigate before anything publishes</text>
  <line x1="26" y1="198" x2="714" y2="198" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="30" y="220" font-size="10" fill="currentColor">suppression_failed</text>
  <text x="314" y="220" font-size="10" font-weight="700" fill="currentColor">nothing publishes; inform disclosure officer</text>
  <line x1="26" y1="230" x2="714" y2="230" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <text x="30" y="252" font-size="10" fill="currentColor">quota_exhausted</text>
  <text x="314" y="252" font-size="10" font-weight="700" fill="currentColor">retry with backoff, review the budget</text>
  <text x="370" y="290" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">A class nobody has an action for becomes a class nobody responds to</text>
</svg>

## Validation & Edge Cases

**Third-party libraries logging at debug level.** A spatial or HTTP library configured verbosely will log request bodies containing addresses. Set third-party logger levels explicitly rather than inheriting the root level, and review what a debug-enabled run actually emits.

**Log aggregation configured after the fact.** An agent shipping application logs to an external platform exports everything the application ever logged. Decide what the application logs before deciding where the logs go, and confirm the destination is inside the compliance boundary.

**Exception messages constructed from data.** A validation library that raises "value 'JOHN SMITH, 14 ELM ST' failed pattern" has put the value in the message, and the message goes everywhere. Wrap such libraries so their exceptions are caught and re-raised as a declared class with the value in the detail field.

**Metrics that are themselves disclosive.** A monitoring dashboard that graphs cases per tract per
night is a live small-area count series outside the protected boundary. Operational metrics should be
pipeline metrics — rows processed, stage duration, match rate, gate outcomes — and not epidemiological
ones. Where a count must be graphed for operational reasons, aggregate it to a level where no cell
can be small, and review the dashboard against the same disclosure policy that governs a published
map.

**On-call handover without access.** A content-free alert is only workable if the person receiving it
can actually reach the detail. An operator rota that includes people without access to the protected
system will, predictably, lead to detail being copied out to them. Either grant the access or route
those classes to someone who has it, and record which classes each rota member can action.

**Alert transports with retention.** A paging service stores message history. Content that seemed transient is retained on a third-party system for years. Treat the alert payload as permanently published.

**Screenshots and pasted logs.** The most common leak is human: an operator pastes a traceback into a chat channel to ask for help. A content-free alert makes that harmless, which is another reason the redaction has to be at the source rather than at the transport.

```text
ERROR pipeline.alert stage=suppress class=suppression_failed run=20260918-4f2a1c8e detail_written=/protected/failures/20260918-4f2a1c8e.suppress.failure.json
INFO pipeline.alert alert emitted run=20260918-4f2a1c8e stage=suppress class=suppression_failed
```

The difference between the two payloads is easiest to judge side by side, reading each as if it had already been forwarded to someone outside the agency:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A default exception alert containing addresses beside a structured alert containing only safe fields" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Read Each Alert as if It Were Already Forwarded</title>
  <desc>Two alert payloads for the same failure. The default payload is a traceback whose local variables include a normalised address, a record key and a count of three in a suppressed cell, all of which leave the protected boundary with the alert. The structured payload contains only the run identifier, the stage name, the failure class, an affected count reported as fewer than eleven, and a link back into the protected system. Both let an operator decide what to do; only one is safe to receive on a phone.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Both are actionable; only one is safe outside the boundary</text>
  <rect x="30" y="50" width="330" height="180" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="195" y="72" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Default traceback</text>
  <text x="48" y="100" font-size="9" fill="currentColor">ValueError in geocode_batch</text>
  <text x="48" y="120" font-size="9" fill="currentColor">addr = 14 ELM ST APT 3</text>
  <text x="48" y="140" font-size="9" fill="currentColor">record_key = R-00418822</text>
  <text x="48" y="160" font-size="9" fill="currentColor">cell count = 3</text>
  <text x="195" y="206" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">three disclosures in one message</text>
  <rect x="380" y="50" width="330" height="180" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="545" y="72" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Structured payload</text>
  <text x="398" y="100" font-size="9" fill="currentColor">run_id: 20260918-4f2a</text>
  <text x="398" y="120" font-size="9" fill="currentColor">stage: geocode</text>
  <text x="398" y="140" font-size="9" fill="currentColor">class: upstream_implausible</text>
  <text x="398" y="160" font-size="9" fill="currentColor">affected: fewer than 11</text>
  <text x="398" y="180" font-size="9" fill="currentColor">detail: run://20260918-4f2a/…</text>
  <text x="545" y="206" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">nothing identifying leaves</text>
  <text x="370" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">the operator authenticates to the protected system to see the detail</text>
</svg>

## Compliance Notes

Record the failure taxonomy and the action associated with each class, the alert payload schema with its whitelist, the minimum safe count, the location and retention of detail records, the logger configuration for third-party libraries, and the destination and retention of the alerting transport.

Treat the alerting channel as an export route in the system's data flow documentation, because that is what it is. An agency that maps its disclosure paths through published products and access requests, and omits the monitoring stack, has an unmapped route that carries data every night. Reviewing a week of real alert payloads against the whitelist is a cheap and unusually effective audit — it finds both the helpful extra field somebody added and the library that is logging more than anyone intended.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Alert on Pipeline Failures Without Exporting Protected Data",
  "description": "Separate the fact of a failure from its detail, transmit only a whitelisted structured summary, and keep tracebacks and offending values inside the protected environment.",
  "step": [
    { "@type": "HowToStep", "name": "Define a failure taxonomy", "text": "Enumerate the small set of failure classes an operator can act on, with exactly one correct response for each, and reject any failure raised outside it." },
    { "@type": "HowToStep", "name": "Raise structured failures", "text": "Carry the failure class, stage and affected count separately from a detail field that is never transmitted." },
    { "@type": "HowToStep", "name": "Write detail inside the boundary", "text": "Store the traceback, offending values and record identifiers in protected storage keyed by run identifier, and reference them by link only." },
    { "@type": "HowToStep", "name": "Band small counts", "text": "Report counts below the disclosure threshold as a band rather than a number, since a count of three in a sparse disease is close to a statement about individuals." },
    { "@type": "HowToStep", "name": "Whitelist the alert payload", "text": "Validate the outgoing payload against an allowed field list and fail rather than transmit an unexpected field somebody added." },
    { "@type": "HowToStep", "name": "Control third-party logging", "text": "Set library logger levels explicitly, wrap validators that put values in exception messages, and confirm the log destination sits inside the compliance boundary." }
  ]
}
</script>

## Related Topics

- [Orchestrating Spatial Surveillance Pipelines](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/orchestrating-spatial-surveillance-pipelines/) — the run identity that makes a content-free alert actionable.
- [Building a HIPAA-Compliant Spatial Metadata Schema](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/building-a-hipaa-compliant-spatial-metadata-schema/) — the policy that sets the minimum safe count used above.
- [Building a Data Quality Scorecard for Surveillance Geography](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/spatial-data-quality-monitoring/building-a-data-quality-scorecard-for-surveillance-geography/) — the reporting surface for everything that did not warrant an alert.
