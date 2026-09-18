---
title: "Environmental Exposure & Risk Surface Modeling for Health Studies"
description: "How public health teams turn sparse monitors, satellite rasters and land-use data into defensible exposure values at a person's address — interpolation, land-use regression, remote sensing indices, proximity metrics, and the measurement-error accounting that keeps the health estimate honest."
slug: "environmental-exposure-and-risk-surface-modeling"
type: "overview"
breadcrumb: "Exposure Modeling"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Environmental Exposure & Risk Surface Modeling for Health Studies

Environmental exposure modeling is the work of turning a handful of regulatory monitors, a stack of satellite rasters and a road network into one defensible number per person: the concentration, temperature or proximity that a study will treat as the cause. This section covers the whole chain an agency owns — building the surface, assigning it to residences, and carrying the error of both steps into the health model rather than quietly dropping it.

The chain has a failure mode that no amount of statistical sophistication in the health model can repair. If the exposure surface is wrong at the addresses where the cases live, the effect estimate is wrong, and the direction of the bias is usually toward zero — a real association looks null and the agency concludes there is nothing to act on. Every decision below is therefore judged by one question: does it make the exposure value at a residence closer to the truth, and does it tell you honestly how far off it still is?

<svg viewBox="0 0 840 486" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The exposure assignment chain from measurement sources through harmonization and four modeling families to residential assignment, the health model and uncertainty propagation" style="width:100%;max-width:840px;display:block;margin:1.75rem auto">
  <title>The Exposure Assignment Chain</title>
  <desc>A five-layer vertical pipeline. Layer one holds three measurement sources: a ground monitor network, satellite and raster products, and land use with road network data. Layer two harmonizes everything to one grid, one coordinate reference system and one averaging period. Layer three fans into four modeling families: geostatistical interpolation, land-use regression, remote-sensing index derivation, and proximity or hazard distance metrics. Layer four assigns the modeled surface to residential locations using buffers, zonal statistics and mobility histories. Layer five splits into the health effect model and the parallel uncertainty budget that carries prediction variance into that model.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="420" y="24" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor" opacity="0.7">From scattered measurements to one defensible number at a residence — and its error bar</text>
  <rect x="40" y="46" width="200" height="50" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="140" y="68" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Ground monitors</text>
  <text x="140" y="84" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">few sites, long records</text>
  <rect x="320" y="46" width="200" height="50" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="420" y="68" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Satellite rasters</text>
  <text x="420" y="84" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">wide cover, coarse cells</text>
  <rect x="600" y="46" width="200" height="50" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="700" y="68" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Land use and roads</text>
  <text x="700" y="84" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">predictors, not measures</text>
  <line x1="140" y1="96" x2="140" y2="136" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="420" y1="96" x2="420" y2="136" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="700" y1="96" x2="700" y2="136" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="40" y="136" width="760" height="50" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="420" y="158" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Harmonize: one projected grid, one averaging window, one units convention</text>
  <text x="420" y="174" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">every later comparison is meaningless until this layer is deterministic</text>
  <line x1="129" y1="186" x2="129" y2="226" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="321" y1="186" x2="321" y2="226" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="513" y1="186" x2="513" y2="226" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="705" y1="186" x2="705" y2="226" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="40" y="226" width="178" height="60" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="129" y="246" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Interpolation</text>
  <text x="129" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">kriging, inverse</text>
  <text x="129" y="277" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">distance weighting</text>
  <rect x="232" y="226" width="178" height="60" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="321" y="246" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Land-use regression</text>
  <text x="321" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">buffer predictors fit</text>
  <text x="321" y="277" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">to monitor values</text>
  <rect x="424" y="226" width="178" height="60" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="513" y="246" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Remote-sensing index</text>
  <text x="513" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">greenness, surface</text>
  <text x="513" y="277" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">temperature, heat</text>
  <rect x="616" y="226" width="178" height="60" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="705" y="246" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Proximity metrics</text>
  <text x="705" y="262" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">distance to hazard,</text>
  <text x="705" y="277" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">water system join</text>
  <line x1="129" y1="286" x2="129" y2="326" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="321" y1="286" x2="321" y2="326" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="513" y1="286" x2="513" y2="326" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="705" y1="286" x2="705" y2="326" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="40" y="326" width="760" height="50" rx="8" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="420" y="348" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Assign to residences: buffers, zonal statistics, mobility histories</text>
  <text x="420" y="364" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">the only layer where geocode quality becomes exposure quality</text>
  <line x1="226" y1="376" x2="226" y2="416" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="614" y1="376" x2="614" y2="416" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <rect x="40" y="416" width="372" height="52" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="226" y="438" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Health effect model</text>
  <text x="226" y="456" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">rates, counts, survival, case-control</text>
  <rect x="428" y="416" width="372" height="52" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="614" y="438" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Uncertainty budget</text>
  <text x="614" y="456" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">prediction variance carried, not discarded</text>
