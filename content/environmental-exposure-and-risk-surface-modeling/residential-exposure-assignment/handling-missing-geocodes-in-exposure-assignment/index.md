---
title: "Handling Missing Geocodes in Exposure Assignment"
description: "Records that failed to geocode are not missing at random. Diagnosing the pattern, choosing between exclusion, coarse assignment and multiple imputation, and reporting the sensitivity of the result to whichever you pick."
slug: "handling-missing-geocodes-in-exposure-assignment"
type: "howto"
breadcrumb: "Missing Geocodes"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Handling Missing Geocodes in Exposure Assignment

This guide, part of [Assigning Exposure to Residential Locations](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/), deals with the fraction of every surveillance file that has no usable coordinate — typically 3% to 15% — and the three defensible things you can do about it.

## Problem Context & Constraints

Geocoding fails for structural reasons, not random ones. Rural route addresses have no street number to match. Post office boxes point to a facility. New construction is absent from an address reference with an older vintage. Multi-unit buildings match the building, not the unit, which is usually fine for exposure and not for anything else. Non-standard address formats, common in some communities and among recent arrivals, fail at higher rates.

Every one of those failure modes correlates with something a health study cares about — rurality, housing tenure, income, recency of arrival. So the records without a coordinate differ systematically from the records with one, and the default treatment of dropping them is a non-random exclusion applied silently.

The size of the problem is easy to underestimate because it compounds. A 92% geocoding success rate looks healthy. Combined with a requirement for a rooftop or parcel match, it may leave 70% of records assignable, and if the analysis also requires a residential history it may leave 45%. Each filter is individually reasonable; together they define a study population that no longer resembles the one the surveillance system covers.

Three options exist, and the choice must be justified rather than defaulted to. **Complete-case exclusion** is defensible only if you can show the missingness is unrelated to the outcome. **Coarse assignment** uses the best geography available — a ZIP code, a county — and accepts an area-level exposure for those records. **Multiple imputation** samples plausible locations within the known containing geography and propagates the uncertainty into the estimate.

<svg viewBox="0 0 780 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three strategies for unassignable records with what each assumes and what it costs" style="width:100%;max-width:780px;display:block;margin:1.5rem auto">
  <title>Three Strategies and the Assumption Each One Makes</title>
  <desc>Three options laid out side by side for records with no usable geocode. Complete-case exclusion drops them, assumes the missingness is unrelated to both exposure and outcome, and costs external validity when that assumption fails. Coarse assignment gives them an area-level exposure from the containing ZIP code or county, assumes the area mean is a reasonable proxy, and costs contrast because everyone in the area receives the same value. Multiple imputation samples plausible locations inside the known containing geography and pools across draws, assumes the within-area population distribution is known, and costs implementation effort while being the only option that propagates the uncertainty.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="390" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Every option makes an assumption — state which one you chose</text>
  <rect x="26" y="46" width="232" height="182" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="142" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Exclude</text>
  <text x="142" y="98" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">assumes: missing at random</text>
  <text x="142" y="116" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">with respect to the outcome</text>
  <text x="142" y="146" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">costs: external validity</text>
  <text x="142" y="172" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">defensible only with evidence,</text>
  <text x="142" y="190" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">never as a default</text>
  <text x="142" y="214" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">the most common choice</text>
  <rect x="274" y="46" width="232" height="182" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="390" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Coarse assignment</text>
  <text x="390" y="98" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">assumes: the area mean is</text>
  <text x="390" y="116" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">a reasonable proxy</text>
  <text x="390" y="146" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">costs: exposure contrast</text>
  <text x="390" y="172" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">everyone in the area gets</text>
  <text x="390" y="190" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">the same number</text>
  <text x="390" y="214" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">keeps the records in the study</text>
  <rect x="522" y="46" width="232" height="182" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="638" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Multiple imputation</text>
  <text x="638" y="98" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">assumes: the within-area</text>
  <text x="638" y="116" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">population surface is known</text>
  <text x="638" y="146" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">costs: implementation effort</text>
  <text x="638" y="172" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">the only option that carries</text>
  <text x="638" y="190" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">the uncertainty forward</text>
  <text x="638" y="214" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">widens the interval honestly</text>
  <text x="390" y="266" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.8">Run at least two and report both — the difference is the sensitivity to the choice</text>
  <text x="390" y="294" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.72">If exclusion and imputation disagree materially, the missingness is doing the work</text>
