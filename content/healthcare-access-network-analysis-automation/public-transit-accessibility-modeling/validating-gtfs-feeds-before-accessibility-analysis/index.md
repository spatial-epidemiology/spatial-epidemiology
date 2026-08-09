---
title: "Validating GTFS Feeds Before Accessibility Analysis"
description: "The checks that catch an expired, incomplete or atypical GTFS feed before it produces a plausible-looking accessibility map built on no service at all."
slug: "validating-gtfs-feeds-before-accessibility-analysis"
type: "article"
breadcrumb: "Validating GTFS Feeds"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Validating GTFS Feeds Before Accessibility Analysis

A GTFS feed that has expired, that covers only part of the study area, or whose analysis date falls on an atypical service day will not raise an error. It will produce an accessibility map, and the map will be wrong in a direction that is hard to notice. This guide, part of [Public Transit Accessibility Modeling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/), sets out the checks to run before any routing.

## Problem Context & Constraints

GTFS is a zip of CSV files with a specification that is widely followed and loosely enforced. Structural validity — the files parse, the identifiers resolve — is necessary and nowhere near sufficient. Four failures pass every structural validator and destroy an analysis.

**Expiry.** `calendar.txt` states a service period. Routing on a date outside it returns no trips, and most routing engines report that as "unreachable" rather than as an error. The resulting map is uniformly empty and looks like a transit desert.

**Calendar exceptions.** `calendar_dates.txt` adds and removes service on specific dates. Many agencies remove most service on public holidays and during school breaks, so an analysis date chosen for convenience can describe a service level nobody experiences on a normal weekday.

**Partial coverage.** A feed may cover a city and not its county, so origins in the rural portion have no service by construction. Without a coverage check this reads as a genuine finding about rural access.

**Frequency collapse.** A route can exist, be structurally valid, and run twice a day. Any binary "served by transit" indicator built without a frequency check will treat it identically to a ten-minute service.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Four GTFS validation failures that pass a structural validator, with the misleading result each one produces" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Four Failures That Pass Structural Validation</title>
  <desc>Four failure modes paired with the wrong conclusion each produces. An expired feed yields no trips and reads as a total transit desert. A calendar exception on the analysis date yields holiday service and reads as a fifty percent service cut. Partial spatial coverage yields no service in the uncovered portion and reads as a rural access gap. A route running twice a day is structurally identical to a frequent one and reads as adequate service. All four parse cleanly.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">All four parse cleanly and all four produce a wrong map</text>
  <text x="220" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">what is wrong</text>
  <text x="520" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">what you would conclude</text>
  <text x="16" y="94" font-size="10" font-weight="700" fill="currentColor">Expired feed</text>
  <rect x="130" y="72" width="180" height="38" rx="5" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="220" y="96" text-anchor="middle" font-size="9.5" fill="currentColor">no trips on the date</text>
  <rect x="400" y="72" width="240" height="38" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="5 3" opacity="0.65"/>
  <text x="520" y="96" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">&#8220;the county has no transit&#8221;</text>
  <text x="16" y="150" font-size="10" font-weight="700" fill="currentColor">Holiday exception</text>
  <rect x="130" y="128" width="180" height="38" rx="5" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="220" y="152" text-anchor="middle" font-size="9.5" fill="currentColor">Sunday service on a Tuesday</text>
  <rect x="400" y="128" width="240" height="38" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="5 3" opacity="0.65"/>
  <text x="520" y="152" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">&#8220;service was cut by half&#8221;</text>
  <text x="16" y="206" font-size="10" font-weight="700" fill="currentColor">Partial coverage</text>
  <rect x="130" y="184" width="180" height="38" rx="5" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="220" y="208" text-anchor="middle" font-size="9.5" fill="currentColor">city feed, county study area</text>
  <rect x="400" y="184" width="240" height="38" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="5 3" opacity="0.65"/>
  <text x="520" y="208" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">&#8220;a stark rural access gap&#8221;</text>
  <text x="16" y="262" font-size="10" font-weight="700" fill="currentColor">Twice-daily route</text>
  <rect x="130" y="240" width="180" height="38" rx="5" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="220" y="264" text-anchor="middle" font-size="9.5" fill="currentColor">valid, but 2 trips a day</text>
  <rect x="400" y="240" width="240" height="38" rx="5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="5 3" opacity="0.65"/>
  <text x="520" y="264" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">&#8220;this area is served&#8221;</text>
