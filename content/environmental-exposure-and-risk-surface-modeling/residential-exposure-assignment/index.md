---
title: "Assigning Exposure to Residential Locations"
description: "The join where an exposure surface becomes an analytic variable. Buffer averages versus point lookups, geocode quality propagation, mobility histories, and the audit controls that apply the moment environmental data meets a case table."
slug: "residential-exposure-assignment"
type: "topic"
breadcrumb: "Residential Assignment"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Assigning Exposure to Residential Locations

This guide is part of the [Environmental Exposure & Risk Surface Modeling](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/) section. Once a surface exists, one step remains before a health model can use it: attaching a number to each person. That step decides more of the final error than most of the modeling that preceded it.

## Concept & Epidemiological Alignment

Exposure assignment converts a field into a variable. The conceptual target is the *personal* exposure — what an individual actually inhaled or drank over the relevant window — and every practical method is a proxy for it. Residential assignment proxies personal exposure with the value of a surface at or near the home address, which embeds three assumptions worth stating explicitly: that the home is where the relevant exposure occurred, that the address on the case record is the address during the etiologically relevant period, and that the surface is accurate at that location.

Each assumption fails differently. People spend large fractions of the day elsewhere, so residential assignment attenuates any exposure that varies between home and workplace. Addresses in surveillance systems are usually the address at diagnosis, which for a disease with a long latency is the wrong one. And the surface accuracy varies across the study area in ways already discussed in the interpolation and regression topics.

What makes assignment tractable despite all this is that the errors have known structure. Residential assignment of a regional pollutant produces error that is largely *Berkson-like*: the assigned area-level value is a kind of average of the true personal exposures within it, which leaves a health effect estimate roughly unbiased while widening its interval. Residential assignment of a sharply varying pollutant to a poorly geocoded address produces *classical* error, which attenuates the estimate toward the null. Knowing which regime you are in determines what the assignment step must optimise, and that distinction is developed in [Exposure Measurement Error & Uncertainty](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-measurement-error/).

The practical consequence is a rule. Match the assignment method to the *weaker* of two precisions: the surface resolution and the geocode accuracy. A 30 m surface joined to a ZIP-centroid geocode is a ZIP-level exposure with a misleading number of decimal places, and treating it as address-level exposure imports kilometres of error while claiming metres of precision.

## Assignment Methods

| Method | What it returns | Right when | Risk |
|---|---|---|---|
| Point lookup | Surface value at the address | Geocode is rooftop or parcel; surface is finer than the error | Overstates precision if the geocode is coarse |
| Buffer mean | Average over a circle around the address | Geocode has known positional error; exposure is local | Radius chosen by habit rather than by the error |
| Area mean | Surface averaged over the containing tract or block group | Only area-level geography is available | Modifiable areal unit effects |
| Population-weighted area mean | Area mean weighted by where people live | Areas are large or internally heterogeneous | Needs a population raster of its own |
| Time-weighted mobility | Weighted mean over a residential history | Long latency; addresses are available over time | Address histories are incomplete and biased |
| Nearest measurement | The value at the closest monitor | No surface exists | Discontinuities and large, structured error |

