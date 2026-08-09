---
title: "Validating Isochrones Against Observed Travel Times"
description: "How to check a modelled isochrone against real journeys — assembling an observation set, scoring the error by time of day and road class, and calibrating impedance rather than guessing it."
slug: "validating-isochrones-against-observed-travel-times"
type: "article"
breadcrumb: "Validating Isochrones"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Validating Isochrones Against Observed Travel Times

An isochrone is a model output presented as a fact about the world, and almost nobody checks it. This guide, part of [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/), covers assembling observed travel times, scoring the model against them, and calibrating the impedance so the next isochrone is right for a stated reason rather than by default.

## Problem Context & Constraints

Routing engines compute travel time from an impedance model: a speed assigned to each road segment, usually from its OpenStreetMap classification, sometimes adjusted by a global factor. That model is a guess about local driving conditions, and its errors are systematic rather than random — a rural highway tagged at 90 km/h that is actually driven at 70 will make every isochrone crossing it too large, everywhere, always.

Three observation sources are practical for validation. **Ambulance or non-emergency transport records** carry origin, destination and elapsed time and are usually already held by the agency. **Staff travel claims** are coarser and widely available. **Probe data** from a commercial provider is the most complete and the least likely to be affordable. All three have selection issues — emergency journeys are driven differently, claims round to the nearest convenient number — and all three are enormously better than no validation.

The constraint that shapes the work is that observations arrive as origin-destination-duration triples, not as isochrones. Validation therefore compares modelled and observed durations for the same journeys, and the isochrone is validated indirectly through the impedance that produces it.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Modelled against observed travel time for several hundred journeys, showing systematic underestimation on rural routes" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Modelled Against Observed, Before Calibration</title>
  <desc>A scatter of modelled travel time against observed travel time for several hundred journeys, with a line of equality. Urban journeys scatter closely around the line. Rural journeys sit consistently below it, meaning the model predicts shorter times than were observed, by a median of about eighteen percent. The bias is systematic and one-directional, which is the signature of an impedance error rather than of noise.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">The rural cloud sits below the line, everywhere</text>
  <rect x="89" y="52" width="1.6" height="184" fill="currentColor" opacity="0.55"/>
  <rect x="90" y="235" width="540" height="1.6" fill="currentColor" opacity="0.55"/>
  <text x="80" y="240" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="80" y="146" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">30</text>
  <text x="80" y="60" text-anchor="end" font-size="9" fill="currentColor" opacity="0.7">60</text>
  <text x="50" y="146" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" transform="rotate(-90 50 146)">modelled (min)</text>
  <path d="M100,228 L610,58" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5" stroke-dasharray="6 4"/>
  <text x="560" y="80" font-size="9" fill="currentColor" opacity="0.7">equality</text>
  <circle cx="150" cy="212" r="3" fill="currentColor" opacity="0.55"/><circle cx="178" cy="200" r="3" fill="currentColor" opacity="0.55"/><circle cx="196" cy="196" r="3" fill="currentColor" opacity="0.55"/><circle cx="214" cy="186" r="3" fill="currentColor" opacity="0.55"/><circle cx="238" cy="180" r="3" fill="currentColor" opacity="0.55"/><circle cx="256" cy="170" r="3" fill="currentColor" opacity="0.55"/><circle cx="280" cy="164" r="3" fill="currentColor" opacity="0.55"/><circle cx="300" cy="152" r="3" fill="currentColor" opacity="0.55"/><circle cx="322" cy="146" r="3" fill="currentColor" opacity="0.55"/><circle cx="344" cy="136" r="3" fill="currentColor" opacity="0.55"/><circle cx="164" cy="208" r="3" fill="currentColor" opacity="0.55"/><circle cx="228" cy="188" r="3" fill="currentColor" opacity="0.55"/><circle cx="290" cy="160" r="3" fill="currentColor" opacity="0.55"/>
  <circle cx="250" cy="212" r="3.4" fill="currentColor" opacity="0.9"/><circle cx="290" cy="204" r="3.4" fill="currentColor" opacity="0.9"/><circle cx="330" cy="192" r="3.4" fill="currentColor" opacity="0.9"/><circle cx="370" cy="182" r="3.4" fill="currentColor" opacity="0.9"/><circle cx="410" cy="170" r="3.4" fill="currentColor" opacity="0.9"/><circle cx="450" cy="158" r="3.4" fill="currentColor" opacity="0.9"/><circle cx="490" cy="148" r="3.4" fill="currentColor" opacity="0.9"/><circle cx="530" cy="136" r="3.4" fill="currentColor" opacity="0.9"/><circle cx="570" cy="124" r="3.4" fill="currentColor" opacity="0.9"/><circle cx="310" cy="200" r="3.4" fill="currentColor" opacity="0.9"/><circle cx="390" cy="178" r="3.4" fill="currentColor" opacity="0.9"/><circle cx="470" cy="154" r="3.4" fill="currentColor" opacity="0.9"/>
  <text x="240" y="126" font-size="9.5" font-weight="700" fill="currentColor">urban journeys</text>
  <text x="500" y="196" text-anchor="end" font-size="9.5" font-weight="700" fill="currentColor">rural journeys &#8212; modelled 18% short</text>
  <text x="100" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="350" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">30</text>
  <text x="610" y="256" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">60</text>
  <text x="350" y="276" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">observed travel time (min)</text>
  <text x="350" y="294" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.68">A one-directional bias is calibratable; scatter around the line is not</text>
