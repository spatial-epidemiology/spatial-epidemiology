---
title: "Scheduling a Nightly Geocode and Cluster Run"
description: "The concrete nightly job: when to trigger relative to upstream arrival, how to size the geocoding batch, where the prospective scan fits, and the gates that decide whether an alert is worth waking someone for."
slug: "scheduling-a-nightly-geocode-and-cluster-run"
type: "howto"
breadcrumb: "Nightly Run"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Scheduling a Nightly Geocode and Cluster Run

This guide, part of [Orchestrating Spatial Surveillance Pipelines](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/orchestrating-spatial-surveillance-pipelines/), builds the specific job most health departments want first: geocode yesterday's new case reports overnight, run a prospective space-time scan, and have any signal on a desk by the morning meeting.

## Problem Context & Constraints

The naive schedule runs at midnight and fails most nights. Case reports arrive from laboratories and providers on their own timetable, which for many feeds means a batch that lands somewhere between 2 a.m. and 5 a.m., with stragglers the following day. A job triggered by the clock rather than by data arrival processes an incomplete day and reports an artificially low count — which a prospective scan interprets as a decline.

Three constraints shape a working schedule.

**Completeness versus latency.** Waiting for every record maximises completeness and delays the signal past the point of usefulness. The resolution is not to pick one but to make the reporting delay explicit: run at a fixed offset, treat the most recent days as provisional, and let the scan model the reporting delay rather than pretending it does not exist.

**Geocoding is the slow stage and the rate-limited one.** A backlog of several thousand addresses against a rate-limited service can take longer than the window between data arrival and the morning meeting. Caching by normalised address, and geocoding only new addresses, turns most nights into a few hundred calls.

**Alert fatigue is the real failure mode.** A prospective scan run nightly across several disease groups will produce signals. If every one of them pages an epidemiologist, the system is muted within a month. The threshold and the routing matter as much as the statistic.

<svg viewBox="0 0 780 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Case report arrival spread across the night with the pipeline trigger placed after the bulk has landed" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Where to Put the Trigger</title>
  <desc>A timeline across one night showing the cumulative arrival of case reports. Very few have arrived by midnight, the bulk lands between two and five in the morning, and a small tail continues through the following day. A trigger at midnight would process a fraction of the day. A trigger at five thirty captures the great majority while leaving time before the morning meeting. The remaining tail is handled by treating the most recent days as provisional rather than by waiting for it.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Trigger on arrival, not on the clock alone</text>
  <line x1="80" y1="232" x2="80" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="232" x2="720" y2="232" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M80,228 L160,222 L240,196 L330,120 L420,82 L520,70 L620,64 L715,60" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <line x1="160" y1="232" x2="160" y2="80" stroke="currentColor" stroke-width="1.4" opacity="0.5" stroke-dasharray="5 3"/>
  <text x="168" y="76" font-size="9.5" font-weight="700" fill="currentColor">midnight trigger: 8% of the day</text>
  <line x1="440" y1="232" x2="440" y2="56" stroke="currentColor" stroke-width="1.8" opacity="0.8" stroke-dasharray="5 3"/>
  <text x="448" y="52" font-size="9.5" font-weight="700" fill="currentColor">05:30 trigger: 92%</text>
  <text x="160" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">00:00</text>
  <text x="330" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">03:00</text>
  <text x="520" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">08:00</text>
  <text x="700" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">next day</text>
  <text x="400" y="274" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">cumulative share of one day's case reports received</text>
  <text x="400" y="292" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">The remaining tail is modelled as reporting delay, not waited for</text>
</svg>

## Prerequisites

- `python` 3.11
- `pandas` 2.2.2, `geopandas` 0.14.4, `numpy` 1.26.4
- The orchestration primitives from the parent guide
- A geocoder with a result cache keyed by normalised address and geocoder vintage
- A prospective scan implementation, as in [Running a Prospective Space-Time Scan for Early Warning](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/running-a-prospective-space-time-scan-for-early-warning/)
- Historical arrival timestamps, to derive the trigger offset empirically