<svg viewBox="0 0 780 340" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Matching the assignment method to the weaker of surface resolution and geocode accuracy" style="width:100%;max-width:780px;display:block;margin:1.75rem auto">
  <title>The Assignment Method Follows the Weaker Precision</title>
  <desc>A grid with surface resolution on one axis and geocode accuracy on the other, divided into four quadrants. Fine surface with a rooftop geocode calls for a direct point lookup. Fine surface with a coarse geocode calls for a buffer mean whose radius matches the positional error, because a point lookup would sample an essentially random location. Coarse surface with a rooftop geocode also calls for a point lookup, because the extra geocode precision cannot be used. Coarse surface with a coarse geocode calls for an area mean, and the quadrant is annotated that no method recovers detail neither input contains.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">No assignment method can invent precision that neither input has</text>
  <line x1="120" y1="278" x2="120" y2="48" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="120" y1="278" x2="700" y2="278" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="410" y1="278" x2="410" y2="48" stroke="currentColor" stroke-width="1.1" opacity="0.35" stroke-dasharray="5 4"/>
  <line x1="120" y1="164" x2="700" y2="164" stroke="currentColor" stroke-width="1.1" opacity="0.35" stroke-dasharray="5 4"/>
  <rect x="136" y="64" width="256" height="84" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="264" y="92" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Point lookup</text>
  <text x="264" y="112" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">fine surface, rooftop geocode</text>
  <text x="264" y="130" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">both precisions usable</text>
  <rect x="428" y="64" width="256" height="84" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="556" y="92" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Buffer mean</text>
  <text x="556" y="112" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">fine surface, coarse geocode</text>
  <text x="556" y="130" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">radius set by the positional error</text>
  <rect x="136" y="180" width="256" height="84" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="264" y="208" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Point lookup</text>
  <text x="264" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">coarse surface, rooftop geocode</text>
  <text x="264" y="246" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">geocode precision unused, and that is fine</text>
  <rect x="428" y="180" width="256" height="84" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="556" y="208" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Area mean</text>
  <text x="556" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">coarse surface, coarse geocode</text>
  <text x="556" y="246" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">report it as area-level exposure</text>
  <text x="264" y="298" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75">rooftop or parcel geocode</text>
  <text x="556" y="298" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75">street-segment or ZIP centroid</text>
  <text x="104" y="106" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 104 106)">fine surface</text>
  <text x="104" y="222" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 104 222)">coarse surface</text>
  <text x="390" y="324" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">The quadrant chosen must be recorded per record, because a case file mixes all four</text>
</svg>

## Spatial Data Prerequisites

- **Geometry:** geocoded residence points carrying a match-type flag; the exposure surface as a raster or a polygon layer; optionally a population raster for weighted area means.
- **Coordinate reference system:** one projected metric system for addresses and surface. Buffer radii are distances, and a sampling operation across mismatched systems produces a silent offset rather than an error.
- **Geocode quality:** a per-record match type from the geocoding step, following the taxonomy in [Geocoding Quality & Address Standardization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/). Without it, assignment cannot be matched to precision and the sensitivity analysis is impossible.
- **Temporal alignment:** the surface window must cover the etiologically relevant period for the outcome, not the period the data happened to be available for.
- **Address vintage:** whether the coordinate is the address at diagnosis, at birth, or at some other point, recorded explicitly per record.
- **Protected environment:** the join runs where the case table lives, which means it inherits the access controls, logging and retention rules of that environment.

## Production Implementation

The routine below assigns exposure with a method chosen per record from the geocode match type, records which method was used, and never emits a coordinate to the log.

