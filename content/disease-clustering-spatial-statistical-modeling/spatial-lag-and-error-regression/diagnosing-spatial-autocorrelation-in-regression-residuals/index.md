---
title: "Diagnosing Spatial Autocorrelation in Regression Residuals"
description: "Detect hidden spatial autocorrelation in OLS residuals on areal health data with spreg — read Moran's I of the residuals and the Lagrange Multiplier battery, and interpret which spatial model the diagnostics point to."
slug: "diagnosing-spatial-autocorrelation-in-regression-residuals"
type: "article"
breadcrumb: "Diagnosing Residual Autocorrelation"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
titleOverride: "Diagnosing Spatial Autocorrelation in Regression Residuals"
---
# Diagnosing Spatial Autocorrelation in Regression Residuals

A clean-looking OLS on county health rates — high $R^2$, tidy coefficients, small p-values — routinely hides residuals that cluster in space, and when they do its standard errors are understated and its inference is wrong. This guide, part of [Spatial Lag and Spatial Error Regression Models](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/), shows how to test the OLS residuals for that hidden structure with `spreg` and read the diagnostics that tell you which spatial model to fit next.

## Problem Context & Constraints

The naive workflow fits OLS, checks $R^2$ and the coefficient table, and stops. On areal epidemiological data that is dangerous, because the OLS estimator can be unbiased in its point estimates while its *variance* estimates are badly wrong. The independence assumption — that residual $\varepsilon_i$ carries no information about residual $\varepsilon_j$ — fails whenever adjacent units share unmeasured drivers: a regional pollution gradient, a common labor market, a data-collection boundary. The residuals then cluster, the effective sample size is smaller than $n$, and the reported standard errors are too small. Coefficients that look decisive are not.

Three constraints make residual diagnosis distinct from generic regression checking:

- **The signal is in the residuals, not the outcome.** The raw outcome is *supposed* to vary across space; that is what the covariates explain. What matters is whether the part the model *fails* to explain still clusters. So every test here runs on residuals, never on $y$.
- **Every diagnostic depends on the weights matrix.** Moran's I of the residuals and the whole Lagrange Multiplier (LM) battery are computed against a [spatial weights matrix](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/). A different definition of "neighbour" can flip a result, so the weights specification is part of the diagnosis, not a detail.
- **A significant result must point somewhere.** Detecting autocorrelation is only half the job; the diagnostics have to discriminate between a lag process and an error process so the next model is chosen for a reason, not by habit.

The diagnostic path from a fitted OLS to a specific indicated model runs through two gates — the residual Moran's I, then the LM battery:

<svg viewBox="0 0 700 440" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagnostic flow from OLS residuals through Moran's I and the LM battery to an indicated spatial model" style="width:100%;max-width:700px;display:block;margin:1.5rem auto">
  <title>Residual Autocorrelation Diagnostic Flow</title>
  <desc>A top-down diagnostic flow. An OLS model is fit, then Moran's I is computed on the OLS residuals. A decision checks whether the residual Moran's I is significant. If not, OLS inference is valid and the process stops. If it is significant, the full Lagrange Multiplier battery of lag, error, and robust tests is run, and the outcome routes to one of two diagnoses: if only one LM test is significant, fit that indicated model, or if both are significant, apply the robust LM tie-break.</desc>
  <defs>
    <marker id="diag-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <rect x="270" y="16" width="160" height="42" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="350" y="35" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">OLS model fit</text>
  <text x="350" y="50" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">areal health rates</text>
  <line x1="350" y1="58" x2="350" y2="86" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#diag-arr)"/>
  <rect x="255" y="86" width="190" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="350" y="106" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Moran's I on residuals</text>
  <text x="350" y="121" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">permutation inference</text>
  <line x1="350" y1="130" x2="350" y2="160" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#diag-arr)"/>
  <polygon points="350,160 446,206 350,252 254,206" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="350" y="202" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">residual Moran's I</text>
  <text x="350" y="216" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">significant?</text>
  <line x1="254" y1="206" x2="212" y2="206" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#diag-arr)"/>
  <text x="233" y="198" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.62">no</text>
  <rect x="28" y="184" width="180" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="118" y="204" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">OLS inference valid</text>
  <text x="118" y="219" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">stop — no spatial term</text>
  <line x1="350" y1="252" x2="350" y2="286" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#diag-arr)"/>
  <text x="358" y="272" text-anchor="start" font-size="9" fill="currentColor" opacity="0.62">yes</text>
  <rect x="245" y="286" width="210" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="350" y="306" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Run LM battery</text>
  <text x="350" y="321" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">lag · error · robust variants</text>
  <line x1="350" y1="330" x2="350" y2="352" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <path d="M350,352 L180,352 L180,372" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#diag-arr)"/>
  <path d="M350,352 L510,352 L510,372" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#diag-arr)"/>
  <rect x="70" y="372" width="220" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="180" y="392" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">One LM significant</text>
  <text x="180" y="407" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">fit that indicated model</text>
  <rect x="400" y="372" width="220" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="510" y="392" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Both LM significant</text>
  <text x="510" y="407" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">robust LM tie-break</text>
  <text x="350" y="430" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.65" font-weight="600">A significant residual Moran's I sends the LM battery to a specific diagnosis</text>