## Step-by-Step Solution

Derive the trigger offset from arrival history, geocode only uncached addresses, run the scan on a window that respects reporting delay, and route signals by severity.

```python
# Nightly geocode-and-scan job with an arrival-derived trigger and cached geocoding.
# Pinned: pandas==2.2.2, geopandas==0.14.4, numpy==1.26.4
import logging

import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("pipeline.nightly")

TARGET_COMPLETENESS = 0.90
PROVISIONAL_DAYS = 3


def derive_trigger_offset(arrivals: pd.DataFrame, target=TARGET_COMPLETENESS) -> float:
    """Hours after midnight at which the target share of a day has historically landed.

    arrivals: event_date, received_utc  (one row per case report, many days)
    """
    a = arrivals.copy()
    a["received_utc"] = pd.to_datetime(a["received_utc"])
    a["event_date"] = pd.to_datetime(a["event_date"])
    a["lag_h"] = (a["received_utc"] - (a["event_date"] + pd.Timedelta(days=1))
                  ).dt.total_seconds() / 3600.0
    by_day = a.groupby("event_date")["lag_h"].quantile(target)
    offset = float(np.nanmedian(by_day))
    log.info("trigger offset for %.0f%% completeness: %.1f h after the event day ends "
             "(derived from %d days)", 100 * target, offset, by_day.notna().sum())
    return offset


def addresses_needing_geocode(cases: pd.DataFrame, cache: pd.DataFrame,
                              geocoder_vintage: str) -> pd.DataFrame:
    """Only addresses absent from the cache for THIS geocoder vintage are sent out."""
    c = cases.copy()
    c["addr_key"] = c["address_normalised"].str.upper().str.strip()
    have = set(cache.loc[cache["geocoder_vintage"] == geocoder_vintage, "addr_key"])
    todo = c[~c["addr_key"].isin(have)].drop_duplicates("addr_key")
    log.info("geocode batch: %d case rows, %d distinct addresses, %d need the service "
             "(%.1f%% cache hit)", len(c), c["addr_key"].nunique(), len(todo),
             100.0 * (1 - len(todo) / max(c["addr_key"].nunique(), 1)))
    return todo


def scan_window(as_of: pd.Timestamp, baseline_days: int = 365,
                provisional_days: int = PROVISIONAL_DAYS) -> dict:
    """Study window ending before the provisional tail, with its baseline."""
    end = as_of - pd.Timedelta(days=provisional_days)
    return {"baseline_start": end - pd.Timedelta(days=baseline_days),
            "study_end": end,
            "provisional_from": end + pd.Timedelta(days=1),
            "provisional_days": provisional_days}


def route_signals(signals: pd.DataFrame, page_threshold: float = 0.001,
                  review_threshold: float = 0.01) -> pd.DataFrame:
    """Severity routing. Only the strongest signals interrupt a person."""
    s = signals.copy()
    s["routing"] = np.select(
        [s["p_value"] <= page_threshold, s["p_value"] <= review_threshold],
        ["page", "review_queue"], default="log_only")
    counts = s["routing"].value_counts().to_dict()
    log.info("signals routed: %s (page<=%.4f review<=%.3f)",
             counts, page_threshold, review_threshold)
    if counts.get("page", 0) > 3:
        log.warning("%d paging signals in one night — check for a data artefact "
                    "before escalating", counts["page"])
    return s
```

Deriving the trigger from arrival history rather than choosing a time is what makes the schedule survive a change in an upstream reporting system. When a laboratory switches to an earlier batch, the empirical offset moves and the job can move with it; a hard-coded 5:30 silently starts running an hour later than it needs to, or worse, an hour too early.

The provisional tail is the honest treatment of reporting delay. The scan's study window ends three days before the run date, so the most recent days — which are known to be incomplete — do not enter the statistic and produce a spurious decline. Those days are still reported, clearly labelled provisional, because an epidemiologist wants to see them even knowing they will rise.

