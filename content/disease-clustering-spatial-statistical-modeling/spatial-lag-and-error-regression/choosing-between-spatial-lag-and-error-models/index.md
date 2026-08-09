---
title: "Choosing Between Spatial Lag and Spatial Error Models"
description: "Apply the Anselin-Florax robust LM decision rule to choose between a spatial lag (SAR) and spatial error (SEM) model in spreg, confirm with AIC and spatial pseudo R-squared, and reconcile the statistics with the substantive question."
slug: "choosing-between-spatial-lag-and-error-models"
type: "article"
breadcrumb: "Choosing Lag vs Error"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
titleOverride: "Choosing Between Spatial Lag and Spatial Error Models"
---
# Choosing Between Spatial Lag and Spatial Error Models

Analysts too often pick a spatial lag or spatial error model by habit — whichever they fit last time — when the choice should follow the robust Lagrange Multiplier (LM) tests and the substantive question the analysis is asking. This guide, part of [Spatial Lag and Spatial Error Regression Models](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/), applies the Anselin-Florax decision rule programmatically from the robust LM p-values, fits the selected model, and confirms it with AIC and spatial pseudo $R^2$.

## Problem Context & Constraints

Once the residuals of an OLS model on areal health data test positive for spatial autocorrelation, you have to commit to a spatial specification. The two candidates encode incompatible stories. A spatial lag (SAR) model, $y = \rho W y + X\beta + \varepsilon$, says the outcome is *contagious* — a county's rate responds to its neighbours' rates, a genuine spillover. A spatial error (SEM) model, $y = X\beta + u$ with $u = \lambda W u + \varepsilon$, says nothing spills over; the clustering is the footprint of an omitted, spatially-structured covariate, and the spatial term is a nuisance correction that restores valid standard errors. Report a lag "spillover" when the truth is a missing variable and you have invented a causal mechanism from a data gap.

Three constraints shape the decision:

- **The classic LM tests cannot separate the two.** Each classic test has power against the *other* form of misspecification, so on real data both usually reject. The classic pair tells you a spatial term is needed; it does not tell you which. Only the robust variants discriminate.
- **The statistics narrow, the mechanism decides.** The robust LM rule is a strong prior, not a proof. When it is ambiguous — or when interpretability matters more than a marginal fit gain — the substantive question about whether the outcome plausibly diffuses has to break the tie.
- **The choice must be reproducible.** A model selected by a coded rule from logged p-values can be audited; a model selected by inspection cannot.

The Anselin-Florax rule turns the robust LM comparison into a fixed routing from the ambiguous "both classic tests reject" state to a single specification:

<svg viewBox="0 0 720 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Anselin-Florax robust LM decision rule routing to a spatial lag, spatial error, or combined model" style="width:100%;max-width:720px;display:block;margin:1.5rem auto">
  <title>Robust LM Decision Rule for Lag vs Error</title>
  <desc>A decision flow starting from the robust LM tests. A central decision asks which robust LM test rejects. If only the robust LM-lag rejects, fit a spatial lag SAR model, interpreted as contagion or spillover. If only the robust LM-error rejects, fit a spatial error SEM model, interpreted as an omitted covariate. If both robust tests reject, the process is higher-order and a combined SARAR model or a revisited covariate set is warranted.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="cr-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.6"/>
    </marker>
  </defs>
  <rect x="280" y="16" width="160" height="44" rx="7" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
  <text x="360" y="36" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Robust LM tests</text>
  <text x="360" y="51" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">both classic rejected</text>
  <line x1="360" y1="60" x2="360" y2="104" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#cr-arr)"/>
  <polygon points="360,104 470,150 360,196 250,150" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <text x="360" y="146" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Which robust</text>
  <text x="360" y="160" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">LM rejects?</text>
  <line x1="250" y1="150" x2="125" y2="150" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="125" y1="150" x2="125" y2="250" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#cr-arr)"/>
  <text x="187" y="142" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.62">lag only</text>
  <line x1="470" y1="150" x2="595" y2="150" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <line x1="595" y1="150" x2="595" y2="250" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#cr-arr)"/>
  <text x="533" y="142" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.62">error only</text>
  <line x1="360" y1="196" x2="360" y2="300" stroke="currentColor" stroke-width="1.4" opacity="0.55" marker-end="url(#cr-arr)"/>
  <text x="368" y="250" text-anchor="start" font-size="9" fill="currentColor" opacity="0.62">both</text>
  <rect x="20" y="250" width="210" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="125" y="270" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Spatial Lag (SAR)</text>
  <text x="125" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">contagion / spillover</text>
  <rect x="490" y="250" width="210" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="595" y="270" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Spatial Error (SEM)</text>
  <text x="595" y="286" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">omitted covariate</text>
  <rect x="255" y="300" width="210" height="48" rx="7" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.7"/>
  <text x="360" y="320" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">SARAR / revisit covariates</text>
  <text x="360" y="336" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">higher-order process</text>
  <text x="360" y="378" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.65" font-weight="600">The robust LM tests route the ambiguous case to one specification</text>
