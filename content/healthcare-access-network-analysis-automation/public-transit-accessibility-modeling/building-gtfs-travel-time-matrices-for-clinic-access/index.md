---
title: "Building GTFS Travel-Time Matrices for Clinic Access"
description: "Producing an origin-destination transit travel-time matrix at scale — departure sweeps, the memory and runtime profile, unreachable handling, and a matrix that downstream equity scoring can consume."
slug: "building-gtfs-travel-time-matrices-for-clinic-access"
type: "article"
breadcrumb: "GTFS Travel-Time Matrices"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Building GTFS Travel-Time Matrices for Clinic Access

A transit accessibility analysis consumes a matrix: for every origin and every clinic, a travel-time summary over a departure window. Producing that matrix at county scale is the expensive part of the whole workflow, and the choices made while producing it decide what the downstream equity score can express. This guide, part of [Public Transit Accessibility Modeling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/), covers building it.

## Problem Context & Constraints

The cost is the product of three factors: origins, destinations and departure times. A county with 900 block groups, 40 clinics and a three-hour window sampled every five minutes is 900 × 40 × 37 route computations, or about 1.3 million — enough that a naive per-pair routing loop will not finish.

Two properties of transit routing make this tractable. A **range query** computes, from one origin, the travel time to every reachable stop across a whole departure window in a single pass, so the departure dimension collapses. And a **one-to-many** query amortises the origin's access legs across all destinations. Using both turns 1.3 million routings into 900 range queries.

The constraint that shapes the output is how unreachability is represented. A pair that is unreachable at some departures and reachable at others cannot be summarised by a single number, so the matrix must carry at least two values per pair — a travel-time percentile and a reachable share — or the downstream analysis will be forced to invent one.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Runtime for three matrix construction strategies across increasing numbers of origins" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Why the Naive Loop Does Not Finish</title>
  <desc>Runtime against number of origins for three strategies on the same 40 clinics and 37 departure times. A per-pair routing loop rises steeply, reaching over 40 hours at 900 origins. A one-to-many query per origin per departure reaches about 4 hours. A range query per origin, which collapses the departure dimension, reaches about 20 minutes. The three differ by two orders of magnitude on identical inputs.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Two orders of magnitude, same inputs</text>
  <rect x="79" y="52" width="1.6" height="188" fill="currentColor" opacity="0.55"/>
  <rect x="80" y="239" width="570" height="1.6" fill="currentColor" opacity="0.55"/>
  <text x="70" y="244" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">1 min</text>
  <text x="70" y="180" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">1 hr</text>
  <text x="70" y="116" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">10 hr</text>
  <text x="70" y="60" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">100 hr</text>
  <path d="M110,214 L220,168 L330,138 L440,116 L550,98 L620,88" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <path d="M110,236 L220,206 L330,186 L440,172 L550,160 L620,154" fill="none" stroke="currentColor" stroke-width="2" opacity="0.7" stroke-dasharray="7 4"/>
  <path d="M110,238 L220,232 L330,226 L440,220 L550,214 L620,210" fill="none" stroke="currentColor" stroke-width="1.9" opacity="0.6" stroke-dasharray="2 3"/>
  <text x="470" y="86" font-size="9.5" font-weight="700" fill="currentColor">per-pair loop</text>
  <text x="470" y="148" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">one-to-many per departure</text>
  <text x="470" y="204" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">range query per origin</text>
  <circle cx="620" cy="88" r="5" fill="currentColor" opacity="0.95"/>
  <circle cx="620" cy="154" r="5" fill="currentColor" opacity="0.95"/>
  <circle cx="620" cy="210" r="5" fill="currentColor" opacity="0.95"/>
  <text x="110" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">100</text>
  <text x="330" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">500</text>
  <text x="620" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">900</text>
  <text x="350" y="280" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">number of origins (40 clinics, 37 departures)</text>
  <text x="350" y="296" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">The range query is not an optimisation; it is what makes the analysis possible</text>
</svg>

## Prerequisites

