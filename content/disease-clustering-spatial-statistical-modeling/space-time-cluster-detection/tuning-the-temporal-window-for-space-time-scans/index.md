---
title: "Tuning the Temporal Window for Space-Time Scans"
description: "How the maximum and minimum temporal window trade detection delay against sensitivity, how to choose both from the outbreak you are watching for, and how to test the choice by replay."
slug: "tuning-the-temporal-window-for-space-time-scans"
type: "article"
breadcrumb: "Tuning the Temporal Window"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Tuning the Temporal Window for Space-Time Scans

The maximum temporal window decides what a space-time scan is able to see, and it is usually left at a library default. A window too short cannot accumulate enough excess to reach significance; a window too long dilutes a sharp signal across weeks of ordinary data. This guide, part of [Space-Time Cluster Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/), sets out how to choose both bounds from the epidemiology and how to verify the choice by replaying real outbreaks.

## Problem Context & Constraints

The scan evaluates every window from the minimum to the maximum length, so both bounds shape the search. The maximum matters most, and its effect is not monotone.

Consider a point-source outbreak producing forty excess cases over six days. A scan with a maximum window of seven days can place a cylinder tightly around it, and the likelihood ratio is large because the expected count in six days is small. A scan with a maximum window of ninety days will also consider a six-day window — it is inside the range — but its *null distribution* is now built from a much larger family of cylinders, so the same observed excess has to beat a stronger maximum under permutation. Widening the maximum therefore reduces sensitivity to short sharp events even though it does not remove them from the search.

The opposite failure is equally real. A slow diffuse increase over ten weeks is invisible to a scan whose maximum window is fourteen days, because no evaluated cylinder contains enough of it.

The minimum window has a smaller but specific role: it suppresses one-day artefacts, and where reporting is batched weekly it should be at least seven days, because a one-day window on batched data measures the batch schedule.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Detection power against maximum window length for a short sharp outbreak and a slow diffuse one, showing the opposite optima" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Two Outbreak Shapes Want Opposite Windows</title>
  <desc>Detection power plotted against the scan's maximum temporal window for two outbreak shapes. For a short sharp point-source outbreak, power peaks near a maximum window of ten days and declines steadily as the window widens, because the null distribution grows. For a slow diffuse increase, power is near zero at short maximum windows, rises steeply between twenty and fifty days, and plateaus. No single maximum serves both, which is why some systems run two configurations in parallel.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">One parameter, two incompatible optima</text>
  <rect x="79" y="52" width="1.6" height="184" fill="currentColor" opacity="0.55"/>
  <rect x="80" y="235" width="570" height="1.6" fill="currentColor" opacity="0.55"/>
  <text x="70" y="240" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="70" y="148" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0.5</text>
  <text x="70" y="60" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">1.0</text>
  <text x="42" y="146" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" transform="rotate(-90 42 146)">detection power</text>
  <path d="M96,182 L140,84 L184,74 L228,86 L272,102 L316,120 L404,150 L492,172 L580,188 L636,196" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <path d="M96,234 L140,232 L184,228 L228,214 L272,186 L316,150 L404,104 L492,88 L580,84 L636,83" fill="none" stroke="currentColor" stroke-width="2" opacity="0.7" stroke-dasharray="7 4"/>
  <circle cx="184" cy="74" r="5.5" fill="currentColor" opacity="0.95"/>
  <text x="196" y="70" font-size="9.5" font-weight="700" fill="currentColor">short sharp outbreak &#8212; best near 10 days</text>
  <circle cx="492" cy="88" r="5.5" fill="currentColor" opacity="0.95"/>
  <text x="484" y="112" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">slow diffuse rise &#8212; needs 50+</text>
  <text x="96" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">3</text>
  <text x="272" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">20</text>
  <text x="492" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">60</text>
  <text x="636" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">90</text>
  <text x="350" y="276" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">maximum temporal window (days)</text>
  <text x="350" y="294" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">Running two configurations in parallel is cheaper than compromising on one</text>
</svg>

## Prerequisites

