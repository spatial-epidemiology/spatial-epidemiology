---
title: "Spatial Lag and Spatial Error Regression Models"
description: "Fit and choose between spatial lag (SAR) and spatial error (SEM) regression for areal health data using spreg — OLS diagnostics, the Lagrange Multiplier decision procedure, rho/lambda estimates, spillover impacts, and audit controls."
slug: "spatial-lag-and-error-regression"
type: "guide"
breadcrumb: "Spatial Lag & Error Regression"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
titleOverride: "Spatial Lag and Spatial Error Regression Models"
---
# Spatial Lag and Spatial Error Regression Models

This guide is part of the [Disease Clustering & Spatial Statistical Modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/) section and shows how to move from an ordinary least squares (OLS) model of area-level health rates to a global spatial regression when the OLS residuals are spatially autocorrelated. When neighbouring counties share unexplained variation, OLS violates the independence assumption, its standard errors are wrong, and any coefficient you report to a program office is indefensible. The fix is to model the spatial process explicitly — as a spatial lag (SAR) of the outcome, or as spatially correlated error — and to let the Lagrange Multiplier tests decide which.

Two model families answer two different substantive questions, and confusing them is the most common mistake in applied spatial epidemiology. A spatial lag model says the outcome in one unit is *caused* by the outcome in its neighbours — a genuine spillover or contagion process. A spatial error model says nothing spills over; instead an omitted, spatially-structured covariate leaves a footprint in the residuals — a nuisance to be absorbed, not a mechanism to be interpreted. The whole decision procedure below exists to keep those two stories separate.

<svg viewBox="0 0 720 620" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Lagrange Multiplier decision tree for selecting between OLS, spatial lag, and spatial error models" style="width:100%;max-width:720px;display:block;margin:1.5rem auto">
  <title>LM-Based Model-Selection Decision Tree</title>
  <desc>A top-down decision tree. Start by fitting OLS with Lagrange Multiplier diagnostics. First decision: is any LM test significant? If no, keep OLS. If yes, second decision: are both the LM-lag and LM-error tests significant? If only one is significant, fit that single indicated model, the spatial lag if LM-lag is significant or the spatial error if LM-error is significant. If both are significant, third decision: use the robust LM tests — if robust LM-lag exceeds robust LM-error, fit the spatial lag (SAR) model y equals rho W y plus X beta plus epsilon; otherwise fit the spatial error (SEM) model where the disturbance u equals lambda W u plus epsilon.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="lm-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <rect x="175" y="16" width="150" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="250" y="36" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Fit OLS</text>
  <text x="250" y="51" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">+ LM diagnostics</text>
  <line x1="250" y1="60" x2="250" y2="92" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#lm-arr)"/>
  <polygon points="250,92 340,131 250,170 160,131" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="250" y="127" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Any LM</text>
  <text x="250" y="141" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">significant?</text>
  <line x1="340" y1="131" x2="470" y2="131" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#lm-arr)"/>
  <text x="405" y="123" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.62">no</text>
  <rect x="470" y="109" width="200" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="570" y="129" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Keep OLS</text>
  <text x="570" y="144" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">no spatial term needed</text>
  <line x1="250" y1="170" x2="250" y2="212" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#lm-arr)"/>
  <text x="258" y="193" text-anchor="start" font-size="9" fill="currentColor" opacity="0.62">yes</text>
  <polygon points="250,212 340,251 250,290 160,251" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="250" y="247" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Both LM</text>
  <text x="250" y="261" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">significant?</text>
  <line x1="340" y1="251" x2="470" y2="251" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#lm-arr)"/>
  <text x="405" y="243" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.62">one only</text>
  <rect x="470" y="225" width="210" height="52" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="575" y="245" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Fit the single</text>
  <text x="575" y="259" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">significant model</text>
  <text x="575" y="272" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">LM-lag &#8594; SAR · LM-error &#8594; SEM</text>
  <line x1="250" y1="290" x2="250" y2="326" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#lm-arr)"/>
  <text x="258" y="311" text-anchor="start" font-size="9" fill="currentColor" opacity="0.62">yes</text>
  <polygon points="250,326 345,370 250,414 155,370" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="250" y="366" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Robust LM:</text>
  <text x="250" y="380" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">lag &gt; error?</text>
  <line x1="345" y1="370" x2="460" y2="370" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#lm-arr)"/>
  <text x="402" y="362" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.62">yes</text>
  <rect x="460" y="346" width="230" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="575" y="366" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Spatial Lag (SAR)</text>
  <text x="575" y="382" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">y = &#961;Wy + X&#946; + &#949;</text>
  <line x1="250" y1="414" x2="250" y2="468" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#lm-arr)"/>
  <text x="258" y="444" text-anchor="start" font-size="9" fill="currentColor" opacity="0.62">no</text>
  <rect x="135" y="468" width="230" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="250" y="488" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Spatial Error (SEM)</text>
  <text x="250" y="504" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">u = &#955;Wu + &#949;</text>
  <text x="360" y="566" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.65" font-weight="600">LM decision procedure — robust LM tests break the tie when both classic tests reject</text>