```python
# Per-record exposure assignment with method chosen from geocode quality.
# Pinned: geopandas==0.14.4, rasterio==1.3.10, numpy==1.26.4, pandas==2.2.2
import logging

import numpy as np
import pandas as pd
import geopandas as gpd
import rasterio
from rasterio.sample import sample_gen

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.assign")

# Positional error (metres) by geocode match type — from the geocoder's own
# validation, not invented. Drives the buffer radius when one is needed.
POSITIONAL_ERROR_M = {"rooftop": 20, "parcel": 40, "street_interpolated": 120,
                      "zip_centroid": 3000, "city_centroid": 15000}
POINT_LOOKUP_TYPES = {"rooftop", "parcel"}
UNUSABLE_TYPES = {"city_centroid"}


def assign_exposure(cases: gpd.GeoDataFrame, raster_path: str,
                    match_col: str = "geocode_match", band: int = 1,
                    var_band: int | None = 2) -> pd.DataFrame:
    """Assign surface values per record, method chosen from geocode match type.

    Returns a frame keyed by study_id with exposure, its variance where the
    surface provides one, the method used and the assumed positional error.
    Emits no coordinates to the log.
    """
    with rasterio.open(raster_path) as src:
        if cases.crs != src.crs:
            cases = cases.to_crs(src.crs)
        res = float(abs(src.transform.a))
        rows = []
        for rec in cases.sort_values("study_id").itertuples():
            mt = getattr(rec, match_col)
            if mt in UNUSABLE_TYPES:
                rows.append({"study_id": rec.study_id, "exposure": np.nan,
                             "exposure_var": np.nan, "method": "unassigned",
                             "pos_err_m": POSITIONAL_ERROR_M.get(mt)})
                continue
            err = POSITIONAL_ERROR_M.get(mt, 3000)
            if mt in POINT_LOOKUP_TYPES or err <= res:
                vals = next(sample_gen(src, [(rec.geometry.x, rec.geometry.y)]))
                method = "point"
            else:
                # Average the surface over a circle the size of the positional error.
                win = rec.geometry.buffer(err)
                out, _ = _window_mean(src, win, bands=(band, var_band))
                vals = out
                method = f"buffer_{err}m"
            v = float(vals[band - 1])
            var = float(vals[var_band - 1]) if var_band and len(vals) >= var_band else np.nan
            rows.append({"study_id": rec.study_id,
                         "exposure": v if np.isfinite(v) else np.nan,
                         "exposure_var": var, "method": method, "pos_err_m": err})

    out = pd.DataFrame(rows)
    counts = out["method"].value_counts().to_dict()
    log.info("assigned %d records: %s unassigned=%d",
             len(out), counts, int(out["exposure"].isna().sum()))
    return out


def _window_mean(src, geom, bands):
    """Mean of each band over the cells intersecting geom. Mask-aware."""
    from rasterio.mask import mask
    arr, _ = mask(src, [geom.__geo_interface__], crop=True, filled=False)
    means = []
    for b in range(arr.shape[0]):
        layer = arr[b]
        means.append(float(layer.mean()) if layer.count() else np.nan)
    return np.asarray(means), arr.shape
```

The important structural choice is that the *method is data*, not a global setting. A surveillance case file mixes rooftop matches from an address-point geocoder with ZIP centroids from records that failed it, and one assignment rule cannot serve both. Writing the method and assumed positional error per record is what makes a later sensitivity analysis — restrict to rooftop matches and refit — possible at all.

The unassigned branch is equally deliberate. A city-centroid geocode carries kilometres of error; substituting the city mean is not an exposure measurement, and filling it produces a value indistinguishable in the table from a real one. Leave it null, count it, and let the analysis decide.

## Parameter Selection & Tuning

**The buffer radius** should come from the geocoder's measured positional error for that match type, not from convention. Radii picked to "smooth a bit" have no defensible interpretation; a radius equal to the typical positional error approximates averaging over the locations the address might actually be.

**The positional error table** must be empirical. Most geocoders publish validation statistics by match type, and a jurisdiction can measure its own by comparing against address points. Inventing the numbers invalidates every buffer radius derived from them.

**The surface window** should match the etiologically relevant exposure period. For acute outcomes that may be days; for chronic disease it is years and often precedes the address on file, which is when a residential history becomes necessary rather than optional.

**The unassignable threshold** — which match types get a null — should be set from the ratio of positional error to the scale of exposure variation. A ZIP centroid is unusable for a traffic pollutant and adequate for a regional one; the same match type belongs on different sides of the line for different exposures.

**Variance propagation.** Where the surface supplies a variance band, the buffer mean's variance is not the mean divided by the cell count, because neighbouring cells are correlated. Use the mean of the cell variances as a conservative value unless you have modelled the correlation.

## Edge Cases & Failure Modes

**Geocode quality correlated with the outcome.** Rural addresses and multi-unit buildings geocode worse, and both correlate with health outcomes. Dropping poorly geocoded records therefore selects the sample. Always report the assignment method distribution by case status.

**Addresses at the study-area edge.** A buffer centred near the boundary averages over cells with no data, biasing the result toward whatever the fill value is. Pad the surface beyond the study extent or flag edge records.

**Apartment buildings and institutional addresses.** Hundreds of records at one coordinate is normal, and it is not an error — but it does mean the exposure contrast within that building is zero by construction, which matters for a within-neighbourhood analysis.

