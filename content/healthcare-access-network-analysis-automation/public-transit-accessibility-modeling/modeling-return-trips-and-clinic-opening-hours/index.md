---
title: "Modeling Return Trips and Clinic Opening Hours"
description: "Why an outbound-only transit model overstates access, how to build a round-trip feasibility test against real opening hours, and what the resulting map shows that a one-way map cannot."
slug: "modeling-return-trips-and-clinic-opening-hours"
type: "article"
breadcrumb: "Return Trips & Opening Hours"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Modeling Return Trips and Clinic Opening Hours

A transit access model that routes only the outbound journey answers whether a patient can get to a clinic. The question they actually face is whether they can get there, be seen, and get home — and on a low-frequency network the return leg fails far more often than the outbound one. This guide, part of [Public Transit Accessibility Modeling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/), builds a round-trip feasibility test.

## Problem Context & Constraints

Three asymmetries make the return leg the binding constraint.

**Service tapers.** Frequency on most networks peaks in the morning and thins from mid-afternoon. A route running every twenty minutes at 08:00 may run hourly at 15:00 and stop entirely at 18:30, so an outbound journey that was comfortable becomes a return journey that is impossible.

**The visit has a duration.** A patient arriving at 09:40 for an appointment is not available to travel again until perhaps 11:00, and the return options are those departing after that, not those departing on arrival.

**Opening hours bound both ends.** Arriving at 08:20 for a clinic that opens at 09:00 wastes forty minutes; arriving at 12:10 for a clinic closing at 12:00 is not access at all. Both are invisible to a model that only computes travel time.

The result is that round-trip feasibility is a much smaller set than outbound reachability, and the gap between them is concentrated in the low-frequency periphery.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A day timeline showing the outbound window, the clinic opening hours, the visit duration and the last feasible return departure" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Return Leg Is the Binding Constraint</title>
  <desc>A timeline from six in the morning to eight in the evening. Outbound services run frequently until mid-afternoon. The clinic is open from nine to four. The visit takes ninety minutes. Return services thin sharply after three and stop at half past five. The feasible arrival window is therefore much narrower than the outbound service suggests: a patient must arrive between nine and half past two to be seen and still get home.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The feasible window is narrower than either leg alone</text>
  <text x="30" y="62" font-size="9.5" font-weight="700" fill="currentColor">outbound service</text>
  <rect x="150" y="50" width="360" height="18" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.8"/>
  <rect x="510" y="50" width="90" height="18" rx="4" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <text x="30" y="100" font-size="9.5" font-weight="700" fill="currentColor">clinic open</text>
  <rect x="216" y="88" width="288" height="18" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.8"/>
  <text x="30" y="138" font-size="9.5" font-weight="700" fill="currentColor">return service</text>
  <rect x="150" y="126" width="330" height="18" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1" opacity="0.8"/>
  <rect x="480" y="126" width="66" height="18" rx="4" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1" opacity="0.6"/>
  <text x="554" y="140" font-size="8.5" fill="currentColor" opacity="0.75">last 17:30</text>
  <text x="30" y="182" font-size="9.5" font-weight="700" fill="currentColor">feasible arrival</text>
  <rect x="216" y="170" width="177" height="18" rx="4" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="1.4" opacity="0.9"/>
  <text x="304" y="184" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor">09:00 &#8211; 14:30</text>
  <rect x="150" y="206" width="450" height="1.4" fill="currentColor" opacity="0.5"/>
  <text x="150" y="224" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">06:00</text>
  <text x="280" y="224" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">10:00</text>
  <text x="410" y="224" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">14:00</text>
  <text x="540" y="224" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">18:00</text>
  <text x="600" y="224" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">20:00</text>
  <rect x="150" y="244" width="220" height="42" rx="6" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="260" y="262" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">outbound-only model</text>
  <text x="260" y="278" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">612 origins have access</text>
  <rect x="390" y="244" width="220" height="42" rx="6" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.7" opacity="0.85"/>
  <text x="500" y="262" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">round-trip feasible</text>
  <text x="500" y="278" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">377 origins have access</text>