</svg>

## Prerequisites

- The GTFS zip and the study-area boundary
- `python` 3.11, `gtfs-kit` 10.1.1, `pandas` 2.2.2, `geopandas` 1.0.1
- A stated analysis date, chosen deliberately rather than defaulted to today

The checks run in a fixed order because each one makes the next interpretable:

<svg viewBox="0 0 700 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Four checks in sequence. First, does the feed have any trips on the analysis date, which fails loudly if not. Second, is that date typical compared with sampled dates on " style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Validation Order</title>
  <desc>Four checks in sequence. First, does the feed have any trips on the analysis date, which fails loudly if not. Second, is that date typical compared with sampled dates on the same weekday. Third, does the feed cover the study area, measured by population within walking distance of a stop. Fourth, how frequent are the routes in the departure window. Running them out of order produces coverage and frequency figures for a date that has no service.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Order matters: each check makes the next meaningful</text>
  <rect x="20" y="56" width="156" height="120" rx="8" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="98" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">1 &#183; any trips?</text>
  <text x="98" y="108" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.82">raises with the</text>
  <text x="98" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.82">service window</text>
  <text x="98" y="152" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">catches expiry</text>
  <rect x="192" y="56" width="156" height="120" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="270" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">2 &#183; typical day?</text>
  <text x="270" y="108" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.82">against sampled</text>
  <text x="270" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.82">same weekdays</text>
  <text x="270" y="152" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">catches holidays</text>
  <rect x="364" y="56" width="156" height="120" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="442" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">3 &#183; coverage?</text>
  <text x="442" y="108" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.82">population within</text>
  <text x="442" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.82">walking distance</text>
  <text x="442" y="152" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">catches partial feeds</text>
  <rect x="536" y="56" width="144" height="120" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="608" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">4 &#183; frequency?</text>
  <text x="608" y="108" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.82">trips per route in</text>
  <text x="608" y="124" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.82">the window</text>
  <text x="608" y="152" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">catches lifeline routes</text>
  <text x="350" y="216" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Run 3 and 4 first and you get precise figures for a date with no service at all</text>
</svg>

## Step-by-Step Solution

```python
# Pre-routing GTFS validation: service on the date, coverage, and frequency.
# Pinned: gtfs-kit==10.1.1, pandas==2.2.2, geopandas==1.0.1
import logging
import pandas as pd
import geopandas as gpd
import gtfs_kit as gk

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("transit.gtfs")


def assert_service_on_date(feed, date: str) -> pd.DataFrame:
    """Trips actually running on `date`. Raises rather than returning empty.

    The raise is the point: an empty trip set is the failure this whole check
    exists to catch, and returning it silently is what produces the empty map."""
    trips = feed.get_trips(date=date)
    if trips.empty:
        window = (feed.calendar[["start_date", "end_date"]].agg(["min", "max"]).to_dict()
                  if feed.calendar is not None else "no calendar.txt")
        raise ValueError(f"no trips on {date}; feed service window is {window}")
    log.info("%s: %d trips across %d routes", date, len(trips), trips["route_id"].nunique())
    return trips


def compare_to_typical_weekday(feed, date: str, sample_dates: list[str]) -> dict:
    """Is the analysis date typical? Compares trip counts against sampled dates.

    A date with under 80% of the median trip count is a reduced-service day and
    should be replaced rather than explained in a footnote."""
    n = len(feed.get_trips(date=date))
    others = pd.Series({d: len(feed.get_trips(date=d)) for d in sample_dates})
    med = float(others.median())
    ratio = n / med if med else float("nan")
    log.info("trips on %s: %d, median of sample: %.0f, ratio %.2f", date, n, med, ratio)
    if ratio < 0.8:
        log.warning("analysis date has reduced service (%.0f%% of typical)", 100 * ratio)
    return {"date": date, "trips": n, "median_sample": med, "ratio": float(ratio)}


def coverage_check(feed, study_area: gpd.GeoDataFrame, buffer_m: float = 800.0) -> dict:
    """Share of the study area within walking distance of any stop.

    A low share is a real finding OR a partial feed; the two are distinguished by
    checking whether another agency operates in the uncovered portion."""
    stops = gk.stops.geometrize_stops(feed.stops).to_crs(study_area.crs)
    served = stops.buffer(buffer_m).union_all()
    area_total = float(study_area.union_all().area)
    area_served = float(study_area.union_all().intersection(served).area)
    share = area_served / area_total if area_total else 0.0
    log.info("%.1f%% of the study area lies within %.0f m of a stop", 100 * share, buffer_m)
    return {"share_within_walk": share, "n_stops": len(stops)}


def frequency_profile(feed, date: str, window=("07:00:00", "10:00:00")) -> pd.DataFrame:
    """Trips per route in the departure window, so infrequent routes are visible."""
    trips = assert_service_on_date(feed, date)
    st = feed.stop_times.merge(trips[["trip_id", "route_id"]], on="trip_id")
    st = st[st["departure_time"].between(*window)]
    prof = (st.groupby("route_id")["trip_id"].nunique()
              .rename("trips_in_window").sort_values().to_frame())
    thin = prof[prof["trips_in_window"] <= 2]
    log.info("%d of %d routes make 2 or fewer trips in the window", len(thin), len(prof))
    return prof
```

