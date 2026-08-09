---
title: "Combining Walk and Transit Legs for Realistic Access Times"
description: "Why raw minutes understate a transit journey, how to weight walk, wait, ride and transfer legs, and how leg weighting changes which areas fall inside an access threshold."
slug: "combining-walk-and-transit-legs-for-realistic-access-times"
type: "article"
breadcrumb: "Walk and Transit Legs"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Combining Walk and Transit Legs for Realistic Access Times

A forty-minute transit journey made of ten minutes walking, twelve minutes waiting, one transfer and eighteen minutes riding is not experienced as equivalent to forty minutes in a seat, and travel-behaviour research has measured the difference for decades. This guide, part of [Public Transit Accessibility Modeling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/), covers weighting the legs and reporting the consequence.

## Problem Context & Constraints

Riders consistently value out-of-vehicle time more heavily than in-vehicle time. Waiting is typically valued at 1.5 to 2.5 times riding, walking at 1.5 to 2.0, and each transfer carries an additional fixed penalty of roughly four to ten minutes beyond the wait it causes. These are behavioural findings, not modelling conveniences, and ignoring them means treating a journey with three transfers as equivalent to a direct one of the same duration.

For public health access work the effect is not neutral across the map. High-transfer, long-wait itineraries are concentrated in peripheral and low-frequency areas — the areas an equity analysis is about — so unweighted minutes systematically flatter access exactly where it is worst.

Two constraints limit how far to take this. The weights are **population-dependent**: an elderly or mobility-limited population walks more slowly and tolerates less waiting, and a single national parameter set applied to a specific clinic's catchment may be badly wrong. And weighted time is **not a duration**, so it must never be reported in minutes without saying it is weighted — a "58-minute" weighted journey that takes 40 clock minutes will be checked against a timetable and disbelieved.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two journeys of equal clock duration decomposed into legs, showing very different weighted costs" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Two 40-Minute Journeys, Two Very Different Costs</title>
  <desc>Two journeys each taking forty clock minutes. The first is six minutes walking, four waiting, twenty-eight riding and no transfer, giving a weighted cost of forty-eight minutes. The second is twelve minutes walking, fourteen waiting, fourteen riding and one transfer, giving a weighted cost of seventy-one minutes. On an unweighted map they are identical; under any reasonable leg weighting they are not close.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Same clock time, 48 minutes of cost against 71</text>
  <text x="30" y="66" font-size="10" font-weight="700" fill="currentColor">Journey A &#8212; direct</text>
  <rect x="180" y="52" width="66" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.1" opacity="0.8"/>
  <text x="213" y="72" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">walk 6</text>
  <rect x="246" y="52" width="44" height="30" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="268" y="72" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">wait 4</text>
  <rect x="290" y="52" width="308" height="30" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <text x="444" y="72" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">ride 28</text>
  <text x="610" y="72" font-size="10" font-weight="700" fill="currentColor">= 48</text>
  <text x="30" y="130" font-size="10" font-weight="700" fill="currentColor">Journey B &#8212; one transfer</text>
  <rect x="180" y="116" width="132" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.1" opacity="0.8"/>
  <text x="246" y="136" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">walk 12</text>
  <rect x="312" y="116" width="154" height="30" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="389" y="136" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">wait 14</text>
  <rect x="466" y="116" width="132" height="30" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <text x="532" y="136" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">ride 14</text>
  <text x="610" y="136" font-size="10" font-weight="700" fill="currentColor">= 71</text>
  <rect x="180" y="170" width="418" height="1.4" fill="currentColor" opacity="0.4"/>
  <text x="180" y="192" font-size="9.5" font-weight="700" fill="currentColor">weights applied</text>
  <rect x="180" y="202" width="132" height="24" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.8"/>
  <text x="246" y="219" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">walk &#215; 1.7</text>
  <rect x="320" y="202" width="132" height="24" rx="4" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1" opacity="0.85"/>
  <text x="386" y="219" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">wait &#215; 2.0</text>
  <rect x="460" y="202" width="132" height="24" rx="4" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1" opacity="0.7"/>
  <text x="526" y="219" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">ride &#215; 1.0</text>
  <rect x="180" y="234" width="132" height="24" rx="4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.7"/>
  <text x="246" y="251" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">transfer + 5</text>
  <text x="350" y="282" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Journey B is the peripheral itinerary, and unweighted minutes make it look like A</text>