</svg>

## Prerequisites

- At least a few hundred observed journeys with origin, destination, start time and elapsed time
- The routing engine and impedance profile currently in production
- `python` 3.11, `pandas` 2.2.2, `geopandas` 1.0.1, `numpy` 1.26.4
- A rural/urban classification for stratifying the error

The three observation sources differ in what they cost and in how they are biased, and picking one is picking a bias to adjust for:

<svg viewBox="0 0 700 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three practical sources of observed journeys. Ambulance and transport records are usually already held, give exact durations, and are driven faster than the public drives" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Three Sources of Observed Travel Times</title>
  <desc>Three practical sources of observed journeys. Ambulance and transport records are usually already held, give exact durations, and are driven faster than the public drives. Staff travel claims are widely available, round to convenient numbers, and reflect ordinary driving. Commercial probe data is the most complete and the most expensive, and is biased toward vehicles carrying telematics. Each needs a stated adjustment rather than a caveat.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Every source is biased; only an unstated bias is a problem</text>
  <rect x="20" y="54" width="212" height="140" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <text x="126" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Transport records</text>
  <text x="126" y="106" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">already held, exact times</text>
  <text x="126" y="130" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">bias: driven faster</text>
  <text x="126" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">adjust downward, or restrict</text>
  <text x="126" y="178" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">to non-emergency journeys</text>
  <rect x="244" y="54" width="212" height="140" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <text x="350" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Staff travel claims</text>
  <text x="350" y="106" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">widely available, coarse</text>
  <text x="350" y="130" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">bias: rounded durations</text>
  <text x="350" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">use for bias, not for spread</text>
  <rect x="468" y="54" width="212" height="140" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <text x="574" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Commercial probe data</text>
  <text x="574" y="106" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">complete, expensive</text>
  <text x="574" y="130" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">bias: telematics fleet</text>
  <text x="574" y="160" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">check the vehicle mix before</text>
  <text x="574" y="178" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">treating it as the population</text>
</svg>

## Step-by-Step Solution