</svg>

Two properties of this chain deserve naming up front. First, it is a *modeling* chain, not a measurement chain: outside the few hundred metres around a monitor, every exposure value is a prediction, and predictions have variance that belongs in the health model. Second, it is deterministic by construction or not defensible at all — the same monitor pull, the same raster vintage and the same configuration must reproduce the same surface, because a colleague who cannot regenerate your exposure file cannot check your finding.

## Data Governance & Compliance Architecture

Exposure modeling looks like it sits outside the privacy perimeter — air quality and land cover are public data — and that impression is exactly what causes leaks. The protected element is never the environmental layer; it is the *join key*. Assigning a concentration to a residence requires the residence, which means full-precision geocoded addresses of people with a diagnosis. The moment the exposure step touches that table, the whole step inherits the same controls as the case file, and the output must be reviewed before it leaves the building.

Three architectural rules keep that manageable. **Keep the exposure surface and the case table in separate stages with an explicit join.** Build and validate the surface against monitors and land cover alone, in an environment with no protected data, then perform the join in the protected environment as a distinct, logged step. This lets the expensive modeling work be peer-reviewed openly while the identifying join happens once, under access control.

**Never persist the intermediate that pairs an address with an exposure value unless the study needs it.** The usual analytic requirement is a per-person exposure column keyed by study ID, not by address. Write the join so it emits that column and drops the coordinate in the same transaction, and the most disclosive artifact in the pipeline never exists at rest. Where a per-address file must persist for reanalysis, it inherits the retention schedule and access log of the case file, and the governing rules for that live in [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/).

**Treat exposure values as potential quasi-identifiers in any release.** A published exposure value is a coordinate in disguise: a high-resolution surface plus a released concentration narrows a residence to the contour band that produces it, and two such values from different pollutants intersect to a very small area. Released exposure columns therefore need the same disclosure review as any other geography — rounding to a band, or aggregating to an area — under the controls described in [Privacy-Preserving Spatial Analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/).

The audit record for an exposure build is short but non-negotiable: the source datasets and their vintages, the projected coordinate reference system, the averaging window, the model form with every fitted coefficient, the cross-validation result, and a hash of the configuration that ties the released surface to the run that made it.

## Spatial Data Preparation

Exposure work fails in preparation more often than in modeling, and it fails in ways that produce a plausible-looking surface rather than an error. Four gates catch nearly all of it.

**Project before you measure.** Every distance in this section — a buffer radius, a variogram lag, a distance-to-hazard — is a distance in metres, and degrees of longitude are not metres. Reproject monitors, rasters and addresses to one equal-area or local metric system before any geometric operation, following the selection logic in [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/). Raster reprojection additionally requires a resampling decision: bilinear for continuous concentration fields, nearest neighbour for categorical land cover, and never the reverse.

**Resolve the averaging window before the geometry.** An annual mean, a warm-season mean and a 24-hour maximum are three different exposures with different spatial structure, and mixing them across monitors is a silent error. Fix the window, apply a completeness rule — a common convention requires 75% of the expected observations in a period before a mean is computed — and record how many sites the rule dropped.

**Check the monitor network before trusting an interpolation.** A network is only as good as its geometry: count the sites, measure the nearest-neighbour distance distribution, and look for whole regions with no site inside the correlation range. A surface interpolated across a 200 km gap is an extrapolation wearing a colour ramp.

**Validate the raster stack the way you validate vector data.** Confirm the nodata value is declared rather than a sentinel like −9999 silently entering a mean, confirm the grid alignment across bands, and confirm the units — a surface temperature band delivered in scaled integers of Kelvin becomes a nonsense exposure if the scale factor is skipped.