</svg>

## Concept & Epidemiological Alignment

Areal health models — a county-level rate of low birth weight regressed on poverty, insurance coverage, and provider density — routinely produce residuals that are not independent. Two adjacent counties share commuting zones, media markets, hospital referral regions, and unmeasured environmental exposures, so what one model row gets wrong the next row tends to get wrong in the same direction. OLS assumes $\varepsilon_i$ are independent and identically distributed; spatially autocorrelated residuals break that assumption, deflate the estimated standard errors, and inflate the apparent significance of your covariates. A coefficient that looks decisive under OLS may be an artifact of counting the same spatial signal many times.

Global spatial regression repairs this by adding one spatial parameter to the model. The two canonical forms differ in *where* the spatial dependence enters. The spatial lag, or spatial autoregressive (SAR), model puts a spatially-lagged dependent term on the right-hand side:

$$y = \rho W y + X\beta + \varepsilon, \qquad \varepsilon \sim N(0, \sigma^2 I)$$

Here $W$ is a row-standardized [spatial weights matrix](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/), $Wy$ is the average outcome among each unit's neighbours, and $\rho$ measures how strongly a unit's own outcome responds to its neighbours' outcomes. Because $y$ appears on both sides, the reduced form is $y = (I - \rho W)^{-1}(X\beta + \varepsilon)$, which means a change in a covariate in one county propagates through the entire connected system. That propagation is the substantive claim of the lag model: the outcome is *contagious*. Vaccine-hesitancy clustering, communicable-disease incidence, and behaviourally-diffusing risk factors are the cases where a lag term is theoretically justified.

The spatial error, or spatial error model (SEM), instead leaves the mean structure alone and moves the spatial dependence into the disturbance:

$$y = X\beta + u, \qquad u = \lambda W u + \varepsilon, \qquad \varepsilon \sim N(0, \sigma^2 I)$$

Now $\lambda$ measures spatial correlation among the *errors*, not the outcomes. This is the model to reach for when the clustering you see is a symptom of a missing covariate — a regional pollution gradient, an unmeasured cultural boundary, a data-collection artifact that follows administrative geography. Nothing spills over in any causal sense; the spatial term is a nuisance correction that restores valid standard errors on $\beta$ without changing their interpretation. Getting this distinction wrong is not a rounding error: reporting a lag "spillover" when the truth is an omitted variable manufactures a causal story out of a data gap.

Both models are *global* — a single $\rho$ or $\lambda$ describes the whole study area. When the relationship between covariates and outcome itself varies across space, you want a local method instead; [geographically weighted regression](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/) estimates a separate coefficient surface per location and answers a different question ("where does this predictor matter more?") than the global spillover-versus-nuisance question these two models settle.

## The Lagrange Multiplier Decision Procedure

You do not choose between lag and error by taste; you choose by the Lagrange Multiplier (LM) test battery that Luc Anselin formalized, run on the OLS residuals before you fit any spatial model. The LM tests ask, one at a time, whether adding a lag term ($\text{LM}_{\rho}$) or an error term ($\text{LM}_{\lambda}$) would significantly improve the fit. Their weakness is that each classic test is sensitive to the *other* form of misspecification — a true error process will often make the LM-lag test reject too, and vice versa. The robust variants ($\text{RLM}_{\rho}$, $\text{RLM}_{\lambda}$) correct each test for the possible presence of the other, and they are the tie-breaker when both classic tests are significant.