</svg>

## Prerequisites

Pin the stack so the diagnostics reproduce exactly across reviewers:

- `python` 3.11
- `geopandas` 0.14.4 (pulls `shapely` 2.0.x, `pyproj` 3.6.x)
- `libpysal` 4.12.1 — weights construction
- `spreg` 1.4.0 — OLS with the spatial diagnostic battery
- `numpy` 1.26.4

Input state assumed by the code:

- **Areal polygons** (counties, tracts) with a modelled rate and its covariates already joined on a stable `geoid`.
- **CRS:** a single projected, distance-preserving CRS (EPSG:5070 for CONUS) if any distance- or k-nearest-based weights are used; contiguity weights are CRS-agnostic but the layer should still be projected for consistency.
- **Weights:** a row-standardized weights object with island polygons already resolved — an unresolved island is a zero row that quietly biases every test.
- **A stable row order:** sort by `geoid` before building weights so the neighbour graph, and therefore every diagnostic, is byte-reproducible.

## Step-by-Step Solution

Fit OLS once with `spat_diag=True` and `moran=True`. That single call returns Moran's I of the residuals and the full LM battery; the interpretation logic then reads those tuples and reports the indicated direction.

```python
# python 3.11
# geopandas==0.14.4  libpysal==4.12.1  spreg==1.4.0  numpy==1.26.4
import logging
import json
import geopandas as gpd
from libpysal.weights import Queen
from spreg import OLS

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("residual.diag")

ALPHA = 0.05  # fixed in advance; never tuned after seeing p-values

def build_weights(gdf):
    """Row-standardized queen contiguity on a stably-ordered frame."""
    gdf = gdf.sort_values("geoid").reset_index(drop=True)
    w = Queen.from_dataframe(gdf, use_index=True)
    if w.islands:
        raise ValueError(f"{len(w.islands)} island rows; resolve before diagnosing.")
    w.transform = "r"
    return gdf, w

def diagnose(gdf, y_col, x_cols):
    """Fit OLS, extract residual Moran's I and the LM battery, and interpret."""
    gdf, w = build_weights(gdf)
    y = gdf[[y_col]].to_numpy(float)
    X = gdf[x_cols].to_numpy(float)

    m = OLS(y, X, w=w, spat_diag=True, moran=True,
            name_y=y_col, name_x=list(x_cols))

    # spreg returns each diagnostic as a tuple; unpack statistic and p-value
    diag = {
        "moran_res_I": float(m.moran_res[0]),  "moran_res_p": float(m.moran_res[2]),
        "lm_lag_p":    float(m.lm_lag[1]),      "lm_error_p":  float(m.lm_error[1]),
        "rlm_lag_p":   float(m.rlm_lag[1]),     "rlm_error_p": float(m.rlm_error[1]),
    }
    log.info("residual_diagnostics=%s", json.dumps(diag))
    return m, diag

def interpret(diag, alpha=ALPHA):
    """Turn the diagnostic tuples into a plain-language direction."""
    if diag["moran_res_p"] >= alpha:
        return "OLS inference valid: residual Moran's I not significant."

    lag, err = diag["lm_lag_p"] < alpha, diag["lm_error_p"] < alpha
    if lag and not err:
        return "Residuals autocorrelated; LM points to a spatial LAG model."
    if err and not lag:
        return "Residuals autocorrelated; LM points to a spatial ERROR model."
    if lag and err:
        # both classic tests reject -> the robust variants discriminate
        rlag, rerr = diag["rlm_lag_p"] < alpha, diag["rlm_error_p"] < alpha
        if rlag and not rerr:
            return "Both LM significant; robust LM favours the LAG model."
        if rerr and not rlag:
            return "Both LM significant; robust LM favours the ERROR model."
        return ("Both classic and both robust LM significant; likely higher-order "
                "process — consider a combined SARAR model or a missing covariate.")
    return ("Residual Moran's I significant but neither LM test rejects; re-examine "
            "the weights specification and covariate set.")

if __name__ == "__main__":
    gdf = gpd.read_file("county_health.gpkg").to_crs("EPSG:5070")
    model, d = diagnose(gdf, y_col="lbw_rate", x_cols=["poverty", "uninsured", "pcp_rate"])
    log.info("interpretation: %s", interpret(d))
    print(model.summary)  # full OLS + diagnostic report for the audit record
```