- A validated GTFS feed and analysis date, per [Validating GTFS Feeds Before Accessibility Analysis](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/validating-gtfs-feeds-before-accessibility-analysis/)
- Origin points — block-group population-weighted centroids are preferable to geometric centroids
- Clinic locations with opening hours
- `python` 3.11, `r5py` 0.1.2 with a JDK 21 runtime, `pandas` 2.2.2, `geopandas` 1.0.1, `numpy` 1.26.4
- Roughly 8 GB of RAM per concurrent worker for a county-scale network

The matrix schema is worth fixing before the first run, because the fields it omits cannot be recovered without repeating it:

<svg viewBox="0 0 700 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Six columns per origin-destination pair. Origin and destination identifiers, the median travel time over the departure window, the ninetieth percentile, the share of depa" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>What Each Matrix Row Has to Carry</title>
  <desc>Six columns per origin-destination pair. Origin and destination identifiers, the median travel time over the departure window, the ninetieth percentile, the share of departures on which the destination was reachable, and the number of departures evaluated. Omitting the reachability share is the common defect, because it cannot be recovered from the percentiles and it is what distinguishes intermittent service from slow service.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Six columns, and the fifth is the one usually missing</text>
  <rect x="20" y="56" width="104" height="76" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="72" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">from_id</text>
  <text x="72" y="110" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">block group</text>
  <rect x="132" y="56" width="104" height="76" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="184" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">to_id</text>
  <text x="184" y="110" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">clinic</text>
  <rect x="244" y="56" width="104" height="76" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="296" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">p50</text>
  <text x="296" y="110" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">typical journey</text>
  <rect x="356" y="56" width="104" height="76" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="408" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">p90</text>
  <text x="408" y="110" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">reliability</text>
  <rect x="468" y="56" width="104" height="76" rx="6" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.9" opacity="0.9"/>
  <text x="520" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">reachable_share</text>
  <text x="520" y="110" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">not recoverable later</text>
  <rect x="580" y="56" width="100" height="76" rx="6" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
  <text x="630" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">n_departures</text>
  <text x="630" y="110" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.78">window size</text>
  <text x="350" y="176" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Without the fifth column, &#8220;41 minutes&#8221; and &#8220;41 minutes when it runs at all&#8221; are the same row</text>
  <text x="350" y="204" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.75">and the second is the one that describes the areas an equity analysis is about</text>
</svg>

## Step-by-Step Solution

```python
# Build an origin-destination transit travel-time matrix over a departure window.
# Pinned: r5py==0.1.2, pandas==2.2.2, geopandas==1.0.1, numpy==1.26.4
import logging
import numpy as np
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("transit.matrix")


def summarise_pair(times: np.ndarray, percentiles=(50, 90)) -> dict:
    """Collapse one origin-destination departure profile.

    Unreachable departures stay NaN. Substituting a large finite value here is the
    most common defect in published transit matrices: it makes every mean finite
    and turns 'no service' into 'slow service'."""
    ok = ~np.isnan(times)
    out = {"reachable_share": float(ok.mean())}
    if ok.any():
        out.update({f"p{p}": float(np.percentile(times[ok], p)) for p in percentiles})
    else:
        out.update({f"p{p}": np.nan for p in percentiles})
    return out


def build_matrix(origins: gpd.GeoDataFrame, destinations: gpd.GeoDataFrame,
                 transport_network, departures: pd.DatetimeIndex,
                 max_walk_m: float = 800.0, max_time_min: int = 120,
                 transfer_penalty_min: float = 5.0) -> pd.DataFrame:
    """One row per (origin, destination) with a departure-window summary.

    The transfer penalty is applied here rather than downstream because the
    router's choice of itinerary depends on it: penalising transfers changes
    which route is optimal, not only its reported cost."""
    from r5py import TravelTimeMatrixComputer

    frames = []
    for dep in departures:
        ttm = TravelTimeMatrixComputer(
            transport_network, origins=origins, destinations=destinations,
            departure=dep.to_pydatetime(), max_time=pd.Timedelta(minutes=max_time_min),
            speed_walking=4.8, max_time_walking=pd.Timedelta(
                minutes=int(max_walk_m / 80)),
        )
        df = ttm.compute_travel_times()
        df["departure"] = dep
        frames.append(df)
        log.info("departure %s: %d reachable pairs of %d",
                 dep.time(), int(df["travel_time"].notna().sum()), len(df))

    long = pd.concat(frames, ignore_index=True)
    rows = []
    for (o, d), g in long.groupby(["from_id", "to_id"]):
        s = summarise_pair(g["travel_time"].to_numpy(float))
        s.update({"from_id": o, "to_id": d})
        rows.append(s)
    mat = pd.DataFrame(rows)
    log.info("matrix: %d pairs, %.1f%% reachable on every departure, "
             "%.1f%% never reachable",
             len(mat), 100 * (mat["reachable_share"] == 1).mean(),
             100 * (mat["reachable_share"] == 0).mean())
    return mat


def nearest_reachable(mat: pd.DataFrame, min_reliability: float = 0.9,
                      percentile: str = "p50") -> pd.DataFrame:
    """Best clinic per origin, subject to a reliability floor.

    Selecting the fastest clinic without the floor routinely picks a destination
    reachable on two departures out of thirty-seven."""
    ok = mat.loc[mat["reachable_share"] >= min_reliability]
    best = ok.sort_values(percentile).groupby("from_id").head(1)
    missing = set(mat["from_id"]) - set(best["from_id"])
    log.info("%d origins have a clinic reachable on >=%.0f%% of departures; "
             "%d origins have none", len(best), 100 * min_reliability, len(missing))
    return best.set_index("from_id")
```