<svg viewBox="8 0 613 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Four preparation gates each catching a specific class of exposure error before the modeling stage" style="width:100%;max-width:613px;display:block;margin:1.75rem auto">
  <title>Four Preparation Gates and What Each One Catches</title>
  <desc>Four gates arranged as a vertical sequence. Projection gate catches distances computed in degrees. Averaging window gate catches mixed temporal definitions across monitors. Network geometry gate catches interpolation across a region with no measurement inside the correlation range. Raster integrity gate catches undeclared nodata, misaligned grids and unapplied scale factors. To the right of each gate, the symptom it prevents is written out, showing that each failure produces a plausible surface rather than an error message.</desc>
  <rect class="svg-bg" x="8" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="380" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Each gate prevents a failure that produces a believable map, not an error</text>
  <rect x="30" y="46" width="250" height="54" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="155" y="68" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">1 · Projection gate</text>
  <text x="155" y="86" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">all layers in one metric system</text>
  <text x="310" y="68" font-size="10" fill="currentColor" opacity="0.8">catches: a 500 m buffer that is</text>
  <text x="310" y="84" font-size="10" fill="currentColor" opacity="0.8">actually 500 degrees-worth of ellipse</text>
  <rect x="30" y="116" width="250" height="54" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="155" y="138" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">2 · Averaging window</text>
  <text x="155" y="156" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">one definition, one completeness rule</text>
  <text x="310" y="138" font-size="10" fill="currentColor" opacity="0.8">catches: annual means blended with</text>
  <text x="310" y="154" font-size="10" fill="currentColor" opacity="0.8">warm-season means across sites</text>
  <rect x="30" y="186" width="250" height="54" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="155" y="208" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">3 · Network geometry</text>
  <text x="155" y="226" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">no gap wider than the range</text>
  <text x="310" y="208" font-size="10" fill="currentColor" opacity="0.8">catches: a smooth surface painted</text>
  <text x="310" y="224" font-size="10" fill="currentColor" opacity="0.8">over a county with no monitor</text>
  <rect x="30" y="256" width="250" height="54" rx="7" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="155" y="278" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">4 · Raster integrity</text>
  <text x="155" y="296" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">nodata, alignment, scale factor</text>
  <text x="310" y="278" font-size="10" fill="currentColor" opacity="0.8">catches: a fill value of minus 9999</text>
  <text x="310" y="294" font-size="10" fill="currentColor" opacity="0.8">averaged into a tract exposure</text>
  <line x1="155" y1="100" x2="155" y2="116" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="155" y1="170" x2="155" y2="186" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <line x1="155" y1="240" x2="155" y2="256" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
</svg>

## Core Methods Overview

The four modeling families in this section answer different questions, and the choice between them is driven by what you are measuring and how dense the measurement network is — not by preference.

Start with [Interpolating Environmental Exposure Surfaces](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/) when you have direct measurements of the quantity you care about and enough of them that the spatial correlation is estimable. Geostatistical interpolation makes the strongest assumption — that the field is smooth and its covariance can be modeled — and pays you back with the one thing no other family provides for free: a per-location prediction variance you can propagate. It is the right default for regional pollutants with a reasonable monitor network, and the wrong tool for anything driven by a source at street scale.

Move to [Land-Use Regression for Air Pollution Exposure](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/land-use-regression-models/) when the pollutant varies sharply over short distances, as traffic-related pollutants do. Land-use regression abandons the assumption of smoothness and instead predicts concentration from the built environment around a point — road length within a buffer, industrial area, population density — fitting those predictors to the monitor values. It captures within-city gradients that interpolation smooths away, but it is estimated from few sites and many candidate predictors, which makes overfitting the central risk rather than an afterthought.

Use [Remote Sensing Indices for Health Studies](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/remote-sensing-indices-for-health/) when the exposure is a property of the land surface itself — vegetation, surface temperature, imperviousness. Here there is no sparse network to interpolate from: the satellite measures everywhere, and the work moves to cloud masking, compositing, and choosing an index whose epidemiological meaning is defensible. The resolution is genuinely fine, which makes these indices the natural pairing for address-level assignment.

Reach for [Hazard Proximity & Drinking Water Metrics](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/hazard-proximity-and-water-quality/) when the exposure is a relationship to a discrete feature rather than a field — a distance to a facility, membership in a water system's service area, a count of violations. These metrics are the crudest proxies in the section and also the most common in practice, because for many hazards there is no measurement network at all. Their weakness is that distance is not dose; their strength is that they are computable everywhere and easy to audit.

