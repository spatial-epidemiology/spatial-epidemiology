---
title: "Calibrating Alert Thresholds Against Historical Signals"
description: "A cluster alert threshold sets how often epidemiologists are paged and how many real events they miss. Replaying years of historical surveillance data, labelling past signals against investigation records, and picking the threshold that fits the team's capacity."
slug: "calibrating-alert-thresholds-against-historical-signals"
type: "howto"
breadcrumb: "Calibrating Alert Thresholds"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Calibrating Alert Thresholds Against Historical Signals

This guide, part of [Cluster Detection Power & Benchmarking](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/cluster-detection-power-and-benchmarking/), turns a program's own history into the evidence for where its alert threshold should sit.

## Problem Context & Constraints

Every automated cluster detection system ends in a threshold. A prospective space-time scan raises an alert when a cluster's recurrence interval exceeds some number of days; a CUSUM raises one when the cumulative sum crosses a decision limit; a Local Moran's I workflow raises one when an adjusted p-value falls below a cut-off. That number decides two things the program cares about directly: how often an epidemiologist is interrupted, and how many real events go unnoticed until someone else reports them.

Thresholds are usually inherited — a recurrence interval of 365 days because the software documentation suggested it, a p-value of 0.05 because it is conventional. Neither reflects the program's data, its disease mix or its capacity to investigate. Synthetic benchmarks help, but they only measure performance on outbreaks someone imagined. The program's own history measures performance on outbreaks that happened.

Calibrating against history needs three things. **A replay** — the detection method run day by day over past data, using only the data that would have been available on each day. **Labels** — which past alerts corresponded to real events, taken from investigation records, outbreak reports and line lists. And **a capacity constraint** — the number of alerts per week the team can actually investigate, which sets the ceiling the threshold must respect.

<svg viewBox="0 0 780 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The replay, label and calibrate loop for alert thresholds" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Replay, Label, Calibrate</title>
  <desc>Four stages left to right. Replay runs the detection method day by day over past years using only data available on each day, producing a list of candidate signals with their scores. Label matches each signal to investigation records to mark it as a real event or a false alarm, and lists real events the method never signalled. Sweep evaluates many thresholds, counting alerts per week and events detected with their delay. Choose picks the threshold that detects the most events within the team's weekly investigation capacity.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">History is the benchmark the program already owns</text>
  <rect x="24" y="60" width="170" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="109" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">1. Replay</text>
  <text x="109" y="114" text-anchor="middle" font-size="9.5" fill="currentColor">day by day</text>
  <text x="109" y="132" text-anchor="middle" font-size="9.5" fill="currentColor">as-of data only</text>
  <text x="109" y="150" text-anchor="middle" font-size="9.5" fill="currentColor">keep every score</text>
  <line x1="194" y1="135" x2="214" y2="135" stroke="currentColor" stroke-width="1.5"/>
  <rect x="214" y="60" width="170" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="299" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">2. Label</text>
  <text x="299" y="114" text-anchor="middle" font-size="9.5" fill="currentColor">match to investigations</text>
  <text x="299" y="132" text-anchor="middle" font-size="9.5" fill="currentColor">real or false alarm</text>
  <text x="299" y="150" text-anchor="middle" font-size="9.5" fill="currentColor">list missed events</text>
  <line x1="384" y1="135" x2="404" y2="135" stroke="currentColor" stroke-width="1.5"/>
  <rect x="404" y="60" width="170" height="150" rx="8" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <text x="489" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">3. Sweep</text>
  <text x="489" y="114" text-anchor="middle" font-size="9.5" fill="currentColor">many thresholds</text>
  <text x="489" y="132" text-anchor="middle" font-size="9.5" fill="currentColor">alerts per week</text>
  <text x="489" y="150" text-anchor="middle" font-size="9.5" fill="currentColor">events found, delay</text>
  <line x1="574" y1="135" x2="594" y2="135" stroke="currentColor" stroke-width="1.5"/>
  <rect x="594" y="60" width="162" height="150" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/>
  <text x="675" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">4. Choose</text>
  <text x="675" y="114" text-anchor="middle" font-size="9.5" fill="currentColor">most events found</text>
  <text x="675" y="132" text-anchor="middle" font-size="9.5" fill="currentColor">within capacity</text>
  <text x="675" y="150" text-anchor="middle" font-size="9.5" fill="currentColor">document the trade</text>
  <text x="390" y="254" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">recalibrate yearly or whenever the data feed or case definitions change</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `pandas` 2.2.2