</svg>

## Prerequisites

- `python` 3.11
- `numpy` 1.26.4, `pandas` 2.2.2, `geopandas` 0.14.4
- Case records with geocode match type and, for unmatched records, the coarsest known geography — a ZIP code, tract or county
- A population raster or block-level population for the containing geography
- An exposure surface covering the whole study area

## Step-by-Step Solution

Start by diagnosing the missingness pattern, then implement the strategy chosen from that diagnosis, and report the alternatives alongside.

```python
# Diagnose geocode missingness and impute exposure for unassignable records.
# Pinned: numpy==1.26.4, pandas==2.2.2, geopandas==0.14.4
import logging

import numpy as np
import pandas as pd
import geopandas as gpd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("exposure.missing")

SEED = 20260918


def missingness_profile(cases: pd.DataFrame, assignable_col: str,
                        covariates: list[str]) -> pd.DataFrame:
    """Compare assignable and unassignable records on every covariate available."""
    rows = []
    a = cases[cases[assignable_col]]
    u = cases[~cases[assignable_col]]
    for c in covariates:
        if pd.api.types.is_numeric_dtype(cases[c]):
            rows.append({"covariate": c, "assignable": float(a[c].mean()),
                         "unassignable": float(u[c].mean()),
                         "kind": "mean"})
        else:
            top = cases[c].mode().iat[0]
            rows.append({"covariate": c, "assignable": float((a[c] == top).mean()),
                         "unassignable": float((u[c] == top).mean()),
                         "kind": f"share_{top}"})
    df = pd.DataFrame(rows)
    df["difference"] = df["unassignable"] - df["assignable"]
    log.info("missingness: %d/%d unassignable (%.1f%%); largest covariate gap: %s",
             len(u), len(cases), 100.0 * len(u) / len(cases),
             df.reindex(df["difference"].abs().sort_values(ascending=False).index)
               .iloc[0]["covariate"])
    return df


def impute_exposure(unassignable: pd.DataFrame, areas: gpd.GeoDataFrame,
                    pop_points: gpd.GeoDataFrame, exposure_at: callable,
                    n_draws: int = 20) -> pd.DataFrame:
    """Sample plausible residences inside the known area, weighted by population.

    unassignable: study_id, area_id (the coarsest geography actually known)
    pop_points:   candidate residential locations with a 'weight' column and area_id
    exposure_at:  callable(GeoDataFrame) -> array of exposure values
    """
    rng = np.random.default_rng(SEED)
    by_area = {a: g for a, g in pop_points.groupby("area_id")}
    draws = []
    for d in range(n_draws):
        picks = []
        for rec in unassignable.sort_values("study_id").itertuples():
            pool = by_area.get(rec.area_id)
            if pool is None or len(pool) == 0:
                picks.append(None)
                continue
            w = pool["weight"].to_numpy(float)
            w = w / w.sum()
            picks.append(pool.iloc[rng.choice(len(pool), p=w)].geometry)
        gdf = gpd.GeoDataFrame({"study_id": unassignable.sort_values("study_id")["study_id"]},
                               geometry=picks, crs=pop_points.crs)
        vals = exposure_at(gdf)
        draws.append(pd.DataFrame({"study_id": gdf["study_id"], "draw": d,
                                   "exposure": vals}))
    out = pd.concat(draws, ignore_index=True)
    summary = out.groupby("study_id")["exposure"].agg(["mean", "std", "count"])
    log.info("imputed %d records over %d draws; median within-record sd=%.4f",
             len(summary), n_draws, float(summary["std"].median()))
    return out
```

The missingness profile is the step that decides everything downstream and is skipped most often. It compares assignable and unassignable records on every covariate the file contains — age, sex, rurality, case status, reporting source. A profile where the two groups look alike on everything supports complete-case analysis. A profile where unassignable records are twice as likely to be rural, which is the usual result, does not.

The imputation draws a *different* plausible location on each draw and computes the exposure there, so the between-draw variation in the pooled estimate reflects the genuine uncertainty about where the person lived. Assigning the area mean once, by contrast, pretends that location is known to be the average. The distinction matters most where exposure varies sharply within the area, which is exactly where the assignment was needed.