Whichever family produces the surface, [Assigning Exposure to Residential Locations](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/) is the step that converts it to an analytic variable, and it is where the geographic precision of the case data finally binds. A surface at 30 m resolution assigned to an address geocoded to a ZIP centroid has 30 m of pretend precision and kilometres of real error, so the assignment step must read the geocode quality flags rather than ignore them — the diagnostics in [Geocoding Quality & Address Standardization](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/) feed directly into this decision.

Finally, [Exposure Measurement Error & Uncertainty](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-measurement-error/) is not an optional appendix. Every path through the chain produces a predicted exposure, and a predicted exposure used as if it were measured biases the health effect estimate in a direction that depends on the error structure. This topic is what makes the rest defensible.

## Threshold Tuning & Validation

An exposure surface is validated against held-out measurements, never against its own fit. The reliable procedure is leave-one-site-out cross-validation: drop a monitor, rebuild the surface from the rest, predict at the dropped location, and repeat over every site. Three numbers come out of it — the root mean squared error in the units of the exposure, the coefficient of determination between predicted and observed, and the bias — and all three belong in the documentation of any study that uses the surface.

Two cross-validation mistakes are common enough to name. **Random k-fold on spatially correlated data is optimistic**, because a held-out point usually has a near neighbour in the training set and the model is effectively interpolating over a few kilometres. Leave-one-site-out, or a spatially blocked fold that removes a whole region at a time, reports the error that actually applies where there are no monitors. **Selecting predictors on the full dataset and then cross-validating the selected model** reports the error of a model that has already seen the held-out data; variable selection must happen inside each fold.

The practical threshold is set by the use, not by a convention. A surface with an out-of-sample coefficient of determination around 0.6 is unremarkable for a regional pollutant and perfectly usable for ranking areas; the same number is dangerous if the study will estimate a per-unit health effect, because the attenuation will be severe. Write down the intended use first, then decide what accuracy the surface must reach before it is allowed into the analysis.

Drift is the last validation axis. An exposure model fitted on one year's monitor data and applied to a ten-year cohort inherits whatever changed — a retired monitor, a rebuilt highway, a fleet turnover that cut a pollutant by a third. Re-run the cross-validation for every year the surface is applied to, and treat a sharp change in error as a signal that the model needs refitting rather than extending.

<svg viewBox="0 0 720 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Chart contrasting the optimistic error reported by random cross-validation with the honest error reported by leave-one-site-out validation as monitor spacing increases" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Why Random Folds Flatter an Exposure Surface</title>
  <desc>A chart with monitor spacing on the horizontal axis and prediction error on the vertical axis. The random k-fold curve stays low and almost flat as spacing grows, because a held-out point usually has a neighbour in the training set. The leave-one-site-out curve rises steeply once spacing exceeds the correlation range, which is the error that actually applies in the parts of the state with no monitor. The gap between the two curves is labelled as the amount by which random folds overstate surface quality, and a dashed vertical line marks the correlation range where the two curves separate.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Random folds report the error of interpolating a few kilometres</text>
  <line x1="80" y1="250" x2="80" y2="52" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="80" y1="250" x2="660" y2="250" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M80,232 L180,226 L290,220 L410,214 L530,209 L650,205" fill="none" stroke="currentColor" stroke-width="2" opacity="0.55" stroke-dasharray="6 4"/>
  <path d="M80,230 L180,214 L290,186 L410,142 L530,102 L650,74" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <line x1="290" y1="250" x2="290" y2="90" stroke="currentColor" stroke-width="1.2" opacity="0.45" stroke-dasharray="5 3"/>
  <text x="298" y="86" font-size="9.5" font-weight="700" fill="currentColor">correlation range</text>
  <text x="560" y="64" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">leave-one-site-out</text>
  <text x="560" y="222" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity="0.75">random k-fold</text>
  <path fill="none" d="M470,122 L470,210" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
  <text x="462" y="170" text-anchor="end" font-size="9.5" fill="currentColor" opacity="0.8">overstatement</text>
  <text x="80" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">dense</text>
  <text x="360" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">typical state network</text>
  <text x="650" y="270" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">sparse</text>
  <text x="360" y="290" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">spacing between monitors</text>
  <text x="360" y="308" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">Report the honest curve, because your cases do not live next to the monitors</text>
  <text x="66" y="150" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75" transform="rotate(-90 66 150)">prediction error</text>
