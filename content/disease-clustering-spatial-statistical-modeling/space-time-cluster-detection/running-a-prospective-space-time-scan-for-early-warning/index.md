---
title: "Running a Prospective Space-Time Scan for Early Warning"
description: "A daily prospective scan that only evaluates open windows, respects reporting completeness, reports recurrence intervals, and produces an alert an epidemiologist can act on."
slug: "running-a-prospective-space-time-scan-for-early-warning"
type: "article"
breadcrumb: "Prospective Space-Time Scan"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Running a Prospective Space-Time Scan for Early Warning

A prospective scan is a scheduled job that runs every day, sees mostly the same data it saw yesterday, and must decide whether anything has changed enough to warrant a phone call. This guide, part of [Space-Time Cluster Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/), sets out a working daily configuration and the three details that separate a usable early-warning system from an alert generator nobody reads.

## Problem Context & Constraints

Three constraints shape every prospective deployment.

The scan **runs on incomplete data**, always. Cases from the last few days have not finished being reported, so the most recent window — the one the scan most needs to be sensitive in — has an artificial deficit. Ignoring this is the single most common reason a prospective system fails to detect a real outbreak until a week after the epidemiologists already knew.

The scan **repeats on overlapping data**. Today's analysis shares 27 of its 28 days with yesterday's, so consecutive results are strongly dependent and the alarm sequence is autocorrelated. This is why the operating characteristic that matters is the expected number of alarms per year, not the per-run significance level.

And the scan **must produce something an epidemiologist can act on**. A cluster of nine areas over eleven days with a likelihood ratio of 14.7 is not an instruction. The alert has to name the areas, the window, the observed and expected counts, and the recurrence interval, and it has to say whether the same cluster alarmed yesterday.

## Prerequisites

- Case records with a stable area identifier and one consistent date type, per the parent guide's prerequisites
- An estimated reporting-delay distribution for the surveillance stream
- `python` 3.11, `pandas` 2.2.2, `numpy` 1.26.4, `scipy` 1.13.1, `geopandas` 1.0.1
- A persistent store for run outputs — the alarm history is part of the method, not a log

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The daily prospective scan pipeline from case ingestion through completeness trimming, scanning, alarm-state comparison and notification" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>One Day of a Prospective Surveillance Run</title>
  <desc>Cases arrive and are trimmed at the reporting-completeness threshold. The trimmed series feeds the cylinder generator, which produces only windows ending at the scan day. The scan computes the most likely cluster and its recurrence interval. That result is compared against yesterday's alarm state to decide whether this is a new alarm, a continuing one or a resolved one, and only new or escalating alarms produce a notification. Every run is persisted whether or not it alarmed.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="ps-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The comparison with yesterday is what makes it a system</text>
  <rect x="16" y="70" width="120" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="76" y="94" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Ingest cases</text>
  <text x="76" y="110" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">to today</text>
  <line x1="136" y1="98" x2="164" y2="98" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#ps-arr)"/>
  <rect x="166" y="70" width="130" height="56" rx="7" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.7" opacity="0.8"/>
  <text x="231" y="94" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Trim to completeness</text>
  <text x="231" y="110" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">drop the last 5 days</text>
  <line x1="296" y1="98" x2="324" y2="98" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#ps-arr)"/>
  <rect x="326" y="70" width="130" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="391" y="94" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Open windows only</text>
  <text x="391" y="110" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">cylinder generation</text>
  <line x1="456" y1="98" x2="484" y2="98" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#ps-arr)"/>
  <rect x="486" y="70" width="130" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="551" y="94" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Scan + permute</text>
  <text x="551" y="110" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">recurrence interval</text>
  <path d="M551,126 L551,150 L231,150 L231,174" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#ps-arr)"/>
  <rect x="146" y="176" width="170" height="56" rx="7" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.7" opacity="0.8"/>
  <text x="231" y="200" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Compare to yesterday</text>
  <text x="231" y="216" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">new / continuing / resolved</text>
  <line x1="316" y1="204" x2="356" y2="204" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#ps-arr)"/>
  <rect x="358" y="176" width="150" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
  <text x="433" y="200" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Notify on new</text>
  <text x="433" y="216" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">or on escalation</text>
  <line x1="508" y1="204" x2="548" y2="204" stroke="currentColor" stroke-width="1.4" opacity="0.6" marker-end="url(#ps-arr)"/>
  <rect x="550" y="176" width="134" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="617" y="200" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Persist every run</text>
  <text x="617" y="216" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">alarm or not</text>
  <text x="350" y="266" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Without the third box the scan is retrospective; without the fifth it will alarm every day for a month</text>
  <text x="350" y="288" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">and without the last one the system's false-alarm rate can never be measured</text>