The decision follows a fixed rule so it can be automated and audited rather than argued:

| Classic LM-lag | Classic LM-error | Robust LM-lag | Robust LM-error | Indicated model |
|---|---|---|---|---|
| not sig. | not sig. | — | — | Keep OLS — no spatial term justified |
| significant | not sig. | — | — | Spatial lag (SAR) |
| not sig. | significant | — | — | Spatial error (SEM) |
| significant | significant | significant | not sig. | Spatial lag (SAR) |
| significant | significant | not sig. | significant | Spatial error (SEM) |
| significant | significant | significant | significant | Compare robust magnitudes; consider a combined SARAR model |

This table is the operational heart of the section, and the two guides below drill into the halves that trip people up most: [diagnosing spatial autocorrelation in regression residuals](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/diagnosing-spatial-autocorrelation-in-regression-residuals/) covers reading the LM battery and Moran's I of the residuals correctly, and [choosing between spatial lag and error models](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/choosing-between-spatial-lag-and-error-models/) covers applying the robust-LM tie-breaker and reconciling it with the substantive question. The residual autocorrelation itself is quantified with [Moran's I on the OLS residuals](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/), which is the smoke that tells you to run the LM tests in the first place.

## Spatial Data Prerequisites

Every number in this section is downstream of the weights matrix, so it must be built, versioned, and justified before a single model runs. The weights object $W$ encodes who neighbours whom; change it from queen contiguity to a distance band and $\rho$, $\lambda$, and every LM statistic change with it. Fix the following before modelling:

- **A single projected CRS.** Contiguity is topological and safe on any CRS, but any distance- or k-nearest-based weights must be computed on a projected, distance-preserving CRS — EPSG:5070 for CONUS-wide work — not on WGS84 degrees.
- **Row-standardized weights.** Standardize $W$ so each row sums to one; then $Wy$ is a neighbour *average* and $\rho$ is bounded in an interpretable range. Record the transform (`transform="r"`) in the run metadata.
- **Valid, gap-free topology.** A single fractured shared boundary drops a genuine neighbour link and biases the autocorrelation downward. Assert geometry validity and handle island polygons explicitly rather than letting them become disconnected rows.
- **A modelled outcome that matches the geometry.** Rates per administrative unit pair with contiguity weights; the response and every covariate must be aligned to the same stable unit ID before the design matrix is assembled.

The construction choices — contiguity order, k, distance band, island handling — are the subject of a dedicated guide; the constraint here is only that the *same* weights object feeds the OLS diagnostics and the spatial model, because comparing an LM test built on one $W$ against a model fit on another is a silent invalidation.

## Production Implementation

The workflow is fixed: fit OLS in `spreg` with `spat_diag=True` and `moran=True`, read the LM battery, then fit exactly the model the battery indicates. The code below loads areal data, builds queen-contiguity weights, runs the diagnostics, applies the decision rule programmatically, and reports $\rho$ or $\lambda$ with a scalar impact summary. Every step logs a structured line for the audit trail.