</svg>

## Operationalization & Output Standards

An exposure product that is used once and cannot be regenerated is a liability. Four output conventions make it reusable.

**Serialize the surface, not just the assigned values.** Write the predicted field as a cloud-optimized GeoTIFF with the prediction variance as a second band, so a later study can re-assign it to different geographies without refitting. Where the product is a per-area summary rather than a raster, write GeoParquet with the area identifier, the predicted value, the variance and the count of contributing cells — the format trade-offs are covered in [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/).

**Ship provenance in the file, not in an email.** The minimum set is the source dataset identifiers and vintages, the averaging window, the model form and fitted coefficients, the cross-validation statistics, the projected coordinate reference system, and the configuration hash. Anything less and the surface cannot be defended two years later when the analyst who built it has moved on.

**Keep the geocode quality flag alongside every assigned exposure value.** The assigned column should never travel without the match type that produced it, because downstream sensitivity analyses — restricting to rooftop-level matches, for example — become impossible once the flag is dropped.

**Make the run reproducible end to end.** Sort inputs on a stable key, seed every stochastic step, pin the library versions, and record them in the output metadata. The automation patterns for doing this on a schedule are in [Surveillance Pipeline Automation & Spatial Data Quality](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/).

## Production Implementation Checklist

- [ ] All monitors, rasters and addresses reprojected to one metric coordinate reference system before any distance or buffer operation
- [ ] Averaging window and completeness rule fixed in configuration, with the count of sites dropped by the rule recorded
- [ ] Monitor network geometry reviewed for gaps wider than the estimated correlation range
- [ ] Raster nodata values declared, band alignment confirmed, and scale factors applied before any statistic
- [ ] Model family chosen from the pollutant behaviour and network density, and the choice written down with its reason
- [ ] Variable selection performed inside each cross-validation fold, never on the full dataset first
- [ ] Surface validated by leave-one-site-out or spatially blocked folds, with error, bias and fit reported in the units of the exposure
- [ ] Prediction variance carried through assignment and into the health model rather than discarded at the join
- [ ] Geocode match type retained next to every assigned exposure value for sensitivity analysis
- [ ] Exposure join to the case table executed as a separate logged step in the protected environment
- [ ] Per-address exposure intermediates dropped in the same transaction unless retention is explicitly authorized
- [ ] Surface serialized with a prediction variance band and full provenance metadata attached
- [ ] Configuration hashed into the output so the released surface maps to exactly one run

## Frequently Asked Questions

**Do I need an exposure surface at all, or can I just use the nearest monitor?**
Nearest-monitor assignment is a valid method and it is honest about what it is — but it produces large, spatially structured error as soon as residences sit far from the network, and it creates artificial discontinuities along the boundaries where the nearest monitor changes. It is reasonable for a coarse screening analysis in a dense urban network. It is not reasonable for a state-wide cohort, where most people live nowhere near a site.

**Which family should I choose for a traffic-related pollutant?**
Land-use regression, or a hybrid that adds land-use predictors to a geostatistical model. Traffic pollutants fall off steeply within a few hundred metres of a road, so a smooth interpolated surface fitted to regulatory monitors — which are usually sited away from roadsides on purpose — systematically misses exactly the gradient the study is about.

**How much does exposure error actually change a health effect estimate?**
Enough to reverse a conclusion. Classical error, where the assigned value scatters around the true personal exposure, attenuates the estimate toward the null roughly in proportion to the share of variance that is error. Berkson-type error, which is what area-level assignment mostly produces, leaves the estimate roughly unbiased but widens its confidence interval. Knowing which structure dominates is the reason the measurement-error topic exists.

**Can I reuse a published national exposure surface instead of building my own?**
Often yes, and it is usually the better choice for a regional pollutant. What you must not do is inherit it without inheriting its validation: check its reported out-of-sample error in your study area specifically, confirm the averaging window matches your outcome window, and confirm its resolution is finer than the geographic variation you intend to estimate.