- At least two, ideally five, years of surveillance data with report dates, so the replay can reconstruct what was known each day
- Investigation records or an outbreak log with dates, locations and a determination of whether each event was real
- The detection method already implemented, as in [Running a Prospective Space-Time Scan for Early Warning](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/running-a-prospective-space-time-scan-for-early-warning/)
- An agreed weekly investigation capacity from the epidemiology team

## Step-by-Step Solution

Replay once with no threshold, keeping every candidate signal and its score. The threshold sweep then runs on that table in seconds, rather than re-running detection for every threshold.

```python
# Calibrate a cluster alert threshold against labelled historical signals.
# Pinned: numpy==1.26.4, pandas==2.2.2
import logging

import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("calibrate")

MATCH_DAYS = 14        # a signal matches an event if within this many days of onset
MATCH_KM = 25.0        # and within this distance of the event centroid


def replay(detect, cases: pd.DataFrame, start: str, end: str) -> pd.DataFrame:
    """Run detection as of each day, using only cases reported by that day."""
    out = []
    for day in pd.date_range(start, end, freq="D"):
        known = cases[cases["report_date"] <= day]
        for sig in detect(known, as_of=day):
            out.append({"as_of": day, **sig})   # sig has cluster_id, x, y, score
    signals = pd.DataFrame(out)
    log.info("replayed %s to %s: %d candidate signals", start, end, len(signals))
    return signals


def label(signals: pd.DataFrame, events: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Mark each signal real or false and record detection delay per event."""
    s = signals.copy()
    s["event_id"] = pd.NA
    for _, ev in events.iterrows():
        near = (np.hypot(s["x"] - ev["x"], s["y"] - ev["y"]) / 1000 <= MATCH_KM)
        timely = (s["as_of"] - ev["onset"]).dt.days.between(-3, MATCH_DAYS)
        s.loc[near & timely & s["event_id"].isna(), "event_id"] = ev["event_id"]
    s["real"] = s["event_id"].notna()
    return s, events


def sweep(labelled: pd.DataFrame, events: pd.DataFrame, thresholds, weeks: float) -> pd.DataFrame:
    """For each threshold: alerts per week, events found, median delay."""
    rows = []
    for t in thresholds:
        fired = labelled[labelled["score"] >= t]
        first = fired[fired["real"]].groupby("event_id")["as_of"].min()
        delay = (first - events.set_index("event_id").loc[first.index, "report_first"]).dt.days
        rows.append({
            "threshold": t,
            "alerts_per_week": fired["cluster_id"].nunique() / weeks,
            "events_found": len(first),
            "events_total": len(events),
            "median_delay_days": float(delay.median()) if len(delay) else np.nan,
            "ppv": fired["real"].mean() if len(fired) else np.nan,
        })
    return pd.DataFrame(rows)


def choose(table: pd.DataFrame, capacity_per_week: float) -> pd.Series:
    """Most events found within capacity; ties broken by shorter delay."""
    ok = table[table["alerts_per_week"] <= capacity_per_week]
    if ok.empty:
        raise RuntimeError("no threshold fits capacity; review method or capacity")
    best = ok.sort_values(["events_found", "median_delay_days"],
                          ascending=[False, True]).iloc[0]
    log.info("chosen threshold %.3g: %.1f alerts/week, %d/%d events, median delay %.0f days",
             best.threshold, best.alerts_per_week, best.events_found,
             best.events_total, best.median_delay_days)
    return best
```