</svg>

## Prerequisites

- A router that reports leg composition, not only total duration — most modern GTFS routers do
- Leg weights chosen for the population being modelled, with a source
- `python` 3.11, `pandas` 2.2.2, `numpy` 1.26.4
- The unweighted matrix from [Building GTFS Travel-Time Matrices for Clinic Access](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/building-gtfs-travel-time-matrices-for-clinic-access/)

Leg composition varies systematically with where a journey starts, which is why weighting is not a uniform inflation:

<svg viewBox="0 0 700 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Average journey composition for three origin types. An urban core journey is 5 minutes walking, 3 waiting and 22 riding, with no transfers. A suburban journey is 11 walki" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Leg Composition by Origin Type</title>
  <desc>Average journey composition for three origin types. An urban core journey is 5 minutes walking, 3 waiting and 22 riding, with no transfers. A suburban journey is 11 walking, 9 waiting and 26 riding, with 0.6 transfers on average. A peripheral journey is 18 walking, 17 waiting and 31 riding, with 1.4 transfers. The out-of-vehicle share rises from a quarter to more than half, so weighting hits peripheral journeys hardest.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Out-of-vehicle time rises from a quarter to over half</text>
  <text x="16" y="80" font-size="10" font-weight="700" fill="currentColor">Urban core</text>
  <rect x="150" y="58" width="50" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.8"/><text x="175" y="78" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">5</text>
  <rect x="200" y="58" width="30" height="30" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1" opacity="0.85"/><text x="215" y="78" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">3</text>
  <rect x="230" y="58" width="220" height="30" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="340" y="78" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">ride 22</text>
  <text x="466" y="78" font-size="9.5" font-weight="700" fill="currentColor">27% out of vehicle</text>
  <text x="16" y="140" font-size="10" font-weight="700" fill="currentColor">Suburban</text>
  <rect x="150" y="118" width="110" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.8"/><text x="205" y="138" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">walk 11</text>
  <rect x="260" y="118" width="90" height="30" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1" opacity="0.85"/><text x="305" y="138" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">wait 9</text>
  <rect x="350" y="118" width="260" height="30" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="480" y="138" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">ride 26</text>
  <text x="664" y="138" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.9">43%</text>
  <text x="16" y="200" font-size="10" font-weight="700" fill="currentColor">Peripheral</text>
  <rect x="150" y="178" width="180" height="30" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.8"/><text x="240" y="198" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">walk 18</text>
  <rect x="330" y="178" width="170" height="30" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1" opacity="0.85"/><text x="415" y="198" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">wait 17</text>
  <rect x="500" y="178" width="130" height="30" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="565" y="198" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">ride 31</text>
  <text x="660" y="198" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.9">53%</text>
  <text x="350" y="228" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Weighting therefore penalises peripheral journeys most, which is the point</text>
</svg>

## Step-by-Step Solution