</svg>

The two robust Lagrange multiplier statistics produce four outcomes between them, and only two of
the four are the clean case the procedure is usually described as handling:

<svg viewBox="0 0 660 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two by two grid of the four possible outcomes of the robust LM-lag and robust LM-error tests and what each implies" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>The Four Outcomes of the Robust LM Pair</title>
  <desc>A two by two decision grid. When neither robust test is significant, ordinary least squares is adequate but the weights matrix should be re-checked before believing it. When only robust LM-error is significant, fit a spatial error model: the evidence points at an omitted smooth covariate. When only robust LM-lag is significant, fit a spatial lag model: the outcome genuinely spills across boundaries. When both are significant, neither test has decided; compare the two models on fit and residual autocorrelation, or consider a combined SARAR specification.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Four outcomes, only two of them clean</text>
  <text x="410" y="54" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity="0.8">robust LM-error</text>
  <text x="300" y="74" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">not significant</text>
  <text x="520" y="74" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">significant</text>
  <text x="44" y="195" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" transform="rotate(-90 44 195)">robust LM-lag</text>
  <text x="190" y="144" text-anchor="end" font-size="9.5" fill="currentColor" opacity="0.75">not significant</text>
  <text x="190" y="254" text-anchor="end" font-size="9.5" fill="currentColor" opacity="0.75">significant</text>
  <rect x="200" y="90" width="200" height="100" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <text x="300" y="130" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">OLS is adequate</text>
  <text x="300" y="150" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">but re-check W before</text>
  <text x="300" y="164" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">believing a null result</text>
  <rect x="420" y="90" width="200" height="100" rx="7" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.7" opacity="0.75"/>
  <text x="520" y="130" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Spatial error model</text>
  <text x="520" y="150" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">an omitted covariate is</text>
  <text x="520" y="164" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">smooth across the map</text>
  <rect x="200" y="200" width="200" height="100" rx="7" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.7" opacity="0.75"/>
  <text x="300" y="240" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Spatial lag model</text>
  <text x="300" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">the outcome genuinely</text>
  <text x="300" y="274" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">crosses the boundary</text>
  <rect x="420" y="200" width="200" height="100" rx="7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-dasharray="5 3" opacity="0.7"/>
  <text x="520" y="240" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">Both fire</text>
  <text x="520" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">the tests have not decided;</text>
  <text x="520" y="274" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">see the ladder below</text>
</svg>

## Prerequisites

- `python` 3.11
- `geopandas` 0.14.4, `libpysal` 4.12.1, `spreg` 1.4.0, `numpy` 1.26.4
- **Input:** areal polygons with the modelled rate and covariates joined on a stable `geoid`, projected to a single distance-preserving CRS (EPSG:5070 for CONUS).
- **Weights:** one row-standardized weights object with islands resolved, built on a stable row order so the neighbour graph — and every LM statistic — is reproducible.
- **A completed OLS diagnostic run** whose robust LM p-values you have already logged; the diagnosis itself is covered in [Diagnosing Spatial Autocorrelation in Regression Residuals](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/diagnosing-spatial-autocorrelation-in-regression-residuals/).

## Step-by-Step Solution