</svg>

Alarm identity across days is what turns a sequence of results into a system, and the four states it has to distinguish are worth naming:

<svg viewBox="0 0 700 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Four states a daily scan result can take relative to the previous day. New: no alarm yesterday, or an alarm whose areas overlap this one by less than half, so a notificat" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Four Alarm States</title>
  <desc>Four states a daily scan result can take relative to the previous day. New: no alarm yesterday, or an alarm whose areas overlap this one by less than half, so a notification is sent. Continuing: the same cluster at a similar strength, so no notification. Escalating: the same cluster at more than three times yesterday's recurrence interval, so a notification is sent. Resolved: yesterday alarmed and today does not, which is recorded but not notified.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Only two of the four states send a message</text>
  <rect x="20" y="54" width="156" height="140" rx="8" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="98" y="82" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">New</text>
  <text x="98" y="108" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">no alarm yesterday, or</text>
  <text x="98" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">area overlap under 0.5</text>
  <text x="98" y="156" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">notify</text>
  <rect x="192" y="54" width="156" height="140" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="270" y="82" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Continuing</text>
  <text x="270" y="108" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">same cluster,</text>
  <text x="270" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">similar strength</text>
  <text x="270" y="156" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.85">record only</text>
  <rect x="364" y="54" width="156" height="140" rx="8" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="442" y="82" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Escalating</text>
  <text x="442" y="108" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">same cluster, recurrence</text>
  <text x="442" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">interval more than 3&#215;</text>
  <text x="442" y="156" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">notify</text>
  <rect x="536" y="54" width="144" height="140" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="608" y="82" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Resolved</text>
  <text x="608" y="108" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">alarmed yesterday,</text>
  <text x="608" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">not today</text>
  <text x="608" y="156" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.85">record only</text>
  <text x="350" y="228" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Without state tracking, a growing cluster notifies every morning until nobody reads it</text>
</svg>

## Step-by-Step Solution