**Post office boxes and rural routes.** These geocode to a facility, not a residence. They must be treated as unassignable regardless of what match type the geocoder reports, following the handling in [Handling PO Box and Rural Route Addresses in Case Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/handling-po-box-and-rural-route-addresses-in-case-data/).

**Mismatched vintages.** Assigning a 2024 surface to an address recorded in 2011 without acknowledging it assumes the exposure field has not changed. For pollutants with strong secular trends this is a large error and an entirely avoidable one.

**Memory on a large cohort.** A million records with per-record raster windows is slow. Group records by geocode match type, process the point-lookup group with one vectorised sample call, and reserve windowed reads for the minority that need them.

<svg viewBox="0 0 760 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="How geocode match type distribution differs between urban and rural records and what that does to the assigned exposure" style="width:100%;max-width:760px;display:block;margin:1.75rem auto">
  <title>Assignment Quality Is Not Distributed Randomly</title>
  <desc>Two stacked bars showing the distribution of geocode match types among urban and rural case records. The urban bar is dominated by rooftop and parcel matches with a small tail of street interpolation. The rural bar has far fewer rooftop matches, a large share of street interpolation, and a substantial block of ZIP centroids. Because exposure assignment method follows match type, the rural records receive buffer means over kilometres while the urban records receive point lookups. A note states that dropping poorly geocoded records therefore removes rural cases preferentially and changes the study population.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="380" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Dropping badly geocoded records is a geographic exclusion criterion</text>
  <text x="112" y="76" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">urban</text>
  <rect x="124" y="58" width="330" height="30" fill="currentColor" fill-opacity="0.34"/>
  <rect x="454" y="58" width="96" height="30" fill="currentColor" fill-opacity="0.2"/>
  <rect x="550" y="58" width="60" height="30" fill="currentColor" fill-opacity="0.1"/>
  <rect x="610" y="58" width="24" height="30" fill="currentColor" fill-opacity="0.05"/>
  <text x="112" y="146" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">rural</text>
  <rect x="124" y="128" width="130" height="30" fill="currentColor" fill-opacity="0.34"/>
  <rect x="254" y="128" width="80" height="30" fill="currentColor" fill-opacity="0.2"/>
  <rect x="334" y="128" width="200" height="30" fill="currentColor" fill-opacity="0.1"/>
  <rect x="534" y="128" width="100" height="30" fill="currentColor" fill-opacity="0.05"/>
  <rect x="124" y="192" width="20" height="12" fill="currentColor" fill-opacity="0.34"/>
  <text x="150" y="202" font-size="9" fill="currentColor" opacity="0.85">rooftop — point lookup</text>
  <rect x="300" y="192" width="20" height="12" fill="currentColor" fill-opacity="0.2"/>
  <text x="326" y="202" font-size="9" fill="currentColor" opacity="0.85">parcel — point lookup</text>
  <rect x="470" y="192" width="20" height="12" fill="currentColor" fill-opacity="0.1"/>
  <text x="496" y="202" font-size="9" fill="currentColor" opacity="0.85">street — 120 m buffer</text>
  <rect x="124" y="216" width="20" height="12" fill="currentColor" fill-opacity="0.05"/>
  <text x="150" y="226" font-size="9" fill="currentColor" opacity="0.85">ZIP centroid — 3 km buffer or unassigned</text>
  <text x="380" y="258" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">Report the method distribution by case status and by geography, every time</text>
  <text x="380" y="278" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">an exposure–outcome association that appears only after restricting to rooftop matches</text>
  <text x="380" y="294" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">is a statement about urban cases, not about the exposure</text>
</svg>