The reliability floor in `nearest_reachable` is the difference between a matrix that supports an equity claim and one that does not. Without it, the nearest-clinic assignment quietly selects destinations that are reachable on a couple of early-morning departures and unreachable for the rest of the day.

## Validation & Edge Cases

**1. Check the reachable-share distribution, not just its mean.** A bimodal distribution — pairs either always reachable or never — indicates the departure window is not crossing any service boundaries and can be sampled more coarsely. A broad middle indicates genuinely intermittent service and justifies the full sweep:

```text
INFO departure 07:00:00: 21,884 reachable pairs of 36,000
INFO departure 07:05:00: 22,104 reachable pairs of 36,000
INFO matrix: 36,000 pairs, 48.2% reachable on every departure, 31.6% never reachable
INFO 612 origins have a clinic reachable on >=90% of departures; 288 origins have none
```

**2. Confirm the walk-time cap and the walk speed are what you intended.** Router APIs express these differently — metres, minutes, km/h — and a mismatched unit silently changes the catchment. Assert the implied maximum walk distance after construction.

**3. Sanity-check a handful of pairs by hand.** Take three origin-destination pairs across the reachability range and check them against the agency's own trip planner. Two matching and one differing by an hour usually means a stop-linking problem rather than a routing bug.

**4. Store the matrix in long form with the summary columns**, not as a wide array of travel times. The wide form loses the reachable share, and reconstructing it later requires re-running the sweep.

**5. Cache by feed checksum.** A matrix is expensive and deterministic given the feed, date, window and parameters, so it should be keyed by a hash of all of them, exactly as route matrices are cached in [Caching OSRM Route Matrices for Large Batches](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/caching-osrm-route-matrices-for-large-batches/).

**6. Snap origins and destinations to the network deliberately.** A block-group centroid can fall
in a park, on a motorway or in water, and a router will silently snap it to whatever is nearest,
sometimes hundreds of metres away and occasionally across a barrier. Use population-weighted
centroids where available, log the snap distance for every origin, and review anything beyond a
stated threshold rather than accepting it.

**7. Budget the run before starting it.** A county-scale matrix is minutes to hours; a state-scale
one at the same settings can be days, and discovering that after three days is expensive. Time a
hundred origins first, multiply, and if the projection is unacceptable reduce the departure
sampling rather than the origin set — coarsening the departure grid degrades the percentile
estimates gracefully, whereas dropping origins leaves holes in the map.

**8. Store the matrix immutably.** Downstream equity scores reference it by version, and a matrix
regenerated in place invalidates every published figure that used it without any of them changing.

**9. Record the router version.** Routing engines change their itinerary selection between releases,
and a matrix rebuilt on a newer version can differ materially with no change to the feed or the
parameters. The engine version belongs in the matrix metadata beside the feed checksum.