- A working prospective or retrospective scan, per the parent guide
- At least two historical outbreaks with known onset dates and affected areas, for replay
- A quiet period of at least a year for false-alarm measurement
- `python` 3.11, `numpy` 1.26.4, `pandas` 2.2.2

The two bounds interact with the reporting cadence, and mismatching them produces an artefact that is easy to mistake for a signal:

<svg viewBox="0 0 700 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three combinations of minimum window and reporting cadence. A one-day minimum on daily reporting is fine. A one-day minimum on weekly batched reporting produces cylinders" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Minimum Window Against Reporting Cadence</title>
  <desc>Three combinations of minimum window and reporting cadence. A one-day minimum on daily reporting is fine. A one-day minimum on weekly batched reporting produces cylinders containing a single batch, so seventy-eight percent of alarms have a one-day window and the scan is detecting the batch schedule. A seven-day minimum on weekly batched reporting removes the artefact entirely.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Match the minimum window to how the data arrives</text>
  <rect x="24" y="56" width="204" height="130" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.6" opacity="0.75"/>
  <text x="126" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">min 1 day, daily data</text>
  <rect x="44" y="100" width="12" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.7"/><rect x="60" y="100" width="12" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.7"/><rect x="76" y="100" width="12" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.7"/><rect x="92" y="100" width="12" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.7"/><rect x="108" y="100" width="12" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.7"/><rect x="124" y="100" width="12" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.7"/><rect x="140" y="100" width="12" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.7"/><rect x="156" y="100" width="12" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.7"/><rect x="172" y="100" width="12" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.7"/><rect x="188" y="100" width="12" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.8" opacity="0.7"/>
  <text x="126" y="164" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">fine</text>
  <rect x="248" y="56" width="204" height="130" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 3" opacity="0.7"/>
  <text x="350" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">min 1 day, weekly batches</text>
  <rect x="268" y="100" width="12" height="30" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.8"/><rect x="352" y="100" width="12" height="30" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.8"/><rect x="436" y="100" width="12" height="30" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.8" opacity="0.8"/>
  <text x="350" y="164" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">78% of alarms are 1-day windows</text>
  <rect x="472" y="56" width="204" height="130" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.6" opacity="0.75"/>
  <text x="574" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">min 7 days, weekly batches</text>
  <rect x="492" y="100" width="164" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <text x="574" y="164" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">artefact removed</text>
  <text x="350" y="222" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The middle panel is a scan detecting the laboratory&#8217;s courier schedule</text>
</svg>

## Step-by-Step Solution

Choose the bounds from the epidemiology first, then verify by replay.

```python
# Sweep maximum window length and score detection delay against alarm rate.
# Pinned: numpy==1.26.4, pandas==2.2.2
import logging
import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("scan.window")


def replay_detection_delay(cases: pd.DataFrame, outbreak, max_days: int,
                           threshold: float, runner) -> int | None:
    """Days between true onset and the first alarm containing the outbreak areas.

    `runner` performs one day's scan for a given configuration. Returns None if
    the outbreak was never detected within the replay horizon, which is a result
    and must not be silently treated as a large delay."""
    for day in range(outbreak["onset_day"], outbreak["onset_day"] + 60):
        res = runner(cases, scan_day=day, max_days=max_days)
        if res["recurrence_scans"] < threshold:
            continue
        hit = set(res["cluster"]["areas"]) & set(outbreak["areas"])
        if len(hit) >= max(1, len(outbreak["areas"]) // 2):
            return day - outbreak["onset_day"]
    return None


def sweep_max_window(cases, outbreaks, quiet_days, candidates, threshold, runner):
    rows = []
    for mw in candidates:
        delays = [replay_detection_delay(cases, o, mw, threshold, runner) for o in outbreaks]
        detected = [d for d in delays if d is not None]
        alarms = sum(
            runner(cases, scan_day=d, max_days=mw)["recurrence_scans"] >= threshold
            for d in quiet_days)
        rows.append({
            "max_days": mw,
            "detected": f"{len(detected)}/{len(outbreaks)}",
            "median_delay": float(np.median(detected)) if detected else np.nan,
            "alarms_per_year": 365.0 * alarms / len(quiet_days),
        })
        log.info("max_days=%3d: detected %s, median delay %s d, %.1f alarms/yr",
                 mw, rows[-1]["detected"],
                 f"{rows[-1]['median_delay']:.0f}" if detected else "n/a",
                 rows[-1]["alarms_per_year"])
    return pd.DataFrame(rows)
```