```python
# Daily prospective scan with completeness trimming and alarm-state tracking.
# Pinned: pandas==2.2.2, numpy==1.26.4, scipy==1.13.1
import hashlib
import json
import logging
import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("scan.daily")


def completeness_cutoff(delays: pd.Series, target: float = 0.90) -> int:
    """Days back from today at which `target` of cases have been reported.

    `delays` is the observed distribution of (report_date - onset_date) in days,
    estimated from closed periods. Scanning past this point measures reporting,
    not incidence."""
    q = int(np.ceil(np.quantile(delays.to_numpy(), target)))
    log.info("reporting %.0f%% complete after %d days; trimming the tail", 100 * target, q)
    return q


def run_daily_scan(cases: pd.DataFrame, scan_day: int, config: dict,
                   scanner) -> dict:
    """One day's scan. `scanner` is the scan() function from the parent guide."""
    cut = scan_day - config["completeness_days"]
    trimmed = cases.loc[cases["day"] <= cut].copy()
    log.info("scan day %d: using data to day %d (%d cases)", scan_day, cut, len(trimmed))

    cyls = config["build_cylinders"](end_day=cut)
    result = scanner(trimmed, cyls, n_perm=config["n_perm"], seed=config["seed"])
    result["scan_day"] = scan_day
    result["data_through"] = cut
    result["config_sha256"] = hashlib.sha256(
        json.dumps({k: v for k, v in config.items() if not callable(v)},
                   sort_keys=True).encode()).hexdigest()[:16]
    return result


def alarm_state(today: dict, yesterday: dict | None, threshold: float) -> dict:
    """Classify the alarm as new, continuing, escalating or resolved.

    Two clusters are 'the same' when their area sets overlap by more than half.
    Without this, a cluster that gains one area each day generates a new alarm
    every day and the recipients stop reading them within a week."""
    alarmed = today["recurrence_scans"] >= threshold
    if not alarmed:
        return {"state": "no_alarm", "notify": False}
    if yesterday is None or not yesterday.get("alarmed"):
        return {"state": "new", "notify": True}

    a, b = set(today["cluster"]["areas"]), set(yesterday["cluster"]["areas"])
    jaccard = len(a & b) / len(a | b) if a | b else 0.0
    if jaccard < 0.5:
        return {"state": "new", "notify": True, "jaccard": jaccard}
    escalated = today["recurrence_scans"] >= 3 * yesterday["recurrence_scans"]
    return {"state": "escalating" if escalated else "continuing",
            "notify": escalated, "jaccard": jaccard}


def format_alert(result: dict, area_names: dict, obs: int, exp: float) -> str:
    """The text a human reads. Numbers first, statistic last."""
    c = result["cluster"]
    days = c["end_day"] - c["start_day"] + 1
    return (
        f"{obs} cases observed against {exp:.1f} expected "
        f"({obs / exp:.1f}x) in {len(c['areas'])} areas over the last {days} days.\n"
        f"Areas: {', '.join(sorted(area_names[a] for a in c['areas']))}\n"
        f"Recurrence interval: 1 in {result['recurrence_scans']:.0f} daily scans.\n"
        f"Data complete through day {result['data_through']}; "
        f"config {result['config_sha256']}."
    )
```

The `alarm_state` function is what most implementations omit and most operational failures come from. Without cluster-identity matching, a slowly growing cluster produces a fresh "new cluster detected" notification every morning, and the recipients learn within a fortnight that the system's alerts do not mean anything.

## Validation & Edge Cases

**1. Measure the alarm rate on a quiet period before going live.** Run the configuration over a historical stretch with no known outbreak and count alarms. A daily system alarming more than about once a month on quiet data will not be trusted, regardless of its sensitivity:

```text
INFO reporting 90% complete after 5 days; trimming the tail
INFO scan day 412: using data to day 407 (18,204 cases)
INFO generated 84,120 prospective cylinders
INFO most likely cluster: 6 areas, 9-day window, LLR 11.84, p=0.0030, recurrence interval 333 scans
INFO backtest over 365 quiet days: 11 alarms at RI>=100, 2 at RI>=365
```

**2. Backtest against known outbreaks, and record the detection delay.** Sensitivity for a prospective system is measured in days, not in power. Take three historical outbreaks, replay the data as it would have arrived, and record how many days after true onset the system would have alarmed.

**3. Confirm the trimming is applied before cylinder generation, not after.** Generating cylinders that end at today and then filtering the data leaves windows whose expected counts assume complete reporting. The order in the code above is load-bearing.

**4. Watch for a cluster that never resolves.** A cluster continuing for more than a few weeks is usually a baseline problem. Add a maximum continuation before the system forces a re-baseline and says so.

**6. Handle the case where the scan cannot run.** A daily job will occasionally fail — the feed is
late, the geography service is down, the cluster is out of memory. The failure must be visible,
because a silent gap in a surveillance system is indistinguishable from a quiet period. Emit a
heartbeat on every run, alarming or not, and alert on its absence rather than on its content.

**7. Keep the notification short and the detail linked.** An alert that opens with three paragraphs
of methodology will not be read at seven in the morning. Lead with the counts and the areas, give
the recurrence interval in one line, and link to the full result including the configuration hash
for anyone who needs it. The structured record behind the alert should carry everything; the
message should carry what determines whether someone picks up the phone.

**8. Re-run yesterday when late data arrives.** Records arriving after their reporting day change
the counts the scan already evaluated. Re-running the previous few days on each cycle, and
recording that the re-run happened, keeps the alarm history consistent with the data as it now
stands.