Apply the robust-LM rule to the logged p-values, fit exactly the indicated model with maximum likelihood so an AIC is available, and confirm the choice with the likelihood-based fit statistics. Using ML rather than GMM here is deliberate: the AIC comparison needs a log-likelihood, which the `ML_*` estimators expose and the `GM_*` estimators do not.

```python
# python 3.11
# geopandas==0.14.4  libpysal==4.12.1  spreg==1.4.0  numpy==1.26.4
import logging
import json
import geopandas as gpd
from libpysal.weights import Queen
from spreg import OLS, ML_Lag, ML_Error

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("lag.vs.error")

ALPHA = 0.05  # fixed before results are seen

def prep(gdf):
    gdf = gdf.sort_values("geoid").reset_index(drop=True)
    w = Queen.from_dataframe(gdf, use_index=True)
    if w.islands:
        raise ValueError(f"{len(w.islands)} islands; resolve before selection.")
    w.transform = "r"
    return gdf, w

def robust_lm_choice(diag, alpha=ALPHA):
    """Anselin-Florax rule applied to the ROBUST LM p-values only."""
    rlag = diag["rlm_lag_p"] < alpha
    rerr = diag["rlm_error_p"] < alpha
    if rlag and not rerr:
        return "lag"
    if rerr and not rlag:
        return "error"
    if rlag and rerr:
        return "both"       # higher-order: SARAR or missing covariate
    return "neither"        # robust tests disagree with classic; re-diagnose

def select_and_fit(gdf, y_col, x_cols):
    gdf, w = prep(gdf)
    y = gdf[[y_col]].to_numpy(float)
    X = gdf[x_cols].to_numpy(float)

    ols = OLS(y, X, w=w, spat_diag=True, moran=True,
              name_y=y_col, name_x=list(x_cols))
    diag = {"rlm_lag_p": float(ols.rlm_lag[1]),
            "rlm_error_p": float(ols.rlm_error[1]),
            "moran_res_p": float(ols.moran_res[2])}
    choice = robust_lm_choice(diag)
    log.info("robust_lm=%s -> choice=%s", json.dumps(diag), choice)

    if choice == "lag":
        m = ML_Lag(y, X, w=w, name_y=y_col, name_x=list(x_cols))
        log.info("ML_Lag rho=%.4f aic=%.2f pr2=%.4f", float(m.rho), m.aic, m.pr2)
    elif choice == "error":
        m = ML_Error(y, X, w=w, name_y=y_col, name_x=list(x_cols))
        log.info("ML_Error lambda=%.4f aic=%.2f pr2=%.4f", float(m.lam), m.aic, m.pr2)
    else:
        m = None  # ambiguous: escalate to SARAR / covariate review, do not force one
        log.warning("ambiguous robust LM (%s); no single model fit", choice)
    return ols, m, choice

def confirm_with_aic(gdf, y_col, x_cols):
    """Fit BOTH models and compare AIC / spatial pseudo R^2 as a confirmation."""
    gdf, w = prep(gdf)
    y = gdf[[y_col]].to_numpy(float)
    X = gdf[x_cols].to_numpy(float)
    lag = ML_Lag(y, X, w=w)
    err = ML_Error(y, X, w=w)
    table = {
        "lag":   {"aic": round(lag.aic, 2), "pr2": round(lag.pr2, 4)},
        "error": {"aic": round(err.aic, 2), "pr2": round(err.pr2, 4)},
    }
    log.info("aic_comparison=%s", json.dumps(table))
    # lower AIC is better; it should AGREE with the robust LM verdict
    return "lag" if lag.aic < err.aic else "error", table

if __name__ == "__main__":
    gdf = gpd.read_file("county_health.gpkg").to_crs("EPSG:5070")
    ols, model, choice = select_and_fit(gdf, "lbw_rate",
                                        ["poverty", "uninsured", "pcp_rate"])
    aic_pick, table = confirm_with_aic(gdf, "lbw_rate",
                                       ["poverty", "uninsured", "pcp_rate"])
    log.info("robust_lm_choice=%s aic_choice=%s agree=%s",
             choice, aic_pick, choice == aic_pick)
```