Read the output in a fixed order. First, `moran_res_p`: if the residual Moran's I is not significant, the residuals show no spatial structure and OLS inference is valid — stop, and do not add a spatial term you cannot justify. Second, if it *is* significant, read the LM p-values: a single significant classic test names the model directly. Third, if both classic tests reject — which is common, because each reacts to the other's misspecification — the robust LM p-values discriminate. The `print(model.summary)` line dumps the complete `spreg` report (coefficients, diagnostics, and the LM battery) into the record so the diagnosis is fully traceable.

The *sign* of the residual Moran's I matters as much as its p-value. A significant positive value — the usual case for health rates — means the model under-predicts in some regions and over-predicts in others in spatially coherent blocks, which is what deflates the OLS standard errors: neighbouring residuals reinforce rather than cancel, so the effective sample size is smaller than $n$ and the naive variance is too small. A significant *negative* residual Moran's I is rarer and usually signals a modelling artifact — a covariate measured at the wrong scale, or a checkerboard pattern induced by an aggregation boundary — rather than a spillover, and it should send you back to the covariate set before any spatial model. The LM tests are score tests evaluated at the OLS fit, so they are cheap by design: you get the full battery from the single OLS call above without estimating a spatial model, which is exactly why the diagnosis precedes the fit rather than following it.

## Validation & Edge Cases

**1. Both LM-lag and LM-error are significant.** This is the default confusing case, not an anomaly. The classic LM-lag test has power against a true error process and the classic LM-error test has power against a true lag process, so on genuinely autocorrelated data both usually reject. Do not pick the one with the smaller p-value from the classic pair; that is exactly the mistake the robust variants exist to prevent. Read `rlm_lag_p` and `rlm_error_p` instead — whichever robust test remains significant when the other does not is the indicated model. If both robust tests still reject, the process is higher-order and a single spatial term will leave structure behind.

```text
INFO residual_diagnostics={"moran_res_I": 0.28, "moran_res_p": 0.001,
  "lm_lag_p": 0.004, "lm_error_p": 0.002, "rlm_lag_p": 0.312, "rlm_error_p": 0.019}
INFO interpretation: Both LM significant; robust LM favours the ERROR model.
```

Here both classic tests reject, but the robust lag test is far from significant (0.312) while the robust error test holds (0.019) — an omitted spatially-structured covariate, not a spillover.