<svg viewBox="0 0 740 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Signal routing into paging, a review queue and a log, with the share of nights reaching each level" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Three Routes, Only One of Which Wakes Anyone</title>
  <desc>Signals from the nightly scan are routed by strength into three destinations. A small number of very strong signals page an on-call epidemiologist and should occur only a few times a year. A larger number enter a review queue looked at during working hours. The remainder are logged for trend review and never notify anyone. Beneath each route is the approximate frequency that keeps the system credible, and a warning that several paging signals on one night usually indicates a data artefact rather than several outbreaks.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">The routing threshold is an operational decision, not a statistical one</text>
  <rect x="26" y="48" width="220" height="130" rx="8" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="136" y="74" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Page</text>
  <text x="136" y="100" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">strongest signals only</text>
  <text x="136" y="124" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">a few times a year</text>
  <text x="136" y="150" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">more than three in one night</text>
  <text x="136" y="166" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">means check the data first</text>
  <rect x="260" y="48" width="220" height="130" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="370" y="74" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Review queue</text>
  <text x="370" y="100" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">seen in working hours</text>
  <text x="370" y="124" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">a handful a month</text>
  <text x="370" y="150" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">where most genuine early</text>
  <text x="370" y="166" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">signals are actually caught</text>
  <rect x="494" y="48" width="220" height="130" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="604" y="74" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Log only</text>
  <text x="604" y="100" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">retained for trend review</text>
  <text x="604" y="124" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">most nights</text>
  <text x="604" y="150" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">notifies nobody, and that</text>
  <text x="604" y="166" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">is what protects the top route</text>
  <text x="370" y="220" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">A system that pages every night is a system nobody reads by the second month</text>
  <text x="370" y="248" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">Set the paging threshold from how often you can afford to be interrupted,</text>
  <text x="370" y="266" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">then check what it would have caught historically before adopting it</text>
</svg>

## Validation & Edge Cases

**A feed that arrives empty.** An upstream system that returns a zero-row file on failure produces a day with no cases, which the scan reads as a dramatic decline. Assert the row count against the recent distribution and halt rather than analysing it.

**Duplicate reports across nights.** Laboratories resubmit. Deduplicate on a stable record key before counting, and log how many duplicates were removed; a sudden change in that number is itself a signal about the feed.

**A run that overruns into the working day.** The geocoding backlog after a holiday weekend can be
several times a normal night, and a scan over an enlarged window costs more too. Measure the wall
clock of every stage and alert when the total approaches the time available before the morning
meeting, because a run that is still executing when people need its output has failed operationally
even though every stage will eventually succeed.

**Retrospective corrections arriving as new records.** Some feeds resubmit a corrected record with a
new identifier rather than updating the original, so a correction appears as an additional case.
Deduplicating on the record key alone will not catch it. Where the feed provides a supersedes
reference, honour it; where it does not, reconcile the daily count against the source system's own
total and investigate any night where the two diverge.

**Weekend and holiday patterns.** Reporting drops at weekends and collapses around holidays, and a scan that does not model day of week will signal every Tuesday. Either include a day-of-week term or run on a weekly grain.

**Geocoder vintage change.** A reference data update changes coordinates for previously matched addresses. The cache key includes the vintage, so the change is visible as a mass of cache misses rather than as silently shifted points — but that means a vintage upgrade is an expensive night, and it should be scheduled deliberately.

**A scan that signals on the provisional tail.** If the study window accidentally includes provisional days, the scan sees a decline and may signal on an adjacent area by contrast. Assert that the study window ends before the provisional boundary.

```text
INFO pipeline.nightly trigger offset for 90% completeness: 5.4 h after the event day ends (derived from 412 days)
INFO pipeline.nightly geocode batch: 1184 case rows, 1102 distinct addresses, 96 need the service (91.3% cache hit)
INFO pipeline.nightly signals routed: {'log_only': 217, 'review_queue': 6, 'page': 1} (page<=0.0010 review<=0.010)
```