```python
# Pinned: spreg==1.4.0, libpysal==4.12.1, geopandas==0.14.4, numpy==1.26.4
import logging
import json
import numpy as np
import geopandas as gpd
from libpysal.weights import Queen
from spreg import OLS, GM_Lag, GM_Error_Het

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("spreg.select")

ALPHA = 0.05  # significance threshold; justify in the run record, do not tune post hoc

def load_areal(path, y_col, x_cols, crs="EPSG:5070"):
    """Load areal health data, project, and enforce a stable row order."""
    gdf = gpd.read_file(path).to_crs(crs)
    if not gdf.is_valid.all():
        raise ValueError("Invalid geometries; heal topology before building weights.")
    gdf = gdf.sort_values("geoid").reset_index(drop=True)  # stable => reproducible W
    y = gdf[[y_col]].to_numpy(float)
    X = gdf[x_cols].to_numpy(float)
    return gdf, y, X

def build_weights(gdf):
    """Row-standardized queen contiguity; islands must be resolved upstream."""
    w = Queen.from_dataframe(gdf, use_index=True)
    if w.islands:
        raise ValueError(f"{len(w.islands)} island polygons; resolve before modelling.")
    w.transform = "r"  # row-standardize: Wy is a neighbour average
    return w

def ols_diagnostics(y, X, w, x_names):
    """OLS with the full LM spatial-diagnostic battery on the residuals."""
    m = OLS(y, X, w=w, spat_diag=True, moran=True,
            name_y="rate", name_x=x_names)
    diag = {
        "moran_res_I": float(m.moran_res[0]), "moran_res_p": float(m.moran_res[2]),
        "lm_lag": float(m.lm_lag[0]),   "lm_lag_p": float(m.lm_lag[1]),
        "lm_error": float(m.lm_error[0]), "lm_error_p": float(m.lm_error[1]),
        "rlm_lag": float(m.rlm_lag[0]),   "rlm_lag_p": float(m.rlm_lag[1]),
        "rlm_error": float(m.rlm_error[0]), "rlm_error_p": float(m.rlm_error[1]),
    }
    log.info("ols_diagnostics=%s", json.dumps(diag))
    return m, diag

def choose_model(diag, alpha=ALPHA):
    """Apply the Anselin LM decision rule; returns 'ols' | 'lag' | 'error' | 'both'."""
    lag_sig = diag["lm_lag_p"] < alpha
    err_sig = diag["lm_error_p"] < alpha
    if not lag_sig and not err_sig:
        return "ols"
    if lag_sig and not err_sig:
        return "lag"
    if err_sig and not lag_sig:
        return "error"
    # both classic tests reject -> defer to the robust variants
    rlag_sig = diag["rlm_lag_p"] < alpha
    rerr_sig = diag["rlm_error_p"] < alpha
    if rlag_sig and not rerr_sig:
        return "lag"
    if rerr_sig and not rlag_sig:
        return "error"
    return "both"  # ambiguous: compare magnitudes / consider SARAR

def total_impact_lag(model):
    """Average total impact of each X in a lag model: beta / (1 - rho).

    In a lag model the marginal effect of X on y is NOT beta; a change
    propagates through (I - rho W)^-1, so the scalar summary divides by (1 - rho).
    """
    rho = float(model.rho)
    betas = model.betas[1:-1].ravel()  # drop intercept and the trailing rho
    return rho, betas / (1.0 - rho)

def run(path, y_col, x_cols):
    gdf, y, X = load_areal(path, y_col, x_cols)
    w = build_weights(gdf)
    ols, diag = ols_diagnostics(y, X, w, x_names=list(x_cols))
    choice = choose_model(diag)
    log.info("indicated_model=%s (residual Moran's I p=%.4g)", choice, diag["moran_res_p"])

    if choice == "ols":
        return {"model": "ols", "result": ols}
    if choice in ("lag", "both"):
        m = GM_Lag(y, X, w=w, name_y="rate", name_x=list(x_cols))
        rho, impacts = total_impact_lag(m)
        log.info("GM_Lag rho=%.4f total_impacts=%s", rho, np.round(impacts, 5).tolist())
        return {"model": "lag", "result": m, "rho": rho, "impacts": impacts}
    # error path — use the heteroskedasticity-robust GMM error estimator by default
    m = GM_Error_Het(y, X, w=w, name_y="rate", name_x=list(x_cols))
    lam = float(m.betas[-1][0])
    log.info("GM_Error_Het lambda=%.4f", lam)
    return {"model": "error", "result": m, "lambda": lam}
```

Three implementation choices in that code are deliberate and defensible. First, the decision rule is coded, not eyeballed — the same `diag` dictionary that drives the branch is the one written to the audit log, so a reviewer sees exactly why a lag model was chosen. Second, `total_impact_lag` never reports the raw $\beta$ as a marginal effect; in a lag model the effect of a covariate is diffused through the inverse $(I - \rho W)^{-1}$, and quoting $\beta$ alone understates the true effect and misleads the reader. Third, the error branch defaults to `GM_Error_Het` rather than the homoskedastic estimator, because areal health rates over populations of wildly different size are almost always heteroskedastic, and ignoring that produces error variances — and therefore inference — that are simply wrong.