The design encodes a discipline. `robust_lm_choice` reads only the robust p-values, because the classic pair has already done its job (telling you a spatial term is needed) and cannot separate the two forms. `confirm_with_aic` fits both models and compares AIC — where lower is better — and spatial pseudo $R^2$ as an independent check; the AIC winner should agree with the robust-LM verdict. When they disagree, that is a signal to investigate, not a licence to pick the answer you like. The ambiguous branches return no model at all rather than defaulting to one, so an unresolved decision cannot silently become a fitted result.

Two subtleties keep the confirmation honest. First, the spatial pseudo $R^2$ that `spreg` reports is not the ordinary coefficient of determination and is not directly comparable across the lag and error forms — the lag model's pseudo $R^2$ is computed on the predicted values including the spatial multiplier, while the error model's is computed on the mean structure alone. Use AIC, which is likelihood-based and comparable across the two specifications, as the primary confirmation and treat pseudo $R^2$ as a secondary sanity check. Second, an AIC difference of one or two points is not a decisive win for either model; when the gap is that small the two specifications fit the data almost equally well, and the choice should fall back on the robust LM verdict and the substantive mechanism rather than on chasing the marginally lower AIC. A rule of thumb worth logging: treat an AIC gap under about two as a tie, in which case interpretability — discussed below — governs.

## Validation & Edge Cases