The vintage mismatch in that list is the one most easily quantified, because the exposure field moves between the surface year and the address year:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Exposure at one address from surfaces of different years, showing the error of using a single vintage for a long cohort" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>A Single Surface Vintage Assumes Nothing Changed</title>
  <desc>Annual exposure at one residence across a twelve-year cohort, falling steadily as the vehicle fleet turned over. A horizontal line marks the value from the single most recent surface, which a naive assignment would apply to every year. For the earliest years of the cohort the gap between the true annual value and the single-vintage value is large, and it is systematic rather than random, so it biases any exposure-response estimate that spans the period.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Match the surface year to the address year, or quantify the gap</text>
  <line x1="80" y1="226" x2="80" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="226" x2="660" y2="226" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M100,70 L150,82 L200,92 L250,104 L300,116 L350,128 L400,138 L450,148 L500,156 L550,164 L600,170 L650,176" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.95"/>
  <text x="170" y="66" font-size="9.5" font-weight="700" fill="currentColor">annual surfaces</text>
  <line x1="100" y1="176" x2="650" y2="176" stroke="currentColor" stroke-width="2" opacity="0.6" stroke-dasharray="6 4"/>
  <text x="400" y="194" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.8">latest surface applied to every year</text>
  <path fill="none" d="M110,76 L110,172" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="120" y="130" font-size="9" fill="currentColor" opacity="0.8">error in 2013</text>
  <text x="100" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2013</text>
  <text x="650" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">2024</text>
  <text x="370" y="266" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">annual exposure at one residence; the gap is largest where the cohort began</text>
  <text x="64" y="138" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 64 138)">exposure</text>
</svg>

## Compliance & Audit Controls

The assignment step is where environmental data touches protected health data, so it carries the case file's controls. Run it inside the protected environment, log the run without any coordinate or address, and emit a table keyed by study identifier rather than by location. Where a per-address intermediate is unavoidable, treat it as the most disclosive artifact in the pipeline: it pairs a residence with an environmental attribute, which is a strong quasi-identifier.

The audit record needs the surface identifier and vintage, the positional error table and its source, the method decision rules including which match types were declared unassignable, per-record method and positional error, counts by method, and the count and geographic distribution of unassigned records. Determinism follows from a stable sort on the study identifier and a fixed rule table.

One release control is specific to exposure: a published per-person exposure value is a coordinate in disguise, because a fine surface inverts to a narrow contour band. Round released exposures to bands or aggregate them before publication, under the review process in [Privacy-Preserving Spatial Analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/).

## Production Implementation Checklist

- [ ] Addresses and surface share one projected metric coordinate reference system
- [ ] Geocode match type present on every record and used to choose the assignment method
- [ ] Positional error table sourced from geocoder validation rather than assumed
- [ ] Buffer radius for each match type set from that record's positional error
- [ ] Match types too coarse for the exposure declared unassignable and left null rather than filled
- [ ] Post office box and rural route addresses excluded regardless of reported match type
- [ ] Surface averaging window matched to the etiologically relevant period for the outcome
- [ ] Address vintage recorded per record and mismatches with the surface window reported
- [ ] Surface padded beyond the study extent, or edge records flagged
- [ ] Prediction variance carried through the assignment where the surface provides one
- [ ] Method and assumed positional error written per record for later sensitivity analysis
- [ ] Method distribution reported by case status and by urban or rural geography
- [ ] Join executed inside the protected environment with no coordinate written to any log
- [ ] Per-address intermediates dropped in the same transaction unless retention is authorized

## Frequently Asked Questions

**Should I drop records with poor geocodes?**
Not as a first move. Assign them with a method matched to their precision, flag them, and run the analysis both ways. Dropping them is a geographic exclusion that removes rural and multi-unit addresses preferentially, and if the association appears only in the restricted sample, that is a finding about urban cases rather than about the exposure.

**What buffer radius should I use?**
The measured positional error of that record's match type. A 120 m radius for street-interpolated geocodes has a meaning — it averages the surface over the range of places the address might be. A 500 m radius chosen because it looked reasonable has none.

**Is a tract-level exposure ever better than an address-level one?**
Yes, when the addresses are poorly geocoded, or when the health outcome is only available at tract level anyway. An honest tract exposure beats an address exposure built on ZIP centroids, and it invites the right interpretation: an area-level effect, with the modifiable areal unit caveats that go with it.