Read the sweep as a two-column trade: detection delay against alarms per year. There is no maximum that optimises both, so the choice is made by asking how many false alarms the response team can absorb in a year and taking the shortest delay available at that budget.

## Validation & Edge Cases

**1. Never tune on the outbreak you are currently investigating.** Selecting a window because it detects the active event is fitting the parameter to the answer. Tune on closed historical events and freeze the configuration before the season starts.

**2. Check that the minimum window matches the reporting cadence.** On weekly-batched data, a one-day minimum produces cylinders containing a single batch and the scan alarms on the batch:

```text
INFO max_days=  7: detected 1/3, median delay 4 d, 3.2 alarms/yr
INFO max_days= 14: detected 2/3, median delay 6 d, 6.8 alarms/yr
INFO max_days= 28: detected 3/3, median delay 9 d, 12.4 alarms/yr
INFO max_days= 56: detected 3/3, median delay 16 d, 21.7 alarms/yr
WARNING min_days=1 with weekly batching: 78% of alarms have a 1-day window
```

**3. Test sensitivity to the recurrence-interval threshold jointly.** Window length and threshold both move the alarm rate, and a sweep over one at a fixed value of the other can suggest a window that is only good at that threshold. Sweep the pair.

**4. Consider two configurations rather than a compromise.** A short-window configuration for point-source events and a long-window one for diffuse increases cost twice the compute and give both detection profiles. Run them as separate named systems with separate alarm streams, not as one system with two thresholds, so their false-alarm rates stay separately measurable.

**5. Re-tune after a surveillance change.** A new reporting stream, a testing-policy change, or a case-definition revision all shift the baseline, and a window tuned before the change is tuned for a different system.

**6. Tune the spatial and temporal maxima together, not sequentially.** They interact: a wide
spatial maximum enlarges the cylinder family, which raises the permutation maximum and reduces
sensitivity to short windows, so a temporal maximum tuned at one spatial setting is not optimal at
another. A coarse grid over both is only a few times the cost of a sweep over one and gives a
defensible pair rather than a defensible parameter.

**7. Record the sweep's compute cost alongside its results.** A configuration that takes four hours
per daily run cannot be operated on a daily cadence, and discovering that after tuning is a wasted
sweep. Include runtime as a column in the sweep table so the operating point is chosen from what
can actually be run.

**8. Prefer a shorter maximum when the outbreak type is unknown.** Short-window configurations are
more sensitive to the sharp, localised events surveillance systems exist to catch, and diffuse
increases are usually visible in aggregate trend monitoring well before a scan would flag them. Where
only one configuration can be operated, that asymmetry argues for the shorter window.

**9. Re-check the window against the reporting-completeness trim.** Trimming five days off the end
of the series shortens every evaluated window by the same amount in practice, so a nominal
fourteen-day maximum evaluates data ending five days ago. Where the trim is large relative to the
window, the effective configuration is not the configured one, and the sweep should be run on the
trimmed series to reflect what the system actually does.

The joint sweep over window and threshold is what stops a parameter looking good only at one operating point:

<svg viewBox="0 0 660 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A grid of expected false-alarm episodes per year across three maximum window lengths and three recurrence-interval thresholds. At a fourteen-day window the episode rate r" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Episodes Per Year Across Window and Threshold</title>
  <desc>A grid of expected false-alarm episodes per year across three maximum window lengths and three recurrence-interval thresholds. At a fourteen-day window the episode rate runs from 8.1 at a threshold of 50 down to 1.2 at 365. At twenty-eight days it runs from 12.4 to 2.0. At fifty-six days from 21.7 to 3.6. Reading either axis alone would suggest a different operating point than reading both.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Episodes per year, both axes varied</text>
  <text x="240" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">RI &#8805; 50</text>
  <text x="370" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">RI &#8805; 100</text>
  <text x="500" y="60" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">RI &#8805; 365</text>
  <text x="16" y="100" font-size="10" font-weight="700" fill="currentColor">max 14 days</text>
  <rect x="180" y="74" width="120" height="40" rx="5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.1" opacity="0.75"/><text x="240" y="99" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">8.1</text>
  <rect x="310" y="74" width="120" height="40" rx="5" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.4" opacity="0.85"/><text x="370" y="99" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">3.4</text>
  <rect x="440" y="74" width="120" height="40" rx="5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.1" opacity="0.7"/><text x="500" y="99" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">1.2</text>
  <text x="16" y="150" font-size="10" font-weight="700" fill="currentColor">max 28 days</text>
  <rect x="180" y="124" width="120" height="40" rx="5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.1" opacity="0.75"/><text x="240" y="149" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">12.4</text>
  <rect x="310" y="124" width="120" height="40" rx="5" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.4" opacity="0.85"/><text x="370" y="149" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">5.1</text>
  <rect x="440" y="124" width="120" height="40" rx="5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.1" opacity="0.7"/><text x="500" y="149" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">2.0</text>
  <text x="16" y="200" font-size="10" font-weight="700" fill="currentColor">max 56 days</text>
  <rect x="180" y="174" width="120" height="40" rx="5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.1" opacity="0.75"/><text x="240" y="199" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">21.7</text>
  <rect x="310" y="174" width="120" height="40" rx="5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.1" opacity="0.75"/><text x="370" y="199" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">9.3</text>
  <rect x="440" y="174" width="120" height="40" rx="5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.1" opacity="0.7"/><text x="500" y="199" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">3.6</text>
  <text x="330" y="238" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The highlighted column is the operating point a six-episode budget selects</text>
</svg>

## Compliance Notes

- **Record the tuning evidence, not just the parameter.** The sweep table is the justification for the chosen window and belongs with the configuration.
- **Freeze the configuration for a stated period** and log any change with its date, since an alarm-rate change caused by re-tuning must not be mistaken for an epidemiological change.
- **State the detected-fraction honestly.** A window that detected two of three historical outbreaks should be reported that way; converting a non-detection into a large delay flatters the configuration.
- **Keep both configurations' outputs when running in parallel**, so a later review can see which system produced which alert.

## Related Topics

- [Space-Time Cluster Detection](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/) — the parent guide, covering the scan statistic and prospective window generation.
- [Running a Prospective Space-Time Scan for Early Warning](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/running-a-prospective-space-time-scan-for-early-warning/) — the daily loop this parameter is tuned for.
- [Spatial Scan Statistics Configuration](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-scan-statistics-configuration/) — the maximum spatial extent, which trades off in exactly the same way.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Tune the temporal window for a space-time scan",
  "description": "Choose maximum and minimum temporal window lengths from outbreak shape and reporting cadence, then verify by replaying historical outbreaks and measuring detection delay against the alarm rate.",
  "step": [
    { "@type": "HowToStep", "name": "Set bounds from the epidemiology first", "text": "Choose a candidate maximum from the plausible duration of the outbreak type being watched for, and a minimum at least as long as the reporting batch cadence." },
    { "@type": "HowToStep", "name": "Replay historical outbreaks", "text": "For each candidate maximum, replay closed outbreaks day by day and record the delay between true onset and the first alarm overlapping the affected areas." },
    { "@type": "HowToStep", "name": "Measure the alarm rate on quiet data", "text": "Run the same configuration across a quiet year and convert the alarm count into alarms per year at the operating threshold." },
    { "@type": "HowToStep", "name": "Choose by response capacity", "text": "Pick the shortest detection delay available within the number of false alarms the response team can absorb, sweeping window and threshold jointly." },
    { "@type": "HowToStep", "name": "Freeze and record", "text": "Freeze the configuration for a stated period, store the sweep table as its justification, and re-tune only after a surveillance change, logging the date." }
  ]
}
</script>