Detection delay measured by replay is the number that establishes whether the system is worth operating, and it varies more by outbreak than by configuration:

<svg viewBox="0 0 660 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Detection delay measured by replaying three closed outbreaks through the configured system. A point-source gastrointestinal outbreak was detected 4 days after onset. A ve" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Replay Detection Delay on Three Historical Outbreaks</title>
  <desc>Detection delay measured by replaying three closed outbreaks through the configured system. A point-source gastrointestinal outbreak was detected 4 days after onset. A vector-borne cluster took 11 days. A slow respiratory increase took 23 days. The spread between them is wider than the spread across any configuration change, which is why sensitivity must be reported per outbreak type rather than as one number.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Detection delay depends on the outbreak more than on the settings</text>
  <text x="16" y="75" font-size="10" font-weight="700" fill="currentColor">Point-source GI</text>
  <rect x="210" y="56" width="68" height="28" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="286" y="75" font-size="10" font-weight="700" fill="currentColor">4 days</text>
  <text x="16" y="121" font-size="10" font-weight="700" fill="currentColor">Vector-borne</text>
  <rect x="210" y="102" width="187" height="28" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="405" y="121" font-size="10" font-weight="700" fill="currentColor">11 days</text>
  <text x="16" y="167" font-size="10" font-weight="700" fill="currentColor">Slow respiratory rise</text>
  <rect x="210" y="148" width="391" height="28" rx="3" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.4" opacity="0.85"/>
  <text x="609" y="167" font-size="10" font-weight="700" fill="currentColor">23 days</text>
  <rect x="209" y="50" width="1.6" height="146" fill="currentColor" opacity="0.55"/>
  <text x="330" y="222" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Report per outbreak type; a single &#8220;median delay&#8221; conceals which kinds the system serves</text>
</svg>

## Compliance Notes

- **Persist every run**, including the ones that did not alarm, with the configuration hash. The false-alarm rate is a property of the system that can only be measured from the complete series.
- **Version the alert text.** When the alert format changes, previously issued alerts must remain interpretable, so store the structured result alongside the rendered text.
- **Treat the area list as restricted** until the cluster is confirmed. A named list of small areas with an active signal is disclosive, and distribution lists should reflect that.
- **Record who was notified and when.** An early-warning system's value in review is the timeline it can produce, and that timeline has to include the notification, not only the detection.

## Related Topics

- [Space-Time Cluster Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/) — the parent guide, covering the scan statistic and window generation this daily loop calls.
- [Tuning the Temporal Window for Space-Time Scans](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/tuning-the-temporal-window-for-space-time-scans/) — how the maximum window length trades detection delay against sensitivity.
- [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/) — the spatial parameters, including maximum cluster size, that this configuration inherits.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Run a prospective space-time scan for early warning",
  "description": "Configure a daily prospective scan that trims to reporting completeness, evaluates only open windows, tracks alarm identity across days, and reports recurrence intervals an epidemiologist can act on.",
  "step": [
    { "@type": "HowToStep", "name": "Estimate reporting completeness", "text": "Derive the reporting-delay distribution from closed periods and compute the number of days back at which reporting reaches the target completeness." },
    { "@type": "HowToStep", "name": "Trim before generating windows", "text": "Drop the incomplete tail from the case series first, then generate cylinders ending at the trimmed end day, so expected counts never assume complete reporting." },
    { "@type": "HowToStep", "name": "Scan and compute a recurrence interval", "text": "Evaluate the open cylinders, run the permutation null, and convert the p-value into a recurrence interval in units of scans." },
    { "@type": "HowToStep", "name": "Compare against yesterday's alarm state", "text": "Match clusters across days by area-set overlap and classify the result as new, continuing, escalating or resolved, notifying only on new and escalating." },
    { "@type": "HowToStep", "name": "Backtest before going live", "text": "Measure the alarm rate over a quiet historical period and the detection delay against known outbreaks, and persist every run with its configuration hash." }
  ]
}
</script>