```python
# Weight journey legs and measure how the access threshold set changes.
# Pinned: pandas==2.2.2, numpy==1.26.4
import logging
import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("transit.legs")

# Defaults from general-population travel-behaviour literature. They are a
# starting point for a working-age urban population and are NOT appropriate for
# an elderly or mobility-limited cohort without adjustment.
DEFAULT_WEIGHTS = {"walk": 1.7, "wait": 2.0, "ride": 1.0, "transfer_min": 5.0}


def weighted_cost(legs: pd.DataFrame, weights: dict = None) -> pd.Series:
    """Generalised journey cost in weighted minutes.

    `legs` has columns walk_min, wait_min, ride_min, n_transfers per itinerary.
    The result is a COST, not a duration; the column name must say so."""
    w = {**DEFAULT_WEIGHTS, **(weights or {})}
    required = {"walk_min", "wait_min", "ride_min", "n_transfers"}
    missing = required - set(legs.columns)
    if missing:
        raise ValueError(f"leg composition missing {sorted(missing)}; a router that "
                         "reports only total duration cannot support leg weighting")
    cost = (w["walk"] * legs["walk_min"]
            + w["wait"] * legs["wait_min"]
            + w["ride"] * legs["ride_min"]
            + w["transfer_min"] * legs["n_transfers"])
    log.info("weighted cost: median %.1f vs clock median %.1f (inflation %.2fx)",
             float(cost.median()),
             float((legs["walk_min"] + legs["wait_min"] + legs["ride_min"]).median()),
             float(cost.median() / max(
                 (legs["walk_min"] + legs["wait_min"] + legs["ride_min"]).median(), 1e-9)))
    return cost.rename("weighted_cost_min")


def threshold_shift(legs: pd.DataFrame, threshold: float = 45.0,
                    weights: dict = None) -> dict:
    """Which origins fall inside the threshold before and after weighting."""
    clock = legs["walk_min"] + legs["wait_min"] + legs["ride_min"]
    cost = weighted_cost(legs, weights)
    inside_clock = set(legs.loc[clock <= threshold, "from_id"])
    inside_cost = set(legs.loc[cost <= threshold, "from_id"])
    lost = inside_clock - inside_cost
    log.info("threshold %.0f: %d origins inside on clock time, %d on weighted cost, "
             "%d lost", threshold, len(inside_clock), len(inside_cost), len(lost))
    return {"inside_clock": inside_clock, "inside_cost": inside_cost, "lost": lost}


def sensitivity_grid(legs: pd.DataFrame, threshold: float = 45.0,
                     wait_range=(1.5, 2.0, 2.5), walk_range=(1.5, 1.7, 2.0)) -> pd.DataFrame:
    """How many origins qualify across plausible weight choices.

    Publishing this grid is what prevents a reader treating one weight set as
    fact; the range across it is the honest uncertainty in the access figure."""
    rows = []
    for wait in wait_range:
        for walk in walk_range:
            res = threshold_shift(legs, threshold, {"wait": wait, "walk": walk})
            rows.append({"wait": wait, "walk": walk, "n_inside": len(res["inside_cost"])})
    out = pd.DataFrame(rows).pivot(index="wait", columns="walk", values="n_inside")
    log.info("origins inside the threshold across the weight grid:\n%s", out.to_string())
    return out
```

The sensitivity grid is the deliverable, not the single weighted number. Leg weights are estimates with real uncertainty, and a map produced from one parameter set presents that uncertainty as precision.

## Validation & Edge Cases

**1. Confirm the legs sum to the reported duration.** A router that reports walk, wait and ride separately should have them sum to the total; a discrepancy means an unmodelled leg — often an initial wait or a fare-gate allowance — is being dropped:

```text
INFO weighted cost: median 63.4 vs clock median 41.2 (inflation 1.54x)
INFO threshold 45: 612 origins inside on clock time, 388 on weighted cost, 224 lost
INFO origins inside the threshold across the weight grid:
walk    1.5  1.7  2.0
wait
1.5     441  424  402
2.0     404  388  366
2.5     371  356  334
```

**2. Check whether the lost origins are systematically located.** If the 224 origins that drop out under weighting are concentrated in one part of the county, weighting has revealed a structural difference in journey quality rather than adding uniform inflation. Map the lost set.

**3. Adjust the walk weight for the modelled population.** A clinic serving predominantly elderly patients should use a slower walk speed and a higher walk weight, and the difference is large enough to change the conclusion. State the population assumption alongside the weights.

**4. Do not compare weighted transit cost against unweighted drive time.** The comparison is meaningless: either weight both or neither. Where a comparison is required, use unweighted clock time for both and report the leg composition separately.

**5. Keep the unweighted matrix.** Weighting is a transformation of a stored quantity, and keeping the unweighted values means a later analysis with different weights costs nothing.

**6. Treat the first wait differently from a transfer wait.** A rider departing from home can time
their departure to the timetable, so the initial wait is partly discretionary; a transfer wait is
imposed. Many implementations apply the same weight to both, which overstates the burden of the
first leg on high-frequency services and understates the difference between a direct route and a
connecting one. Where the router exposes them separately, weight the initial wait at roughly half
the transfer wait and say so.

**7. Sanity-check the inflation factor.** The ratio of weighted cost to clock time should typically
fall between about 1.3 and 1.8 for an urban network. A ratio below 1.2 usually means walk and wait
legs are being under-reported by the router; above 2.0 usually means a transfer penalty has been
applied twice, once as a fixed cost and again inside the wait.

**8. Keep the weights out of the matrix.** Store legs, apply weights at analysis time. Baking a
weighting into a stored matrix makes it unusable for any other population.