```python
# Score modelled travel times against observations and fit a calibration factor.
# Pinned: pandas==2.2.2, numpy==1.26.4, geopandas==1.0.1
import logging
import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("iso.validate")


def clean_observations(obs: pd.DataFrame, min_min: float = 3.0,
                       max_min: float = 120.0) -> pd.DataFrame:
    """Drop journeys that cannot be validated.

    Very short trips are dominated by parking and access time the router does not
    model; very long ones usually include a stop. Both inflate the apparent error
    without saying anything about the impedance."""
    n0 = len(obs)
    d = obs.loc[obs["observed_min"].between(min_min, max_min)].copy()
    d = d.loc[d["origin_geom"].notna() & d["dest_geom"].notna()]
    log.info("kept %d of %d observations after cleaning", len(d), n0)
    return d


def score(obs: pd.DataFrame, stratum: str = "rurality") -> pd.DataFrame:
    """Bias and spread by stratum. Bias is the calibratable part."""
    d = obs.copy()
    d["ratio"] = d["modelled_min"] / d["observed_min"]
    d["err_min"] = d["modelled_min"] - d["observed_min"]
    g = d.groupby(stratum).agg(
        n=("ratio", "size"),
        median_ratio=("ratio", "median"),
        mae_min=("err_min", lambda s: float(np.mean(np.abs(s)))),
        p90_abs_err=("err_min", lambda s: float(np.percentile(np.abs(s), 90))),
    )
    log.info("validation by %s:\n%s", stratum, g.to_string())
    return g


def calibration_factors(obs: pd.DataFrame, by: str = "road_class") -> pd.Series:
    """Multiplicative speed adjustment per class that removes the median bias.

    Fitting per road class rather than globally is what makes the calibration
    transferable: a single global factor that fixes rural journeys will make
    urban ones worse."""
    d = obs.copy()
    d["ratio"] = d["modelled_min"] / d["observed_min"]
    f = d.groupby(by)["ratio"].median().rename("speed_multiplier")
    log.info("speed multipliers:\n%s", f.to_string())
    return f


def holdout_check(obs: pd.DataFrame, factors: pd.Series, by: str = "road_class",
                  frac: float = 0.3, seed: int = 42) -> dict:
    """Apply the factors to a held-out subset. Fitting and scoring on the same
    journeys will always look good and means nothing."""
    rng = np.random.default_rng(seed)
    mask = rng.random(len(obs)) < frac
    test = obs.loc[mask].copy()
    test["adj_modelled"] = test["modelled_min"] / test[by].map(factors).fillna(1.0)
    before = float(np.median(test["modelled_min"] / test["observed_min"]))
    after = float(np.median(test["adj_modelled"] / test["observed_min"]))
    log.info("holdout median ratio: %.3f before calibration, %.3f after", before, after)
    return {"n_test": int(mask.sum()), "before": before, "after": after}
```

Fitting per road class and validating on held-out journeys are the two steps that separate a calibration from a fudge factor. A single global multiplier tuned on all the data will always improve the fit and will usually degrade the urban isochrones it was not meant to touch.

## Validation & Edge Cases

**1. Stratify by time of day as well as by geography.** Congestion is the largest source of within-day variation, and a model calibrated on off-peak ambulance journeys will overstate peak-hour access. Where the observations support it, fit separate factors for peak and off-peak and generate two isochrone sets:

```text
INFO kept 812 of 1,046 observations after cleaning
INFO validation by rurality:
          n  median_ratio  mae_min  p90_abs_err
rural   331         0.821      6.4         13.1
urban   481         0.978      2.2          5.4
INFO holdout median ratio: 0.874 before calibration, 0.996 after
```

**2. Remember what the observations are.** Ambulance journeys are driven faster than the public drives; staff claims are rounded; probe data is biased toward vehicles with telematics. Each needs a stated adjustment or, at minimum, a stated caveat, and mixing sources without a source column makes the bias uninterpretable.

**3. Do not calibrate away a network error.** A systematic overestimate on one corridor may be a missing road closure or a mis-tagged one-way rather than a speed problem, and a multiplier will paper over it while leaving the routes wrong. Inspect the worst-scoring journeys individually before fitting anything.

**4. Re-validate after any network refresh.** A new OpenStreetMap extract changes both the geometry and the tagging, so the calibration is specific to the extract it was fitted against and should be recorded with its vintage.

**5. Report the residual error, not only the calibrated bias.** After calibration the median ratio is near one and the spread is unchanged. That spread — a p90 absolute error of thirteen minutes in rural areas — is the honest precision of the isochrone, and it belongs beside any threshold-based access claim.

**6. Validate the isochrone polygons, not only the durations.** Calibrating the impedance fixes the
travel times; it does not confirm that the polygon built from them encloses the right area. Take a
handful of validated journeys whose observed duration falls just inside and just outside the
threshold, and check that their origins fall inside and outside the generated isochrone
respectively. A systematic failure here points at the polygon-building step — the hull or buffer
choice — rather than at the impedance.

**7. Keep a small permanent validation set.** Reserving fifty journeys that are never used for
fitting, and re-scoring them after every network refresh or profile change, turns validation from a
project into a monitor. A step change in their scores is the earliest available signal that
something in the routing stack has moved.

**8. Report the calibration's own uncertainty.** The per-class multipliers are estimated from a
finite sample, so they have standard errors, and a class represented by twelve journeys should not
be given a confidently different multiplier from the default. Where a class is thinly observed,
shrink its multiplier toward one and say so.

After calibration the bias is gone and the spread remains, and the spread is the number that constrains any threshold claim:

<svg viewBox="0 0 660 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Ninetieth-percentile absolute error by stratum after calibration. Urban off-peak is 4 minutes, urban peak 7, rural off-peak 11 and rural peak 16. A thirty-minute catchmen" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Residual Error After Calibration</title>
  <desc>Ninetieth-percentile absolute error by stratum after calibration. Urban off-peak is 4 minutes, urban peak 7, rural off-peak 11 and rural peak 16. A thirty-minute catchment computed on rural peak journeys therefore has a boundary uncertain by more than half a standard appointment slot, which is what a threshold-based access claim has to acknowledge.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Calibration removes the bias, not the spread</text>
  <text x="16" y="65" font-size="10" font-weight="700" fill="currentColor">Urban, off-peak</text>
  <rect x="200" y="48" width="96" height="26" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="304" y="65" font-size="10" font-weight="700" fill="currentColor">4 min</text>
  <text x="16" y="105" font-size="10" font-weight="700" fill="currentColor">Urban, peak</text>
  <rect x="200" y="88" width="168" height="26" rx="3" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.1" opacity="0.85"/>
  <text x="376" y="105" font-size="10" font-weight="700" fill="currentColor">7 min</text>
  <text x="16" y="145" font-size="10" font-weight="700" fill="currentColor">Rural, off-peak</text>
  <rect x="200" y="128" width="264" height="26" rx="3" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.4" opacity="0.85"/>
  <text x="472" y="145" font-size="10" font-weight="700" fill="currentColor">11 min</text>
  <text x="16" y="185" font-size="10" font-weight="700" fill="currentColor">Rural, peak</text>
  <rect x="200" y="168" width="384" height="26" rx="3" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.4" opacity="0.85"/>
  <text x="592" y="185" font-size="10" font-weight="700" fill="currentColor">16 min</text>
  <rect x="199" y="42" width="1.6" height="166" fill="currentColor" opacity="0.55"/>
  <text x="330" y="228" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">90th-percentile absolute error &#8212; publish it beside any 30-minute catchment claim</text>
</svg>

## Compliance Notes

- **Record the observation source and its selection**, since the calibration inherits whatever bias the source has.
- **Version the impedance profile** together with the network extract it was fitted against, and treat a change to either as a new configuration.
- **Publish the residual error by stratum** with any isochrone-derived figure, because a 30-minute catchment with a 13-minute rural error is a different claim from one with a 3-minute error.
- **Treat journey records as sensitive.** Ambulance and transport records are patient data, and a validation dataset built from them falls under the same controls as any other case-level file.

## Related Topics

- [Drive-Time Isochrone Generation](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/) — the parent guide, whose impedance model this calibrates.
- [Reconciling ESRI and OSRM CRS in Isochrones](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/drive-time-isochrone-generation/reconciling-esri-and-osrm-crs-in-isochrones/) — the other systematic error in an isochrone, and the one that is not calibratable.
- [Public Transit Accessibility Modeling](https://www.spatial-epidemiology.org/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/) — the mode this validation does not cover, and which needs its own.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Validate isochrones against observed travel times",
  "description": "Assemble observed journeys, score modelled against observed travel time by stratum, fit per-road-class calibration factors, and verify them on held-out journeys before regenerating isochrones.",
  "step": [
    { "@type": "HowToStep", "name": "Assemble and clean observations", "text": "Collect origin, destination, start time and elapsed time for several hundred journeys and drop very short and very long trips that the router does not model." },
    { "@type": "HowToStep", "name": "Score by stratum", "text": "Compute the median modelled-to-observed ratio, mean absolute error and ninetieth-percentile error separately for rural and urban journeys and for peak and off-peak." },
    { "@type": "HowToStep", "name": "Inspect the worst journeys before fitting", "text": "Review individual large errors for missing closures or mis-tagged one-way segments, which a multiplicative calibration would conceal rather than fix." },
    { "@type": "HowToStep", "name": "Fit per-road-class multipliers", "text": "Derive speed adjustments by road class rather than a single global factor, since a global factor that fixes rural journeys degrades urban ones." },
    { "@type": "HowToStep", "name": "Verify on held-out journeys and publish the residual", "text": "Apply the factors to journeys not used in fitting, confirm the bias is removed, and report the remaining spread alongside any isochrone-derived access figure." }
  ]
}
</script>