</svg>

## Prerequisites

- Outbound and return travel-time profiles between each origin and clinic, over the full day rather than a morning window
- **Clinic opening hours** and, ideally, appointment-slot availability
- A stated visit duration, which is a clinical input rather than a modelling one
- `python` 3.11, `pandas` 2.2.2, `numpy` 1.26.4

Service frequency is not symmetric across the day, and the asymmetry is what makes the return leg the constraint:

<svg viewBox="0 0 660 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Departures per hour on a representative rural route through the service day. Outbound service runs at three per hour in the morning peak, falling to one by mid-afternoon." style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Departures Per Hour, Outbound and Return</title>
  <desc>Departures per hour on a representative rural route through the service day. Outbound service runs at three per hour in the morning peak, falling to one by mid-afternoon. Return service runs at two per hour in the morning, one through the middle of the day, and stops entirely after half past five. The last return departure, not the outbound frequency, is what bounds the feasible arrival window.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The service day is not symmetric</text>
  <rect x="69" y="46" width="1.6" height="164" fill="currentColor" opacity="0.55"/>
  <rect x="70" y="209" width="550" height="1.6" fill="currentColor" opacity="0.55"/>
  <text x="60" y="214" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="60" y="150" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">2</text>
  <text x="60" y="86" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">4</text>
  <path d="M90,113 L160,113 L160,145 L230,145 L230,145 L300,145 L300,177 L370,177 L370,177 L440,177 L440,177 L510,177 L510,209 L590,209" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <path d="M90,145 L160,145 L160,177 L230,177 L230,177 L300,177 L300,177 L370,177 L370,177 L440,177 L440,209 L590,209" fill="none" stroke="currentColor" stroke-width="2" opacity="0.65" stroke-dasharray="7 4"/>
  <text x="200" y="104" font-size="9.5" font-weight="700" fill="currentColor">outbound</text>
  <text x="330" y="196" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">return</text>
  <rect x="439" y="46" width="1.6" height="164" fill="currentColor" opacity="0.6"/>
  <text x="448" y="60" font-size="9" font-weight="700" fill="currentColor">last return 17:30</text>
  <text x="90" y="230" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">07:00</text>
  <text x="300" y="230" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">12:00</text>
  <text x="510" y="230" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">17:00</text>
  <text x="330" y="246" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.7">departures per hour on a representative rural route</text>
</svg>

## Step-by-Step Solution

```python
# Round-trip feasibility against opening hours and a visit duration.
# Pinned: pandas==2.2.2, numpy==1.26.4
import logging
import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("transit.roundtrip")


def feasible_itineraries(outbound: pd.DataFrame, inbound: pd.DataFrame,
                         open_time: pd.Timestamp, close_time: pd.Timestamp,
                         visit_min: int, max_total_min: int = 240) -> pd.DataFrame:
    """Every outbound departure whose round trip actually completes.

    `outbound` has departure and arrival timestamps; `inbound` has departure and
    arrival for the return. The join is on time, not on route: any return service
    departing after the visit ends qualifies."""
    ok = outbound.loc[(outbound["arrival"] >= open_time)
                      & (outbound["arrival"] <= close_time - pd.Timedelta(minutes=visit_min))]
    if ok.empty:
        return pd.DataFrame(columns=["out_departure", "arrival", "ready",
                                     "return_departure", "home", "total_min"])
    rows = []
    for _, o in ok.iterrows():
        ready = o["arrival"] + pd.Timedelta(minutes=visit_min)
        back = inbound.loc[inbound["departure"] >= ready]
        if back.empty:
            continue                       # stranded: no return service after the visit
        r = back.iloc[0]
        total = (r["arrival"] - o["departure"]).total_seconds() / 60.0
        if total <= max_total_min:
            rows.append({"out_departure": o["departure"], "arrival": o["arrival"],
                         "ready": ready, "return_departure": r["departure"],
                         "home": r["arrival"], "total_min": total})
    out = pd.DataFrame(rows)
    log.info("%d of %d outbound options complete a round trip within %d min",
             len(out), len(ok), max_total_min)
    return out


def origin_feasibility(profiles: dict, open_time, close_time, visit_min: int,
                       max_total_min: int = 240) -> pd.DataFrame:
    """One row per origin: does any feasible round trip exist, and how long is it."""
    rows = []
    for origin, (out_df, in_df) in profiles.items():
        f = feasible_itineraries(out_df, in_df, open_time, close_time,
                                 visit_min, max_total_min)
        rows.append({
            "origin": origin,
            "feasible": len(f) > 0,
            "n_options": len(f),
            "best_total_min": float(f["total_min"].min()) if len(f) else np.nan,
            # A single feasible itinerary is not resilience: one missed connection
            # and the trip fails, which is why the option count is reported.
            "resilient": len(f) >= 3,
        })
    df = pd.DataFrame(rows).set_index("origin")
    log.info("%d of %d origins have a feasible round trip; %d have three or more options",
             int(df["feasible"].sum()), len(df), int(df["resilient"].sum()))
    return df
```