For maximum-likelihood estimation of the lag model when you need the log-likelihood for an AIC comparison, swap `GM_Lag` for `ML_Lag` (also in `spreg`); the GMM estimators above are faster and robust to non-normal errors, while ML gives you the likelihood-based fit statistics the comparison guide uses.

The choice between the two models is not a statistical preference. It is a claim about what is
physically moving between places, and the two claims are incompatible:

<svg viewBox="0 0 700 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two panels contrasting the spatial lag mechanism, where outcomes influence neighbouring outcomes, with the spatial error mechanism, where an unmeasured smooth covariate correlates the disturbances" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>What Each Model Claims Is Travelling</title>
  <desc>Two panels. In the lag panel, three tract outcomes are linked by arrows running in both directions between them: the outcome in one tract genuinely raises the outcome in its neighbour, as with a transmissible infection or a shared clinic. In the error panel, the three tracts' disturbance terms sit on top of a shaded band representing an unmeasured covariate that varies smoothly across space; the tracts are not influencing each other at all, they are responding to the same missing variable.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="sl-arr" markerWidth="8" markerHeight="8" refX="6.5" refY="3.2" orient="auto">
      <path d="M0,0 L0,6.4 L8,3.2 z" fill="currentColor" opacity="0.65"/>
    </marker>
  </defs>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Two mechanisms that produce the same residual map</text>
  <rect x="24" y="52" width="312" height="212" rx="9" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.4"/>
  <rect x="364" y="52" width="312" height="212" rx="9" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.4"/>
  <text x="180" y="76" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Spatial lag &#8212; the outcome spills</text>
  <text x="520" y="76" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Spatial error &#8212; something is missing</text>
  <rect x="48" y="120" width="72" height="52" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <text x="84" y="151" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">y&#8321;</text>
  <rect x="144" y="120" width="72" height="52" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <text x="180" y="151" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">y&#8322;</text>
  <rect x="240" y="120" width="72" height="52" rx="6" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>
  <text x="276" y="151" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">y&#8323;</text>
  <path fill="none" d="M120,134 L142,134" stroke="currentColor" stroke-width="1.6" opacity="0.7" marker-end="url(#sl-arr)"/>
  <path fill="none" d="M144,158 L122,158" stroke="currentColor" stroke-width="1.6" opacity="0.7" marker-end="url(#sl-arr)"/>
  <path fill="none" d="M216,134 L238,134" stroke="currentColor" stroke-width="1.6" opacity="0.7" marker-end="url(#sl-arr)"/>
  <path fill="none" d="M240,158 L218,158" stroke="currentColor" stroke-width="1.6" opacity="0.7" marker-end="url(#sl-arr)"/>
  <text x="180" y="200" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">y = &#961;Wy + X&#946; + &#949;</text>
  <text x="180" y="222" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">transmissible spread, shared clinics,</text>
  <text x="180" y="236" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">commuting, referral networks</text>
  <text x="180" y="254" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">an intervention in one tract moves its neighbours</text>
  <rect x="388" y="104" width="264" height="26" rx="4" fill="currentColor" fill-opacity="0.16" stroke="none"/>
  <text x="520" y="121" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">unmeasured covariate, smooth over space</text>
  <rect x="388" y="140" width="72" height="46" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.65"/>
  <text x="424" y="169" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">&#949;&#8321;</text>
  <rect x="484" y="140" width="72" height="46" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.65"/>
  <text x="520" y="169" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">&#949;&#8322;</text>
  <rect x="580" y="140" width="72" height="46" rx="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.65"/>
  <text x="616" y="169" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">&#949;&#8323;</text>
  <line x1="424" y1="140" x2="424" y2="130" stroke="currentColor" stroke-width="1.3" opacity="0.55" stroke-dasharray="3 2"/>
  <line x1="520" y1="140" x2="520" y2="130" stroke="currentColor" stroke-width="1.3" opacity="0.55" stroke-dasharray="3 2"/>
  <line x1="616" y1="140" x2="616" y2="130" stroke="currentColor" stroke-width="1.3" opacity="0.55" stroke-dasharray="3 2"/>
  <text x="520" y="208" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.8">y = X&#946; + u,  u = &#955;Wu + &#949;</text>
  <text x="520" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">climate, soil, a regional programme,</text>
  <text x="520" y="242" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">an ascertainment gradient</text>
  <text x="520" y="258" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity="0.8">an intervention in one tract moves only that tract</text>
  <text x="350" y="292" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">The last line of each panel is the difference that reaches a policy decision</text>
  <text x="350" y="310" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">which is why the choice cannot be left to whichever model fits marginally better</text>