**How do I handle people who moved?**
With a residential history and a time-weighted assignment if one exists, and with an explicit statement of the address vintage if it does not. For long-latency outcomes, the address at diagnosis may be the wrong exposure entirely, and saying so is better than assigning it silently.

**Does the geocode need to be inside the study area?**
Yes, and confirm it rather than assume it. A geocoder returning a state-centroid fallback for an unmatched address produces a coordinate that is technically inside the study area and completely uninformative. Detect those by their repetition — hundreds of records at one coordinate — and treat them as unassigned.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Assign an Exposure Surface to Residential Locations by Geocode Quality",
  "description": "Choose the assignment method per record from the geocode match type, propagate surface variance, and record the method so sensitivity analyses remain possible.",
  "step": [
    { "@type": "HowToStep", "name": "Align and enter the protected environment", "text": "Reproject addresses and surface to one metric coordinate reference system and run the join where the case table lives, under its access controls." },
    { "@type": "HowToStep", "name": "Load an empirical positional error table", "text": "Take the positional error for each geocode match type from geocoder validation or a local comparison against address points, never from assumption." },
    { "@type": "HowToStep", "name": "Choose the method per record", "text": "Use a point lookup where the geocode is rooftop or parcel or the error is below the cell size, a buffer mean sized to the positional error otherwise, and null for match types too coarse for the exposure." },
    { "@type": "HowToStep", "name": "Carry the variance", "text": "Propagate the surface prediction variance through the assignment, using a conservative mean of cell variances for buffer means." },
    { "@type": "HowToStep", "name": "Record the method per record", "text": "Write the method and assumed positional error alongside every assigned value so restriction and sensitivity analyses remain possible later." },
    { "@type": "HowToStep", "name": "Report the distribution", "text": "Summarise assignment method by case status and geography, and count unassigned records, before the exposure column is used in a model." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Should I drop records with poor geocodes?", "acceptedAnswer": { "@type": "Answer", "text": "Not as a first move. Assign them with a method matched to their precision, flag them and analyse both ways. Dropping them removes rural and multi-unit addresses preferentially, so an association appearing only in the restricted sample is a finding about urban cases." } },
    { "@type": "Question", "name": "What buffer radius should I use for exposure assignment?", "acceptedAnswer": { "@type": "Answer", "text": "The measured positional error of that record's geocode match type. A radius equal to the positional error averages the surface over the places the address might actually be; a radius chosen because it looked reasonable has no interpretation." } },
    { "@type": "Question", "name": "Is a tract-level exposure ever better than an address-level one?", "acceptedAnswer": { "@type": "Answer", "text": "Yes, when addresses are poorly geocoded or the outcome is only available at tract level. An honest tract exposure beats an address exposure built on ZIP centroids and invites the correct area-level interpretation." } },
    { "@type": "Question", "name": "How do I handle people who moved?", "acceptedAnswer": { "@type": "Answer", "text": "Use a residential history with time-weighted assignment where one exists, and otherwise state the address vintage explicitly. For long-latency outcomes the address at diagnosis may be the wrong exposure entirely." } },
    { "@type": "Question", "name": "Does the geocode need to be inside the study area?", "acceptedAnswer": { "@type": "Answer", "text": "Yes, and it should be confirmed rather than assumed. A geocoder returning a state-centroid fallback yields a coordinate inside the study area that carries no information; detect these by hundreds of records sharing one coordinate and treat them as unassigned." } }
  ]
}
</script>

## Related Topics

- [Environmental Exposure & Risk Surface Modeling](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/) — the parent section and where assignment sits in the chain.
- [Choosing a Buffer Radius for Proximity Exposure](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/choosing-a-buffer-radius-for-proximity-exposure/) — setting the radius from evidence rather than habit.
- [Handling Missing Geocodes in Exposure Assignment](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/handling-missing-geocodes-in-exposure-assignment/) — what to do with the records that cannot be assigned.
- [Geocoding Quality & Address Standardization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/) — where the match types and positional errors come from.