**1. Residual Moran's I that survives the fit.** After fitting the selected model, re-test its residuals for spatial autocorrelation. A significant remaining residual Moran's I is the single most important validation signal: it means the specification you chose did not capture the process. If a lag model leaves autocorrelated residuals, the mechanism is probably an error process (or both), and vice versa. The autocorrelation statistic itself is the same [Moran's I](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/) you ran on the OLS residuals, now applied to the spatial model's residuals.

```text
INFO robust_lm={"rlm_lag_p": 0.021, "rlm_error_p": 0.44, "moran_res_p": 0.001} -> choice=lag
INFO ML_Lag rho=0.31 aic=612.4 pr2=0.58
WARNING post_fit_moran={"moran_res_I": 0.12, "moran_res_p": 0.03}  # residual structure remains
```

A remaining significant Moran's I after a lag fit, as above, means a single lag term was insufficient — escalate to a combined SARAR model or revisit the covariate set rather than reporting the lag result as final.

**2. When to prefer SEM for interpretability.** The AIC gap between the two models is often small. When the robust LM rule is genuinely ambiguous and the fit statistics are close, prefer the spatial error model unless you have a concrete spillover mechanism to defend. The reason is interpretive honesty: in the SEM the $\beta$ coefficients retain their ordinary marginal-effect meaning, so "a one-point rise in poverty is associated with $\beta$ more low-birth-weight cases" reads exactly as it would in OLS. In the lag model that same statement is wrong — the true effect is diffused through $(I - \rho W)^{-1}$ — so an audience that misreads $\beta$ as a marginal effect will overstate or understate the relationship. Choosing SEM when the mechanism is unclear avoids asserting a contagion story you cannot support and keeps the coefficients directly interpretable.

**3. Robust tests disagree with the classic pair.** Occasionally neither robust test rejects even though both classic tests did. This `neither` branch usually means the autocorrelation is weak or the weights are misspecified; do not force a lag or error model onto it. Re-examine the weights specification and covariate set before committing.

The bottom-right cell is the one the textbook description skips, and it is common enough in real
health data to need a written rule rather than an improvised one:

<svg viewBox="0 0 700 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Five ordered steps for resolving the case where both robust Lagrange multiplier tests are significant" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Tie-Break Ladder When Both Robust Tests Fire</title>
  <desc>Five ordered steps. First, re-check the weights matrix, because a mis-specified W makes both tests fire. Second, compare the two robust statistics; a gap under about ten percent is not a decision. Third, fit both models and compare them on AIC and residual Moran's I rather than on rho versus lambda. Fourth, if residual autocorrelation survives in both, consider a combined SARAR model or accept that a covariate is missing. Fifth, record which test won, by how much, and what was done — before looking at the coefficients.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">When both robust tests fire, work down this ladder in order</text>
  <circle cx="42" cy="79" r="15" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5"/>
  <text x="42" y="84" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">1</text>
  <rect x="70" y="60" width="614" height="38" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <text x="86" y="84" font-size="10.5" fill="currentColor">Re-check W first &#8212; a mis-specified weights matrix makes both tests fire</text>
  <circle cx="42" cy="123" r="15" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5"/>
  <text x="42" y="128" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">2</text>
  <rect x="70" y="104" width="614" height="38" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <text x="86" y="128" font-size="10.5" fill="currentColor">Compare the two statistics: a gap under ~10% is not a decision</text>
  <circle cx="42" cy="167" r="15" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5"/>
  <text x="42" y="172" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">3</text>
  <rect x="70" y="148" width="614" height="38" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <text x="86" y="172" font-size="10.5" fill="currentColor">Fit both; judge on AIC and residual Moran's I, not on &#961; against &#955;</text>
  <circle cx="42" cy="211" r="15" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.5"/>
  <text x="42" y="216" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">4</text>
  <rect x="70" y="192" width="614" height="38" rx="6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
  <text x="86" y="216" font-size="10.5" fill="currentColor">If autocorrelation survives both, consider SARAR or a missing covariate</text>
  <circle cx="42" cy="255" r="15" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8"/>
  <text x="42" y="260" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">5</text>
  <rect x="70" y="236" width="614" height="38" rx="6" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.7" opacity="0.75"/>
  <text x="86" y="260" font-size="10.5" font-weight="700" fill="currentColor">Record which won, by how much, and why &#8212; before reading the coefficients</text>
  <text x="350" y="296" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Step 5 is what makes the other four auditable rather than merely sensible</text>
</svg>

## Compliance Notes

- **Log the rule, the inputs, and the confirmation.** Record the robust LM p-values, the fixed $\alpha$, the model the rule selected, the AIC and pseudo $R^2$ of both candidates, and whether the AIC check agreed. The selection must be re-derivable from the logged statistics, not from an analyst's recollection.
- **Record the post-fit residual test.** Store the residual Moran's I of the fitted spatial model; it is the evidence that the chosen specification actually absorbed the spatial structure.
- **Deterministic inputs.** Sort by stable `geoid`, pin every library version, and version-control the weights specification so a reviewer reproduces the same choice and the same coefficients.

## Related Topics

- [Spatial Lag and Spatial Error Regression Models](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/) — the parent guide covering both specifications and the full decision procedure.
- [Diagnosing Spatial Autocorrelation in Regression Residuals](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/spatial-lag-and-error-regression/diagnosing-spatial-autocorrelation-in-regression-residuals/) — produces the robust LM p-values this rule consumes.
- [Spatial Weights Matrix Construction](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/) — the weights object every LM statistic and spatial coefficient depends on.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose Between a Spatial Lag and Spatial Error Model",
  "description": "Apply the Anselin-Florax robust LM decision rule in spreg to choose between a spatial lag and spatial error specification, confirm the choice with AIC and spatial pseudo R-squared, and reconcile it with the substantive question.",
  "step": [
    { "@type": "HowToStep", "name": "Read the robust LM p-values", "text": "From the logged OLS diagnostics, apply the Anselin-Florax rule to the robust LM-lag and LM-error p-values only, since the classic pair cannot separate the two forms." },
    { "@type": "HowToStep", "name": "Fit the indicated model", "text": "Fit the selected specification with maximum likelihood (ML_Lag or ML_Error) so a log-likelihood and AIC are available, and report rho or lambda." },
    { "@type": "HowToStep", "name": "Confirm with AIC and pseudo R-squared", "text": "Fit both candidate models and compare AIC, where lower is better, and spatial pseudo R-squared; the AIC winner should agree with the robust LM verdict." },
    { "@type": "HowToStep", "name": "Re-test the fitted residuals", "text": "Compute Moran's I on the fitted model's residuals; a significant remaining value means the specification was insufficient and a combined model or better covariates are needed." },
    { "@type": "HowToStep", "name": "Prefer interpretability when ambiguous", "text": "When the rule is ambiguous and fit statistics are close, prefer the spatial error model so the beta coefficients keep their ordinary marginal-effect meaning unless a concrete spillover mechanism justifies the lag." }
  ]
}
</script>