</svg>

## Parameter Selection & Tuning

The parameters that move the results are not hyperparameters in the machine-learning sense; they are modelling decisions that each need a written justification.

- **The weights specification.** This is the single most consequential choice. Queen contiguity is the sensible default for polygon health data; k-nearest-neighbours guarantees a fixed neighbour count but can link across natural barriers; a distance band respects geography but strands sparse rural units with empty rows. Run the diagnostics under at least two plausible $W$ definitions and confirm the *indicated model* is stable — if the choice between lag and error flips with the weights, neither is well identified.
- **Row standardization.** Keep it on for interpretability. Binary weights make $\rho$ and $\lambda$ scale with neighbour count and are hard to compare across units of differing connectivity.
- **The significance threshold $\alpha$.** Fix it once, in the config, at 0.05 or 0.01, and never lower it after seeing the p-values. Post-hoc threshold tuning to force a preferred model is the spatial-regression equivalent of p-hacking.
- **Estimator family.** GMM (`GM_*`) for speed and robustness to non-normality; ML (`ML_*`) when you need a likelihood for AIC. For the error model prefer the `_Het` variants unless a formal test clears homoskedasticity.

## Edge Cases & Failure Modes

- **Weights misspecification.** A $W$ that is too dense (large distance band, high k) smears real local structure and can wash out a true lag signal; one that is too sparse fractures it. There is no autocorrelation "truth" independent of $W$, so the weights choice must be argued from geography and mobility, then held fixed.
- **Endogeneity in the lag term.** $Wy$ is correlated with the error by construction, so OLS on a lag model is biased and inconsistent — this is exactly why `GM_Lag` uses spatial two-stage least squares with $WX$ as instruments rather than plain OLS. Never fit a lag model by adding $Wy$ as an ordinary regressor.
- **Heteroskedasticity.** Population-weighted rates have variance that scales inversely with the denominator. Standard SEM inference assumes homoskedastic $\varepsilon$; use `GM_Error_Het` to get a heteroskedasticity-consistent $\lambda$ and standard errors, or the reported significance is unreliable.
- **Both robust tests significant.** When $\text{RLM}_{\rho}$ and $\text{RLM}_{\lambda}$ both reject, the process is likely higher-order; a combined SARAR (lag + error) model or a re-examination of the omitted-covariate set is warranted rather than forcing a single term.
- **Residual autocorrelation that survives the fit.** After fitting a lag model, re-test the residuals; a lag term that leaves significant residual Moran's I means the spillover specification did not capture the process and an error component may still be needed.

That difference becomes arithmetic the moment a coefficient is interpreted. Under a lag model the
number the regression prints is not the effect of the covariate:

<svg viewBox="0 0 660 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Decomposition of a spatial lag coefficient into direct, indirect and total effects against the naive ordinary least squares reading" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Direct, Indirect and Total Effects Under a Lag Model</title>
  <desc>Three horizontal bars decomposing the impact of a covariate in a spatial lag model with rho equal to 0.42. The direct effect is 0.42, slightly larger than the fitted beta because a change feeds back through the neighbour graph and returns. The indirect, or spillover, effect is 0.31. The total effect is 0.73. A dashed line marks 0.40, the coefficient an ordinary least squares model would have reported and the number an analyst would wrongly quote as the effect.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">&#961; = 0.42: the fitted &#946; is not the effect of the covariate</text>
  <text x="360" y="52" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">&#946; as OLS would report it = 0.40</text>
  <line x1="360" y1="60" x2="360" y2="236" stroke="currentColor" stroke-width="1.4" opacity="0.55" stroke-dasharray="5 4"/>
  <rect x="120" y="82" width="252" height="30" rx="4" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>
  <text x="16" y="102" font-size="10.5" font-weight="700" fill="currentColor">Direct</text>
  <text x="384" y="102" font-size="10" font-weight="700" fill="currentColor">0.42</text>
  <rect x="120" y="132" width="186" height="30" rx="4" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1" opacity="0.7"/>
  <text x="16" y="152" font-size="10.5" font-weight="700" fill="currentColor">Indirect</text>
  <text x="318" y="152" font-size="10" font-weight="700" fill="currentColor">0.31</text>
  <rect x="120" y="182" width="438" height="30" rx="4" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="1.3" opacity="0.85"/>
  <text x="16" y="202" font-size="10.5" font-weight="700" fill="currentColor">Total</text>
  <text x="570" y="202" font-size="10" font-weight="700" fill="currentColor">0.73</text>
  <line x1="120" y1="236" x2="620" y2="236" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="120" y1="236" x2="120" y2="76" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <text x="120" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="240" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0.2</text>
  <text x="360" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0.4</text>
  <text x="480" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0.6</text>
  <text x="600" y="252" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0.8</text>
  <text x="330" y="276" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Quoting 0.40 understates the policy-relevant total by nearly half</text>
  <text x="330" y="292" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.62">report all three, or the spillover the model was fitted to capture never reaches the reader</text>
</svg>

## Compliance & Audit Controls

A spatial regression that informs resource allocation must be reconstructable on demand. Bind every run to an immutable record: a SHA-256 hash of the input geometry, the exact weights specification (type, order/k/band, transform, island policy), the full LM battery with p-values, the significance threshold, the chosen model and its $\rho$ or $\lambda$, and the pinned library versions. Because the model choice is deterministic given those inputs, a reviewer re-running the pipeline must reproduce the same branch and the same coefficients.

- [ ] Input geometry hashed (SHA-256) and stored with the run record
- [ ] Single projected CRS enforced before any distance-based weights
- [ ] Weights specification version-controlled; islands resolved, not silently dropped
- [ ] OLS fit with `spat_diag=True` and `moran=True`; full LM battery logged
- [ ] Model chosen by the coded LM decision rule, not by inspection
- [ ] `α` fixed in config before results are seen
- [ ] Lag models estimated with spatial 2SLS/ML, never OLS on `Wy`
- [ ] Error models use the heteroskedasticity-robust estimator unless homoskedasticity is tested and cleared
- [ ] Impacts reported as diffused effects, not raw `β`, for lag models
- [ ] Residuals re-tested for autocorrelation after fitting
- [ ] Library versions pinned and recorded alongside results

## Frequently Asked Questions

**When is a spatial lag model the right choice rather than a spatial error model?**
Choose the lag model when the outcome itself plausibly spills across boundaries — a contagious disease, a diffusing behaviour, a shared-market effect — and the robust LM-lag test is significant while robust LM-error is not. Choose the error model when the clustering is a footprint of an omitted, spatially-structured covariate rather than a real spillover, indicated by a significant robust LM-error. The statistics narrow it down; the substantive mechanism confirms it.

**Why can't I just add the neighbour average of the outcome as a regressor in OLS?**
Because the spatially-lagged outcome $Wy$ is endogenous — it is correlated with the model error by construction — so OLS estimates of $\rho$ and $\beta$ are biased and inconsistent. Spatial lag models are estimated with spatial two-stage least squares (using $WX$ as instruments) or by maximum likelihood, which is exactly what `spreg`'s `GM_Lag` and `ML_Lag` do.

**My OLS looks great — good $R^2$, significant covariates. Why check for spatial autocorrelation at all?**
Because a strong-looking OLS with spatially autocorrelated residuals has understated standard errors, so its significance is inflated and its inference is invalid. A good $R^2$ does not rescue you; run Moran's I on the residuals and the LM battery before trusting any coefficient.