**What resolution does the surface need to be?**
Finer than the exposure contrast you are trying to detect and no finer than your address data can support. A 1 km surface cannot express a roadside gradient; a 30 m surface assigned to ZIP-code centroids expresses nothing at all. Match the resolution to the weaker of the two constraints and say which one is binding.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Build and Validate an Environmental Exposure Surface for a Health Study",
  "description": "Turn sparse monitors, satellite rasters and land-use data into a defensible per-residence exposure value with honest cross-validation and a carried uncertainty budget.",
  "step": [
    { "@type": "HowToStep", "name": "Harmonize the inputs", "text": "Reproject monitors, rasters and addresses to one metric coordinate reference system, fix the averaging window and completeness rule, and confirm raster nodata, alignment and scale factors." },
    { "@type": "HowToStep", "name": "Choose the modeling family", "text": "Select geostatistical interpolation for smooth regional fields, land-use regression for street-scale gradients, remote-sensing indices for land-surface properties, and proximity metrics where no measurement network exists." },
    { "@type": "HowToStep", "name": "Fit and cross-validate", "text": "Fit the surface and validate it with leave-one-site-out or spatially blocked folds, performing any variable selection inside each fold, and report error, bias and fit in the units of the exposure." },
    { "@type": "HowToStep", "name": "Assign to residences", "text": "Join the surface to geocoded residences with buffers or zonal statistics inside the protected environment, retaining the geocode match type next to every assigned value." },
    { "@type": "HowToStep", "name": "Carry the uncertainty", "text": "Propagate prediction variance into the health model rather than treating predicted exposure as measured, and document the error structure that dominates." },
    { "@type": "HowToStep", "name": "Serialize with provenance", "text": "Write the surface with a prediction variance band, source vintages, model coefficients, cross-validation statistics and a configuration hash so the product can be regenerated exactly." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Do I need an exposure surface at all, or can I just use the nearest monitor?", "acceptedAnswer": { "@type": "Answer", "text": "Nearest-monitor assignment is honest about what it is but produces large, spatially structured error once residences sit far from the network, and it creates artificial discontinuities where the nearest monitor changes. It suits coarse screening in a dense urban network, not a state-wide cohort." } },
    { "@type": "Question", "name": "Which family should I choose for a traffic-related pollutant?", "acceptedAnswer": { "@type": "Answer", "text": "Land-use regression, or a hybrid adding land-use predictors to a geostatistical model. Traffic pollutants fall off steeply within a few hundred metres of a road, so a smooth surface fitted to regulatory monitors sited away from roadsides misses the gradient the study is about." } },
    { "@type": "Question", "name": "How much does exposure error actually change a health effect estimate?", "acceptedAnswer": { "@type": "Answer", "text": "Enough to reverse a conclusion. Classical error attenuates the estimate toward the null roughly in proportion to the error share of variance, while Berkson-type error from area-level assignment leaves the estimate roughly unbiased but widens its confidence interval." } },
    { "@type": "Question", "name": "Can I reuse a published national exposure surface instead of building my own?", "acceptedAnswer": { "@type": "Answer", "text": "Often yes for a regional pollutant, but inherit its validation too: check its reported out-of-sample error in your study area, confirm the averaging window matches your outcome window, and confirm the resolution is finer than the variation you intend to estimate." } },
    { "@type": "Question", "name": "What resolution does the exposure surface need to be?", "acceptedAnswer": { "@type": "Answer", "text": "Finer than the exposure contrast you want to detect and no finer than the address data supports. A one-kilometre surface cannot express a roadside gradient, and a thirty-metre surface assigned to ZIP centroids expresses nothing. Match the weaker constraint and state which one binds." } }
  ]
}
</script>

## Related Topics

- [Interpolating Environmental Exposure Surfaces](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-surface-interpolation/) — geostatistical prediction from a monitor network, with the variance that comes free with it.
- [Land-Use Regression for Air Pollution Exposure](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/land-use-regression-models/) — predicting street-scale gradients from the built environment when smoothness is the wrong assumption.
- [Assigning Exposure to Residential Locations](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/) — the join where surface quality meets geocode quality.
- [Exposure Measurement Error & Uncertainty](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/exposure-measurement-error/) — what predicted exposure does to a health effect estimate, and how to account for it.
- [Remote Sensing Indices for Health Studies](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/remote-sensing-indices-for-health/) — greenness, surface temperature and heat metrics derived from satellite imagery.