The provisional tail is easier to reason about when drawn against the scan's study window and baseline:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Scan baseline, study window and provisional tail on a timeline ending at the run date" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>The Scan Stops Before the Provisional Days</title>
  <desc>A timeline ending at the run date. The long baseline period on the left provides expected counts. The study window follows and is where the prospective scan searches for an excess. The last three days before the run date form the provisional tail, known to be incomplete because of reporting delay, and they are excluded from the study window so that their artificially low counts cannot register as a decline or make neighbouring areas look relatively high. They are still reported, labelled provisional.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Incomplete days are shown, never scanned</text>
  <rect x="40" y="80" width="420" height="44" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.3" opacity="0.65"/>
  <text x="250" y="107" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">baseline: expected counts</text>
  <rect x="470" y="80" width="140" height="44" rx="6" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="540" y="107" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">study window</text>
  <rect x="620" y="80" width="80" height="44" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.7"/>
  <text x="660" y="101" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">provisional</text>
  <text x="660" y="115" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.8">3 days</text>
  <line x1="700" y1="140" x2="700" y2="70" stroke="currentColor" stroke-width="1.6" opacity="0.7"/>
  <text x="700" y="160" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">run date</text>
  <text x="540" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">scanned for excess</text>
  <text x="250" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">365 days</text>
  <rect x="160" y="190" width="420" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="370" y="210" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">assert: study window ends before the provisional boundary</text>
  <text x="370" y="226" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">otherwise an incomplete day reads as a decline</text>
  <text x="370" y="262" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">provisional days still appear in the report, clearly marked</text>
</svg>

## Compliance Notes

Record the trigger offset and the arrival history it was derived from, the geocoder vintage and cache hit rate, the deduplication rule and counts, the scan window boundaries including the provisional cut, the routing thresholds, and the signals produced at each route.

Alerts from this job reach people's phones, which puts them outside the protected environment by definition. A paging message must carry the run identifier, the disease group, the geographic level and the signal strength — never a case count small enough to be identifying, never an address, never a facility name. The recipient opens the protected system to see the detail, which is a small friction at 3 a.m. and the only defensible design.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Schedule a Nightly Geocoding and Cluster Detection Run",
  "description": "Trigger from empirical data arrival, geocode only uncached addresses, scan a window that excludes the provisional tail, and route signals by severity so paging stays credible.",
  "step": [
    { "@type": "HowToStep", "name": "Derive the trigger from arrival history", "text": "Compute the hours after the event day at which the target share of reports has historically landed, and schedule the run at that offset." },
    { "@type": "HowToStep", "name": "Assert the batch is plausible", "text": "Check the incoming row count against the recent distribution and halt on an empty or implausibly small file rather than analysing it." },
    { "@type": "HowToStep", "name": "Geocode only cache misses", "text": "Key the geocode cache on the normalised address and the geocoder vintage so a re-run costs nothing and a vintage change is visible." },
    { "@type": "HowToStep", "name": "Exclude the provisional tail", "text": "End the scan's study window several days before the run date so known-incomplete days cannot register as a decline." },
    { "@type": "HowToStep", "name": "Model the weekly cycle", "text": "Include a day-of-week term or run on a weekly grain so the reporting rhythm does not generate a signal every week." },
    { "@type": "HowToStep", "name": "Route signals by severity", "text": "Page only for the strongest signals, send the rest to a review queue or a log, and check what each threshold would have caught historically." }
  ]
}
</script>

## Related Topics

- [Orchestrating Spatial Surveillance Pipelines](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/orchestrating-spatial-surveillance-pipelines/) — the stage and provenance primitives this job is built on.
- [Running a Prospective Space-Time Scan for Early Warning](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/running-a-prospective-space-time-scan-for-early-warning/) — the statistic this schedule executes.
- [Controlling False Alarms in Daily Prospective Surveillance](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/controlling-false-alarms-in-daily-prospective-surveillance/) — setting the thresholds that the routing above depends on.