Reporting `n_options` alongside feasibility is what distinguishes a usable journey from a technically possible one. An origin with exactly one feasible itinerary in the whole day has no tolerance for a delayed appointment, a missed connection or a late-running clinic, and treating it as served is the sort of finding that does not survive contact with a patient.

## Validation & Edge Cases

**1. Test the stranded cases explicitly.** Origins where an outbound journey exists but no return does are the most important output of this analysis, and they are exactly what an outbound-only model reports as served:

```text
INFO 14 of 31 outbound options complete a round trip within 240 min
INFO 377 of 900 origins have a feasible round trip; 241 have three or more options
WARNING 63 origins are reachable outbound but have no return service after the visit
```

**2. Use real opening hours, not nominal ones.** Many clinics publish hours that differ from their appointment availability, and a service that takes its last appointment at 15:30 while closing at 16:00 has a different effective window.

**3. Vary the visit duration.** A thirty-minute visit and a three-hour infusion produce very different feasible sets from the same network. Model the actual service, and where several services share a site, model each.

**4. Do not cap the total trip time at a convenient number.** Four hours is a long day for a routine appointment and the cap materially changes the map, so it should come from a stated standard or be reported as a sensitivity.

**5. Check the last return departure specifically.** The single most common cause of infeasibility is the last service of the day, and knowing which route and time it is turns an analytic finding into an actionable one — extending one route by ninety minutes may restore access for dozens of origins.

**6. Model the appointment time, not just the arrival.** Where the service books slots, a patient
cannot simply arrive at the most convenient moment: they must arrive before a specific time and
leave after it. Restricting the outbound set to services arriving in the half hour before each
bookable slot, and the return set to services after the slot plus the visit duration, gives a much
tighter and more realistic feasible set than treating the clinic as continuously available.

**7. Report feasibility per slot, not only per day.** A clinic whose only feasible slots are at
09:30 on Tuesdays is accessible in a technical sense and not in a practical one. The slot-level
view identifies which appointment offers a given community can actually take, which is directly
useful to a scheduling team.

**8. Include the possibility of a one-way solution.** Some patients can reach a clinic by transit
and return by another means — a volunteer driver scheme, a non-emergency transport benefit. Where
such a scheme exists, model it explicitly as an alternative return leg rather than leaving those
origins in the stranded set.

**9. Treat a same-day round trip as the default question.** Overnight stays and multi-day journeys
are outside what a routine appointment can ask of a patient, so a feasibility test that permits them
is answering a different question than the one a commissioner has.

Reporting resilience rather than bare feasibility changes the picture substantially, and the difference is the population with no margin:

<svg viewBox="0 0 660 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Origins classified by how many feasible round-trip itineraries exist in the day. Of 900 origins, 523 have none at all, 136 have exactly one, 105 have two, and 136 have th" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Feasible Origins by Number of Options</title>
  <desc>Origins classified by how many feasible round-trip itineraries exist in the day. Of 900 origins, 523 have none at all, 136 have exactly one, 105 have two, and 136 have three or more. Treating the 377 with at least one as served conceals that 241 of them have fewer than three, so a single missed connection or a late-running clinic removes their access entirely.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">377 origins are &#8220;served&#8221;; 136 have real margin</text>
  <text x="16" y="67" font-size="10" font-weight="700" fill="currentColor">No feasible trip</text>
  <rect x="190" y="48" width="413.17" height="28" rx="3" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.4" opacity="0.85"/>
  <text x="611.17" y="67" font-size="10" font-weight="700" fill="currentColor">523</text>
  <text x="16" y="111" font-size="10" font-weight="700" fill="currentColor">Exactly one option</text>
  <rect x="190" y="92" width="107.44" height="28" rx="3" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.4" opacity="0.85"/>
  <text x="305.44" y="111" font-size="10" font-weight="700" fill="currentColor">136</text>
  <text x="16" y="155" font-size="10" font-weight="700" fill="currentColor">Two options</text>
  <rect x="190" y="136" width="82.95" height="28" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="280.95" y="155" font-size="10" font-weight="700" fill="currentColor">105</text>
  <text x="16" y="199" font-size="10" font-weight="700" fill="currentColor">Three or more</text>
  <rect x="190" y="180" width="107.44" height="28" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="305.44" y="199" font-size="10" font-weight="700" fill="currentColor">136</text>
  <rect x="189" y="42" width="1.6" height="176" fill="currentColor" opacity="0.55"/>
  <text x="330" y="230" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The middle two rows are access with no tolerance for anything going wrong</text>
</svg>

## Compliance Notes

- **Publish round-trip feasibility rather than outbound reachability** for any access claim about people who do not drive. The two differ by enough to change a commissioning decision.
- **Record the visit duration, opening hours and total-trip cap** with the result; all three are inputs, and none is a property of the transit network.
- **Report the stranded set separately**, since it is the group for whom the intervention is a timetable change rather than a new facility.
- **State the option count distribution**, not only the feasible share, because resilience and feasibility are different claims.

## Related Topics

- [Public Transit Accessibility Modeling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/) — the parent guide, whose departure-window profiles this analysis consumes in both directions.
- [Combining Walk and Transit Legs for Realistic Access Times](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/combining-walk-and-transit-legs-for-realistic-access-times/) — the cost weighting that applies to each leg of the round trip.
- [Facility Capacity Allocation Models](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/facility-capacity-allocation-models/) — where an infeasible round trip should remove a facility from an origin's choice set entirely.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Model return trips and clinic opening hours in transit access",
  "description": "Build a round-trip feasibility test that respects clinic opening hours, visit duration and return service availability, and report resilience rather than bare feasibility.",
  "step": [
    { "@type": "HowToStep", "name": "Profile both directions across the full day", "text": "Compute outbound and return travel profiles over the whole service day rather than a morning window, since return service thins in the afternoon." },
    { "@type": "HowToStep", "name": "Bound arrivals by opening hours and visit duration", "text": "Keep only outbound options arriving after opening and early enough that the visit finishes before closing, using effective appointment hours rather than nominal ones." },
    { "@type": "HowToStep", "name": "Match each arrival to a return departure", "text": "For every feasible arrival, take the first return service departing after the visit ends and reject itineraries exceeding the stated total-trip cap." },
    { "@type": "HowToStep", "name": "Report options, not just feasibility", "text": "Count feasible itineraries per origin and distinguish origins with three or more from those with exactly one, which have no tolerance for delay." },
    { "@type": "HowToStep", "name": "Isolate the stranded set", "text": "List origins reachable outbound with no return service after the visit, since their remedy is a timetable change rather than a new facility." }
  ]
}
</script>