The replay must be honest about timing. Using final, cleaned data rather than the data as it stood on each day makes every threshold look better than it would have performed, because late-reported cases fill in outbreaks that were thin at the time. If historical report dates are unavailable, the replay is at best an upper bound and should be labelled that way.

Detection delay is measured from the first report of the event through any channel — a clinician call, a laboratory notification — not from onset. That is the delay that matters: an automated alert that fires after the phone call has added nothing.

<svg viewBox="0 0 740 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Threshold sweep showing alerts per week and events found, with a capacity line selecting the threshold" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Where Capacity Meets Detection</title>
  <desc>A chart with threshold strictness on the horizontal axis. Alerts per week falls steeply as the threshold tightens. Events found falls slowly at first and then steeply. A horizontal capacity line at four alerts per week crosses the alerts curve at a moderate threshold; that threshold is chosen, keeping most historical events detected. Looser thresholds exceed capacity, and stricter thresholds lose events without much workload benefit.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Choose the loosest threshold the team can staff</text>
  <line x1="80" y1="230" x2="680" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="50" x2="80" y2="230" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="380" y="256" text-anchor="middle" font-size="9.5" fill="currentColor">threshold strictness</text>
  <path d="M90,56 C160,120 220,170 300,196 C380,214 520,222 670,226" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <text x="130" y="72" font-size="9" fill="currentColor">alerts per week</text>
  <path d="M90,70 C250,74 360,86 420,110 C480,140 560,190 670,212" fill="none" stroke="currentColor" stroke-width="2.2" stroke-dasharray="7 4"/>
  <text x="470" y="100" font-size="9" fill="currentColor">events found</text>
  <line x1="80" y1="190" x2="680" y2="190" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 4" opacity="0.7"/>
  <text x="676" y="184" text-anchor="end" font-size="9" fill="currentColor">capacity: 4 per week</text>
  <line x1="292" y1="80" x2="292" y2="230" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>
  <text x="298" y="150" font-size="9.5" font-weight="700" fill="currentColor">chosen</text>
  <text x="380" y="276" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">stricter than this loses events; looser than this outruns the team</text>
</svg>

## Validation & Edge Cases

**Incomplete event labels.** Investigation records capture the events someone noticed. An event nobody noticed does not appear, so a signal that matched it is counted as a false alarm. Review a sample of "false" signals manually each calibration cycle; the ones that turn out to be real are both label corrections and evidence of the system's value.

**Matching windows that are too generous.** A 50 km, 30-day match window will match almost any signal to some event and inflate the positive predictive value. Set the windows from the method's spatial and temporal resolution, and report how many matches depend on the outer edge of the window.

**Few events.** A program with eight labelled outbreaks in five years cannot calibrate a threshold precisely; the events-found curve moves in steps of one eighth. Combine historical calibration with synthetic power estimates from [Simulating Outbreaks to Measure Detection Power](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/cluster-detection-power-and-benchmarking/simulating-outbreaks-to-measure-detection-power/), and present the history as a check rather than the sole basis.

**Repeated alerts for one event.** A prospective scan re-signals the same cluster on consecutive days. Count alerts as the team experiences them — one new alert per cluster, with follow-ups suppressed — or the workload figure will be several times the real burden.

**Score definitions that drift between versions.** A recurrence interval computed by one release of the scan software and a p-value from another are not on the same scale, and even the same method changes scores when its baseline window or maximum cluster size changes. Treat the threshold as belonging to one exact configuration. When any parameter changes, the replay has to be run again; carrying the old number across silently is how a program ends up paging twice as often as it planned, or half as often, without noticing either.

**Seasonality in capacity.** Weekly capacity is not constant; respiratory season, summer staffing and emergency deployments all change it. Where the method allows, calibrate seasonal thresholds, or at least check that the chosen threshold stays within capacity in the busiest historical month.