<svg viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Effect estimate and interval under complete-case, coarse assignment and multiple imputation" style="width:100%;max-width:720px;display:block;margin:1.75rem auto">
  <title>Comparing the Three Strategies on One Analysis</title>
  <desc>Three effect estimates with confidence intervals from the same study, differing only in how unassignable records were handled. The complete-case estimate is the largest with the narrowest interval, but rests on the smallest and least representative sample. The coarse assignment estimate is smaller because everyone in an area shares one exposure value, diluting the contrast, and its interval is similar in width. The multiple imputation estimate lies between the other two with a visibly wider interval that reflects the uncertainty about where the unassignable records actually lived. A note states that reporting all three is the point.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="360" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Same data, three handling rules, three different published numbers</text>
  <line x1="220" y1="52" x2="220" y2="224" stroke="currentColor" stroke-width="1.2" opacity="0.45" stroke-dasharray="6 4"/>
  <text x="220" y="244" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">no effect</text>
  <text x="196" y="86" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">complete case</text>
  <line x1="386" y1="82" x2="556" y2="82" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <circle cx="470" cy="82" r="5" fill="currentColor"/>
  <text x="576" y="86" font-size="9" fill="currentColor" opacity="0.75">n = 41 200</text>
  <text x="196" y="140" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">coarse assignment</text>
  <line x1="344" y1="136" x2="498" y2="136" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <circle cx="420" cy="136" r="5" fill="currentColor"/>
  <text x="576" y="140" font-size="9" fill="currentColor" opacity="0.75">n = 48 900</text>
  <text x="196" y="194" text-anchor="end" font-size="10" font-weight="700" fill="currentColor">multiple imputation</text>
  <line x1="322" y1="190" x2="562" y2="190" stroke="currentColor" stroke-width="2.4" opacity="0.95"/>
  <circle cx="442" cy="190" r="5.5" fill="currentColor"/>
  <text x="576" y="194" font-size="9" fill="currentColor" opacity="0.75">n = 48 900</text>
  <text x="360" y="272" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">The wider interval is not a worse result — it is the honest one</text>
  <text x="360" y="290" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">the narrow complete-case interval hides the uncertainty rather than removing it</text>
</svg>

## Validation & Edge Cases

**A containing geography that is too large to impute within.** If the only known geography is a county, sampling within it produces draws that are nearly unrelated to the truth, and the imputation degenerates to a noisy version of coarse assignment. Set a maximum area above which imputation is not attempted.

**Population weights that are the wrong vintage.** Imputing 2010 residential locations for a 2023 record puts people in subdivisions that did not exist, or misses ones that do. Match the population surface vintage to the record.

**Records with no geography at all.** Some have neither coordinate nor area. These cannot be imputed by any method and must be excluded, counted and reported separately from the imputable ones.

**Imputation used to rescue a very high missing fraction.** Above roughly a quarter of records, the imputed values dominate the exposure distribution and the analysis is largely modelling assumptions. Improve the geocoding first — address normalisation and a second reference source usually recover a large share.

**Imputation that ignores what else is known about the record.** A record with no coordinate often
still carries a reported city, a school district, or a facility of diagnosis. Sampling uniformly
across the whole county when the city is known throws away real information and widens the interval
past what the data justify. Build the sampling pool from the narrowest geography actually present
per record, and record which geography each imputation used, because the mix of narrow and wide
pools determines how much of the final interval is genuine uncertainty.

**Treating the exclusion as reversible later.** Excluded records are usually dropped early, in an
extract step, and by the time the analysis is written the counts have been lost. Keep the
unassignable records in the analytic file with a null exposure and an explicit reason code rather
than filtering them out, so the profile can be regenerated at any point and the sensitivity analysis
does not require re-running the geocoder.

**Failing to pool correctly.** The point of multiple imputation is that the between-draw variance enters the standard error. Averaging the draws into a single exposure column and fitting once throws that away and reports a complete-case interval on imputed data.

```text
INFO exposure.missing missingness: 6142/48900 unassignable (12.6%); largest covariate gap: rural
INFO exposure.missing imputed 6142 records over 20 draws; median within-record sd=1.8830
```