Running `assert_service_on_date` as the first line of any transit pipeline removes the most damaging failure entirely, because the error message names the feed's actual service window and the fix is immediate.

## Validation & Edge Cases

**1. Sample several comparison dates from the same weekday.** A single comparison can itself land on an atypical day. Take four or five same-weekday dates spread across the service period:

```text
INFO 2026-04-14: 3,182 trips across 41 routes
INFO trips on 2026-04-14: 3182, median of sample: 3204, ratio 0.99
INFO 62.4% of the study area lies within 800 m of a stop
INFO 9 of 41 routes make 2 or fewer trips in the window
ERROR no trips on 2026-07-04; feed service window is {'start_date': {'min': 20260105}, 'end_date': {'max': 20260619}}
```

**2. Check coverage against population, not area.** Sixty-two percent of *area* within walking distance may be ninety-four percent of *population*, or the reverse. The population-weighted figure is the one that matters and the area figure alone can mislead in either direction.

**3. Investigate the thin routes before excluding them.** A route with two trips in the morning window may be a school service, a demand-responsive route recorded as fixed, or a genuine lifeline connection. Each calls for different handling, and dropping them all is as wrong as treating them as frequent service.

**4. Re-validate on every feed refresh.** Agencies publish new feeds frequently, and a refresh can change stop identifiers, split routes, or shift the service window. Treat a feed update as a new input requiring the full check.

**5. Merge before validating, when several agencies are involved.** Validating each feed separately misses collisions between them — duplicated stops at shared interchanges and identical route identifiers from different agencies both produce silent routing errors.

**6. Check stop-to-stop consistency, not only file structure.** Feeds occasionally carry stops with
identical names at materially different coordinates, or a parent station whose children sit
kilometres away. Both route correctly and both produce access results that cannot be reproduced on
the ground. A quick pass comparing stop coordinates against the shapes of the routes serving them
catches most of these.

**7. Confirm the feed's coordinate reference.** GTFS specifies WGS84 and the great majority of feeds
comply, but a feed produced by exporting from a projected system without reprojecting will place
every stop somewhere in the Gulf of Guinea or a few hundred metres off. Assert that all stop
coordinates fall inside the study area's bounding box, expanded generously, before routing.

**8. Keep the validated feed, not a link to it.** Agencies overwrite their published feed in place,
so a URL is not a citation. Archive the exact zip that was validated alongside the analysis, keyed
by its checksum.

Area coverage and population coverage can point in opposite directions, and the second is the one that matters:

<svg viewBox="0 0 660 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Coverage of the study area within walking distance of a transit stop, measured two ways, for three counties. In the urban county 38 percent of area but 94 percent of popu" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Area Coverage Against Population Coverage</title>
  <desc>Coverage of the study area within walking distance of a transit stop, measured two ways, for three counties. In the urban county 38 percent of area but 94 percent of population is covered. In the mixed county 24 percent of area and 71 percent of population. In the rural county 6 percent of area and 22 percent of population. Reporting area coverage alone would suggest the urban county was poorly served.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Area coverage understates urban service and overstates rural</text>
  <rect x="366" y="42" width="14" height="10" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="386" y="51" font-size="9.5" fill="currentColor" opacity="0.8">area</text>
  <rect x="446" y="42" width="14" height="10" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1" opacity="0.85"/><text x="466" y="51" font-size="9.5" fill="currentColor" opacity="0.8">population</text>
  <rect x="149" y="62" width="1.6" height="150" fill="currentColor" opacity="0.55"/>
  <text x="16" y="86" font-size="10" font-weight="700" fill="currentColor">Urban county</text>
  <rect x="150" y="68" width="171" height="20" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="329" y="84" font-size="9" font-weight="700" fill="currentColor">38%</text>
  <rect x="150" y="92" width="423" height="20" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1" opacity="0.85"/><text x="581" y="108" font-size="9" font-weight="700" fill="currentColor">94%</text>
  <text x="16" y="142" font-size="10" font-weight="700" fill="currentColor">Mixed county</text>
  <rect x="150" y="124" width="108" height="20" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="266" y="140" font-size="9" font-weight="700" fill="currentColor">24%</text>
  <rect x="150" y="148" width="320" height="20" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1" opacity="0.85"/><text x="478" y="164" font-size="9" font-weight="700" fill="currentColor">71%</text>
  <text x="16" y="198" font-size="10" font-weight="700" fill="currentColor">Rural county</text>
  <rect x="150" y="180" width="27" height="20" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1" opacity="0.7"/><text x="185" y="196" font-size="9" font-weight="700" fill="currentColor">6%</text>
  <rect x="150" y="204" width="99" height="20" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1" opacity="0.85"/><text x="257" y="220" font-size="9" font-weight="700" fill="currentColor">22%</text>
</svg>

## Compliance Notes

- **Record the feed's publication date, its service window and its checksum** in the run signature. "GTFS from the transit authority" does not identify a dataset.
- **Publish the coverage share** with any transit accessibility result, since a result computed on a feed covering 62% of the study area is a statement about that 62%.
- **State the analysis date and why it was chosen.** A date chosen because it was typical is defensible; a date chosen because it produced a better map is not, and only the record distinguishes them.
- **Keep the validation output with the analysis.** The thin-route list and the coverage figure are part of the result's interpretation, not preliminary diagnostics.

## Related Topics

- [Public Transit Accessibility Modeling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/) — the parent guide, whose travel-time matrices depend on a valid feed.
- [Building GTFS Travel-Time Matrices for Clinic Access](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/building-gtfs-travel-time-matrices-for-clinic-access/) — the next step once the feed is validated.
- [Batch Routing Error Handling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/batch-routing-error-handling/) — the operational discipline for the large routing sweeps that follow.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Validate a GTFS feed before accessibility analysis",
  "description": "Check that a GTFS feed has service on the analysis date, that the date is typical, that coverage matches the study area, and that route frequency is adequate, before any routing is run.",
  "step": [
    { "@type": "HowToStep", "name": "Assert service exists on the analysis date", "text": "Retrieve trips for the date and raise an error naming the feed's service window if the set is empty, rather than allowing an empty accessibility map." },
    { "@type": "HowToStep", "name": "Confirm the date is typical", "text": "Compare the trip count against several sampled dates on the same weekday and replace any date with under about eighty percent of the median." },
    { "@type": "HowToStep", "name": "Measure spatial and population coverage", "text": "Compute the share of the study area, and of its population, within walking distance of any stop, and check whether another agency serves the uncovered portion." },
    { "@type": "HowToStep", "name": "Profile route frequency in the departure window", "text": "Count trips per route inside the analysis window and list routes making two or fewer, investigating each before deciding how to treat it." },
    { "@type": "HowToStep", "name": "Record the feed identity", "text": "Store the feed publication date, service window and checksum in the run signature, and re-run the full validation on every feed refresh." }
  ]
}
</script>