**Data feed changes.** A new laboratory interface, a changed case definition or an electronic case reporting rollout changes the baseline. Thresholds calibrated before the change may alert far more or far less after it. Recalibrate on post-change data as soon as enough has accumulated, and flag the interim period in the protocol.

```text
INFO calibrate replayed 2021-01-01 to 2025-12-31: 18342 candidate signals
INFO calibrate chosen threshold 180: 3.6 alerts/week, 23/29 events, median delay 2 days
```

<svg viewBox="0 0 740 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Historical events split into detected earlier, detected later, and missed at the chosen threshold" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>What the Chosen Threshold Would Have Done</title>
  <desc>A stacked bar of twenty-nine historical events at the chosen threshold. Fifteen would have been detected before the first report through any other channel, eight would have been detected after it, and six would have been missed. The report lists the six missed events by name so the team can judge whether any of them would change the threshold decision.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">29 historical events at the chosen threshold</text>
  <rect x="60" y="70" width="310" height="60" fill="currentColor" fill-opacity="0.34"/>
  <text x="215" y="105" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">15 found before first report</text>
  <rect x="370" y="70" width="166" height="60" fill="currentColor" fill-opacity="0.18"/>
  <text x="453" y="105" text-anchor="middle" font-size="10" fill="currentColor">8 found after</text>
  <rect x="536" y="70" width="124" height="60" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 3"/>
  <text x="598" y="105" text-anchor="middle" font-size="10" fill="currentColor">6 missed</text>
  <text x="370" y="170" text-anchor="middle" font-size="9.5" fill="currentColor">the missed events are listed by name in the calibration report</text>
  <text x="370" y="200" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">"found before first report" is the number that shows the system's added value</text>
</svg>

## Compliance Notes

Store the replay configuration, the as-of data snapshot identifiers, the event list and matching rules, the full threshold sweep table, the capacity figure and who agreed it, and the chosen threshold with the date it took effect.

The calibration report is a governance document as much as a technical one. It states, in numbers, which past events the program has accepted it would miss in exchange for a manageable workload, and it should be signed off by the surveillance program lead rather than set silently in a configuration file. Event lists derived from investigation records contain sensitive details; keep them under the same access controls as the records themselves, and share only aggregate calibration results.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Calibrate a Cluster Alert Threshold Against Historical Signals",
  "description": "Replay a detection method over past surveillance data, label signals against investigation records, sweep thresholds, and choose the one that detects the most events within investigation capacity.",
  "step": [
    { "@type": "HowToStep", "name": "Replay with as-of data", "text": "Run detection day by day using only cases reported by each day, keeping every candidate signal and its score." },
    { "@type": "HowToStep", "name": "Label signals", "text": "Match signals to investigation records within spatial and temporal windows, marking real events, false alarms and missed events." },
    { "@type": "HowToStep", "name": "Sweep thresholds", "text": "For each candidate threshold, compute alerts per week, events found, median detection delay and positive predictive value." },
    { "@type": "HowToStep", "name": "Apply the capacity constraint", "text": "Keep thresholds whose alert rate fits the team's weekly investigation capacity, including the busiest season." },
    { "@type": "HowToStep", "name": "Choose and document", "text": "Pick the threshold that finds the most events within capacity, list the events it would miss, and have the program lead sign off." },
    { "@type": "HowToStep", "name": "Recalibrate on change", "text": "Repeat yearly and whenever data feeds or case definitions change." }
  ]
}
</script>

## Related Topics

- [Cluster Detection Power & Benchmarking](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/cluster-detection-power-and-benchmarking/) — the parent guide.
- [Controlling False Alarms in Daily Prospective Surveillance](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/controlling-false-alarms-in-daily-prospective-surveillance/) — the method-side counterpart to threshold calibration.
- [CUSUM Aberration Detection by Small Area](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/cusum-aberration-detection-by-small-area/) — another detector whose decision limit can be calibrated this way.