The narrow-pool refinement is worth showing, because it is the difference between an imputation that uses what is known and one that discards it:

<svg viewBox="0 0 740 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Imputation pools of decreasing size from county to city to school district, with the spread of imputed exposure narrowing" style="width:100%;max-width:740px;display:block;margin:1.75rem auto">
  <title>Sample From the Narrowest Geography You Actually Know</title>
  <desc>Three nested sampling pools for an unassignable record: the whole county, the reported city within it, and the school district within the city. Beside each pool is the spread of imputed exposure values drawn from it. The county pool produces a wide spread because it mixes very different environments; the city pool is narrower; the school district pool is narrowest. Using the county when the city is known inflates the interval without any justification in the data.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="370" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A wider pool is not more cautious, it is less informed</text>
  <rect x="40" y="50" width="280" height="190" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="180" y="70" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">county</text>
  <rect x="80" y="84" width="200" height="140" rx="7" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.4" opacity="0.65"/>
  <text x="180" y="104" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">reported city</text>
  <rect x="130" y="120" width="100" height="84" rx="6" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="180" y="166" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">school district</text>
  <line x1="380" y1="80" x2="680" y2="80" stroke="currentColor" stroke-width="7" opacity="0.18"/>
  <text x="530" y="70" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">county pool: widest spread</text>
  <line x1="440" y1="140" x2="620" y2="140" stroke="currentColor" stroke-width="7" opacity="0.28"/>
  <text x="530" y="130" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.85">city pool</text>
  <line x1="490" y1="200" x2="570" y2="200" stroke="currentColor" stroke-width="7" opacity="0.4"/>
  <text x="530" y="190" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">district pool: narrowest</text>
  <text x="530" y="226" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">spread of imputed exposure</text>
  <text x="370" y="266" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">Record which geography each record's imputation used</text>
</svg>

## Compliance Notes

Record the geocode success rate by match type, the definition of assignable used for this analysis, the missingness profile table comparing assignable and unassignable records on every available covariate, the strategy chosen with its justification, the imputation seed, draw count and population surface vintage, and the results of every strategy that was run.

Report the missingness profile in any published methods section. A study that states only its final sample size has not given a reader the means to judge who is missing from it, and in exposure work the missing are reliably the rural, the recently arrived and the poorly housed — precisely the groups an environmental justice analysis exists to describe.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Handle Records With No Usable Geocode in an Exposure Analysis",
  "description": "Diagnose whether geocode missingness is related to the outcome, choose between exclusion, coarse assignment and multiple imputation, and report the sensitivity of the result to that choice.",
  "step": [
    { "@type": "HowToStep", "name": "Profile the missingness", "text": "Compare assignable and unassignable records on every covariate in the file, including case status and rurality, before choosing a strategy." },
    { "@type": "HowToStep", "name": "Define assignable explicitly", "text": "State which geocode match types count as assignable for this exposure, since the threshold differs between a regional and a street-scale pollutant." },
    { "@type": "HowToStep", "name": "Impute within the known geography", "text": "Sample plausible residential locations inside the coarsest known area, weighted by a vintage-matched population surface, with a fixed seed." },
    { "@type": "HowToStep", "name": "Pool across draws", "text": "Fit the health model on each draw and pool so that between-draw variance enters the standard error, rather than averaging the draws into one column." },
    { "@type": "HowToStep", "name": "Bound the method", "text": "Refuse imputation where the containing geography is too large or the missing fraction too high, and improve the geocoding instead." },
    { "@type": "HowToStep", "name": "Report every strategy run", "text": "Publish the complete-case, coarse and imputed estimates together, with the missingness profile, so a reader can see how much the handling rule drove the result." }
  ]
}
</script>

## Related Topics

- [Assigning Exposure to Residential Locations](https://www.spatial-epidemiology.org/environmental-exposure-and-risk-surface-modeling/residential-exposure-assignment/) — the parent guide and the match-type rules that define assignability.
- [Measuring Geocoder Match Rate Bias in Surveillance Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/measuring-geocoder-match-rate-bias-in-surveillance-data/) — quantifying who the geocoder fails, upstream of this decision.
- [Handling PO Box and Rural Route Addresses in Case Data](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/handling-po-box-and-rural-route-addresses-in-case-data/) — the largest single source of unassignable records.