**2. Weights-sensitivity of the diagnosis.** Because every statistic is computed against $W$, a diagnosis that flips when the weights change is not trustworthy. Re-run `diagnose` under at least one alternative specification — queen versus k-nearest-neighbours, or a different distance band — and confirm the indicated direction is stable.

```python
from libpysal.weights import KNN

def weights_sensitivity(gdf, y_col, x_cols, k=6):
    gdf_s = gdf.sort_values("geoid").reset_index(drop=True)
    w_knn = KNN.from_dataframe(gdf_s, k=k); w_knn.transform = "r"
    y = gdf_s[[y_col]].to_numpy(float); X = gdf_s[x_cols].to_numpy(float)
    m = OLS(y, X, w=w_knn, spat_diag=True, moran=True)
    d = {"moran_res_p": float(m.moran_res[2]),
         "lm_lag_p": float(m.lm_lag[1]), "lm_error_p": float(m.lm_error[1]),
         "rlm_lag_p": float(m.rlm_lag[1]), "rlm_error_p": float(m.rlm_error[1])}
    log.info("knn_weights_diagnostics=%s", json.dumps(d))
    return interpret(d)
```

If queen contiguity points to an error model and k-nearest-neighbours points to a lag model, neither is well identified; report the instability rather than picking the answer you prefer.

**3. Significant Moran's I but no LM rejection.** Occasionally the residual Moran's I rejects while neither LM test does. This usually signals that the autocorrelation is being driven by a handful of high-leverage units or a covariate that is itself spatially misaligned. Map the residuals, check for a small cluster of outliers, and revisit the covariate set before forcing a spatial model onto what may be a data problem.

## Compliance Notes

Three artifacts make a residual diagnosis defensible in review:

- **The weights specification, logged in full.** Record the weights type, contiguity order or k, the row-standardization transform, and the island policy. Because every diagnostic is conditional on $W$, a diagnosis without its weights definition is unreproducible.
- **The complete diagnostic battery, not just the verdict.** Store the residual Moran's I with its p-value and all four LM p-values, plus the fixed $\alpha$. A reviewer must be able to re-derive the indicated model from the raw statistics.
- **Deterministic inputs.** Sort by stable `geoid` before building weights and pin every library version, so a re-run reproduces the same neighbour graph, the same p-values, and the same interpretation.

## Related Topics

- [Spatial Lag and Spatial Error Regression Models](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/) — the parent guide that fits the model this diagnosis indicates.
- [Choosing Between Spatial Lag and Spatial Error Models](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/choosing-between-spatial-lag-and-error-models/) — the robust-LM tie-break when both tests reject.
- [Global & Local Moran's I Implementation](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) — the autocorrelation statistic these residual tests are built on.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Diagnose Spatial Autocorrelation in OLS Regression Residuals",
  "description": "Test the residuals of an OLS model on areal health data for spatial autocorrelation using spreg, and interpret Moran's I and the Lagrange Multiplier battery to identify the indicated spatial model.",
  "step": [
    { "@type": "HowToStep", "name": "Build weights on stable order", "text": "Sort the areal frame by a stable geoid and build a row-standardized spatial weights matrix with island polygons resolved so the neighbour graph is reproducible." },
    { "@type": "HowToStep", "name": "Fit OLS with diagnostics", "text": "Estimate OLS in spreg with spat_diag=True and moran=True to obtain Moran's I of the residuals and the LM-lag, LM-error, and robust LM p-values in a single call." },
    { "@type": "HowToStep", "name": "Read the residual Moran's I", "text": "If the residual Moran's I is not significant, OLS inference is valid and no spatial term is needed; if it is significant, proceed to the LM battery." },
    { "@type": "HowToStep", "name": "Interpret the LM battery", "text": "A single significant classic LM test names the model; if both reject, defer to the robust LM tests to discriminate lag from error." },
    { "@type": "HowToStep", "name": "Confirm weights stability", "text": "Re-run the diagnostics under an alternative weights specification and report the diagnosis only if the indicated direction is stable." }
  ]
}
</script>