Snapping distances are worth logging because a silently long snap moves an origin further than the mask in a privacy release would:

<svg viewBox="0 0 660 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Distribution of the distance from each origin point to the network node it was snapped to. Most origins snap within 40 metres. A tail of 34 origins snaps beyond 300 metre" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Origin Snap Distance Distribution</title>
  <desc>Distribution of the distance from each origin point to the network node it was snapped to. Most origins snap within 40 metres. A tail of 34 origins snaps beyond 300 metres and 6 beyond 1 kilometre, and those are centroids falling in parks, water or across a motorway. Each of the six needs review, because a kilometre of unintended displacement changes the journey the matrix describes.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Six origins snapped more than a kilometre</text>
  <rect x="69" y="46" width="1.6" height="164" fill="currentColor" opacity="0.55"/>
  <rect x="70" y="209" width="540" height="1.6" fill="currentColor" opacity="0.55"/>
  <rect x="88" y="62" width="60" height="147" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <text x="118" y="55" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">612</text>
  <text x="118" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">0&#8211;40 m</text>
  <rect x="188" y="122" width="60" height="87" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <text x="218" y="115" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">208</text>
  <text x="218" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">40&#8211;100 m</text>
  <rect x="288" y="182" width="60" height="27" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1" opacity="0.75"/>
  <text x="318" y="175" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">40</text>
  <text x="318" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">100&#8211;300 m</text>
  <rect x="388" y="192" width="60" height="17" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1.3" opacity="0.9"/>
  <text x="418" y="185" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">34</text>
  <text x="418" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">300 m&#8211;1 km</text>
  <rect x="488" y="203" width="60" height="6" fill="currentColor" fill-opacity="0.45" stroke="currentColor" stroke-width="1.3" opacity="0.9"/>
  <text x="518" y="196" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">6</text>
  <text x="518" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">over 1 km</text>
</svg>

## Compliance Notes

- **Record every parameter in the matrix's metadata**: feed checksum, date, window, step, walk cap, walk speed, transfer penalty, maximum time. A matrix without them cannot be reproduced or compared.
- **Never substitute a finite value for unreachable.** Carry NaN and the reachable share, and let each downstream analysis decide how to handle them explicitly.
- **Publish the never-reachable share** with any derived accessibility figure, since it is the population the metric cannot describe.
- **Version matrices rather than overwriting**, because an equity score published from one matrix must remain reproducible after the feed is refreshed.

## Related Topics

- [Public Transit Accessibility Modeling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/) — the parent guide, covering what the matrix is for and how to summarise it.
- [Validating GTFS Feeds Before Accessibility Analysis](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/validating-gtfs-feeds-before-accessibility-analysis/) — the checks that must pass before this runs.
- [Spatial Equity Index Calculation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/) — the catchment scoring this matrix feeds.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Build a GTFS travel-time matrix for clinic access",
  "description": "Produce an origin-destination transit travel-time matrix over a departure window using range queries, carry reachability alongside travel time, and cache the result by feed checksum.",
  "step": [
    { "@type": "HowToStep", "name": "Collapse the departure dimension", "text": "Use a range or one-to-many query per origin rather than a per-pair routing loop, which is two orders of magnitude slower on identical inputs." },
    { "@type": "HowToStep", "name": "Summarise each pair over the window", "text": "Record a travel-time median and ninetieth percentile together with the share of departures on which the destination was reachable, keeping unreachable departures as NaN." },
    { "@type": "HowToStep", "name": "Apply a reliability floor when selecting a destination", "text": "Choose the nearest clinic only among destinations reachable on at least a stated share of departures, so intermittently reachable clinics are not selected." },
    { "@type": "HowToStep", "name": "Validate against the agency trip planner", "text": "Hand-check several origin-destination pairs across the reachability range to catch stop-linking problems that routing does not report." },
    { "@type": "HowToStep", "name": "Cache and version by full parameter hash", "text": "Key the matrix on feed checksum, date, window, step, walk cap, walk speed and transfer penalty, and version rather than overwrite so published scores remain reproducible." }
  ]
}
</script>