**9. Check the weighting against any local travel survey.** Where a metropolitan planning
organisation has estimated local values of time, those are better evidence than published national
ranges and using them is easy to justify to a reviewer.

Different populations experience the same journey differently, and a single weight set applied to all of them understates the burden on the group most likely to need the service:

<svg viewBox="0 0 660 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Walk-time weights appropriate to four populations. A working-age adult is 1.5, a parent with a young child 1.8, an adult over seventy-five 2.4, and a person with a mobili" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Walk Weight by Population</title>
  <desc>Walk-time weights appropriate to four populations. A working-age adult is 1.5, a parent with a young child 1.8, an adult over seventy-five 2.4, and a person with a mobility impairment 3.1. Applying the general-population value to a clinic serving predominantly older patients understates the walk burden by roughly a factor of one and a half.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The general-population weight is wrong for most clinics</text>
  <text x="16" y="69" font-size="10" font-weight="700" fill="currentColor">Working-age adult</text>
  <rect x="240" y="52" width="165" height="26" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="413" y="69" font-size="10" font-weight="700" fill="currentColor">1.5&#215;</text>
  <text x="16" y="111" font-size="10" font-weight="700" fill="currentColor">Parent with a child</text>
  <rect x="240" y="94" width="198" height="26" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="446" y="111" font-size="10" font-weight="700" fill="currentColor">1.8&#215;</text>
  <text x="16" y="153" font-size="10" font-weight="700" fill="currentColor">Adult 75 and over</text>
  <rect x="240" y="136" width="264" height="26" rx="3" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.4" opacity="0.85"/>
  <text x="512" y="153" font-size="10" font-weight="700" fill="currentColor">2.4&#215;</text>
  <text x="16" y="195" font-size="10" font-weight="700" fill="currentColor">Mobility impairment</text>
  <rect x="240" y="178" width="341" height="26" rx="3" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.4" opacity="0.85"/>
  <text x="589" y="195" font-size="10" font-weight="700" fill="currentColor">3.1&#215;</text>
  <rect x="239" y="46" width="1.6" height="172" fill="currentColor" opacity="0.55"/>
  <text x="330" y="230" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">State the population the weights were chosen for, next to the weights</text>
</svg>

## Compliance Notes

- **Name the column so it cannot be misread.** `weighted_cost_min` rather than `travel_time_min`, with the weights recorded in the metadata.
- **Publish the weight set and its source** with any figure derived from it, and publish the sensitivity grid alongside.
- **State the population the weights were chosen for**, since a general-population parameter set applied to an elderly cohort understates the burden.
- **Never present weighted minutes as a journey duration** in public-facing material, where it will be checked against a timetable.

## Related Topics

- [Public Transit Accessibility Modeling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/) — the parent guide, covering departure windows and reachability.
- [Building GTFS Travel-Time Matrices for Clinic Access](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/building-gtfs-travel-time-matrices-for-clinic-access/) — where the leg composition this guide weights is produced.
- [Choosing Distance Decay Functions for 2SFCA](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/choosing-distance-decay-functions-for-2sfca/) — the analogous parameter choice one step downstream.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Combine walk and transit legs into a realistic access cost",
  "description": "Weight the walk, wait, ride and transfer components of a transit itinerary using behavioural parameters, measure how the access threshold set changes, and publish the weight sensitivity.",
  "step": [
    { "@type": "HowToStep", "name": "Obtain leg composition from the router", "text": "Use a router that reports walk, wait, ride and transfer counts separately, and confirm the legs sum to the reported total duration." },
    { "@type": "HowToStep", "name": "Choose weights for the modelled population", "text": "Select walk, wait and transfer weights appropriate to the cohort being served, adjusting for elderly or mobility-limited populations rather than using general defaults." },
    { "@type": "HowToStep", "name": "Compute generalised cost", "text": "Combine the weighted legs into a cost in weighted minutes, naming the resulting column so it cannot be mistaken for a clock duration." },
    { "@type": "HowToStep", "name": "Measure the threshold shift", "text": "Compare which origins fall inside the access threshold on clock time and on weighted cost, and map the origins that drop out." },
    { "@type": "HowToStep", "name": "Publish a weight sensitivity grid", "text": "Recompute the qualifying origin count across plausible walk and wait weights and publish the grid, so the map's dependence on the parameters is visible." }
  ]
}
</script>