**What does it mean if both classic LM tests are significant?**
Each classic test reacts to the other form of misspecification, so both rejecting is common and uninformative on its own. Defer to the robust LM tests, which correct each for the presence of the other; if both robust tests also reject, the process is likely higher-order and a combined SARAR model or a better covariate set is warranted.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Fit and Choose Between Spatial Lag and Spatial Error Regression",
  "description": "Move from OLS to a global spatial regression on areal health data by running the Lagrange Multiplier diagnostics in spreg and fitting the indicated spatial lag or spatial error model.",
  "step": [
    { "@type": "HowToStep", "name": "Prepare data and weights", "text": "Project all layers to a single distance-preserving CRS, sort by stable ID, and build a row-standardized spatial weights matrix with islands resolved." },
    { "@type": "HowToStep", "name": "Fit OLS with spatial diagnostics", "text": "Estimate OLS in spreg with spat_diag=True and moran=True to obtain Moran's I of the residuals and the LM-lag, LM-error, and robust LM test battery." },
    { "@type": "HowToStep", "name": "Apply the LM decision rule", "text": "If neither LM test is significant keep OLS; if only one is significant fit that model; if both are significant defer to the robust LM tests to choose lag or error." },
    { "@type": "HowToStep", "name": "Fit the indicated model", "text": "Estimate GM_Lag or ML_Lag for a lag process, or GM_Error_Het for a heteroskedasticity-robust error process, and report rho or lambda." },
    { "@type": "HowToStep", "name": "Report impacts and re-test", "text": "Summarize lag effects as diffused impacts rather than raw beta, then re-test the residuals for remaining spatial autocorrelation and record the full audit trail." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "When is a spatial lag model the right choice rather than a spatial error model?", "acceptedAnswer": { "@type": "Answer", "text": "Choose the lag model when the outcome itself plausibly spills across boundaries, such as a contagious disease or diffusing behaviour, and the robust LM-lag test is significant while robust LM-error is not. Choose the error model when the clustering is the footprint of an omitted spatially-structured covariate, indicated by a significant robust LM-error. The statistics narrow it down and the substantive mechanism confirms it." } },
    { "@type": "Question", "name": "Why can't I just add the neighbour average of the outcome as a regressor in OLS?", "acceptedAnswer": { "@type": "Answer", "text": "The spatially-lagged outcome Wy is endogenous because it is correlated with the model error by construction, so OLS estimates of rho and beta are biased and inconsistent. Spatial lag models are estimated with spatial two-stage least squares using WX as instruments, or by maximum likelihood, which is what spreg's GM_Lag and ML_Lag do." } },
    { "@type": "Question", "name": "My OLS looks great, so why check for spatial autocorrelation at all?", "acceptedAnswer": { "@type": "Answer", "text": "A strong-looking OLS with spatially autocorrelated residuals has understated standard errors, so its significance is inflated and its inference is invalid. A good R-squared does not rescue you; run Moran's I on the residuals and the LM battery before trusting any coefficient." } },
    { "@type": "Question", "name": "What does it mean if both classic LM tests are significant?", "acceptedAnswer": { "@type": "Answer", "text": "Each classic test reacts to the other form of misspecification, so both rejecting is common and uninformative on its own. Defer to the robust LM tests, which correct each for the presence of the other; if both robust tests also reject, the process is likely higher-order and a combined SARAR model or a better covariate set is warranted." } }
  ]
}
</script>

## Related Topics

- [Diagnosing Spatial Autocorrelation in Regression Residuals](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/diagnosing-spatial-autocorrelation-in-regression-residuals/) — read the LM battery and residual Moran's I that trigger this whole procedure.
- [Choosing Between Spatial Lag and Spatial Error Models](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/choosing-between-spatial-lag-and-error-models/) — apply the robust-LM tie-breaker and reconcile it with the substantive question.
- [Spatial Weights Matrix Construction](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/) — the weights object every LM test and spatial coefficient depends on.
- [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) — the residual autocorrelation test that signals a spatial model is needed.
- [Geographically Weighted Regression](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/geographically-weighted-regression/) — the local alternative when the covariate relationships themselves vary across space.
