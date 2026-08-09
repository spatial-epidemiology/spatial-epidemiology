---
title: "Choosing Priors for Spatial Random Effects in Disease Maps"
description: "How the prior on a spatial random effect changes a published map, why penalised-complexity priors are the defensible default, and how to run and report a prior sensitivity analysis."
slug: "choosing-priors-for-spatial-random-effects-in-disease-maps"
type: "article"
breadcrumb: "Choosing Priors"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Choosing Priors for Spatial Random Effects in Disease Maps

In a hierarchical disease map the prior on the random-effect variance is not a technicality — it is the parameter that decides how much smoothing happens, and with small-area counts it can move the map more than the data does. This guide, part of [Bayesian Disease Mapping & Rate Smoothing](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/), covers choosing that prior defensibly and demonstrating that the conclusion does not depend on it.

## Problem Context & Constraints

The difficulty is that the variance parameter is weakly identified. With a few hundred areas and small counts, the likelihood is nearly flat over a wide range of plausible variances, so the posterior is substantially the prior. A gamma prior on the precision with shape and rate both 0.001 — for decades the default in published disease-mapping code — is not "uninformative": it places most of its mass at very small variances, which shrinks aggressively, and its behaviour changes with the number of areas.

**Penalised-complexity priors** were designed for exactly this situation. The idea is to define a base model — here, no random effect at all — and penalise distance from it at a constant rate. For a standard deviation the resulting prior is exponential, and it is set by one interpretable statement: the probability that the standard deviation exceeds some value $U$ is $\alpha$. Writing "I believe there is a 1% chance the residual relative risk varies by more than a factor of about three" is a defensible sentence; writing "gamma(0.001, 0.001)" is not.

Two constraints govern any choice. The prior must be **stated on an interpretable scale** — a standard deviation on the log-relative-risk scale, not a precision — and its consequence must be **demonstrated**, by refitting under alternatives and showing what changes.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three priors on the random-effect standard deviation and the very different posterior maps they produce on the same data" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Three Priors, Three Amounts of Smoothing</title>
  <desc>Three prior densities on the random-effect standard deviation. The legacy gamma prior on precision concentrates mass near zero, forcing heavy shrinkage. A weak exponential penalised-complexity prior spreads mass across plausible values. A very diffuse uniform prior allows large standard deviations and produces almost no shrinkage. Below, the resulting number of areas classed as elevated on the same data: three, eleven and twenty-nine respectively. The data are identical in all three fits.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Same counts, same graph, three maps</text>
  <rect x="69" y="52" width="1.6" height="142" fill="currentColor" opacity="0.55"/>
  <rect x="70" y="193" width="580" height="1.6" fill="currentColor" opacity="0.55"/>
  <path d="M76,56 C96,120 120,168 160,182 C220,192 340,193 640,193" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.9"/>
  <path d="M76,120 C140,140 220,164 320,178 C420,188 530,192 640,193" fill="none" stroke="currentColor" stroke-width="2" opacity="0.7" stroke-dasharray="7 4"/>
  <path d="M76,176 C200,176 400,176 640,176" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.6" stroke-dasharray="2 3"/>
  <text x="140" y="70" font-size="9.5" font-weight="700" fill="currentColor">gamma(0.001, 0.001) on precision</text>
  <text x="300" y="150" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.85">PC exponential, P(&#963; &gt; 1) = 0.01</text>
  <text x="420" y="168" font-size="9.5" font-weight="700" fill="currentColor" opacity="0.75">diffuse uniform</text>
  <text x="70" y="212" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0</text>
  <text x="300" y="212" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">0.5</text>
  <text x="530" y="212" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">1.0</text>
  <text x="350" y="230" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">random-effect standard deviation &#963;</text>
  <rect x="70" y="246" width="176" height="36" rx="6" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="158" y="269" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">3 areas elevated</text>
  <rect x="262" y="246" width="176" height="36" rx="6" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="350" y="269" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">11 areas elevated</text>
  <rect x="454" y="246" width="176" height="36" rx="6" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="1.3" opacity="0.6"/>
  <text x="542" y="269" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">29 areas elevated</text>
</svg>

## Prerequisites

- A working hierarchical fit, such as the BYM2 model in [Fitting a BYM2 Model for County Disease Mapping](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/fitting-a-bym2-model-for-county-disease-mapping/)
- A statement of what magnitude of residual variation is epidemiologically plausible for the condition
- `python` 3.11, `numpy` 1.26.4, `pandas` 2.2.2, and a sampler
- Compute budget for at least three refits, since the sensitivity analysis is the deliverable

The translation from a sentence to a distribution is the step worth making explicit, because it is where the prior stops being arbitrary:

<svg viewBox="0 0 700 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A three-step translation. The epidemiological statement is that residual relative risk is unlikely to vary by more than threefold. That becomes a probability statement: t" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>From a Sentence to a Prior</title>
  <desc>A three-step translation. The epidemiological statement is that residual relative risk is unlikely to vary by more than threefold. That becomes a probability statement: the standard deviation on the log scale exceeds log three with probability 0.01. That becomes an exponential rate of 4.19 on the standard deviation. The first line is what goes in the paper and the third is what goes in the model.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Three lines, and only the last one is code</text>
  <rect x="30" y="52" width="640" height="46" rx="7" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.7" opacity="0.8"/>
  <text x="350" y="72" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">&#8220;Residual relative risk is unlikely to vary more than threefold&#8221;</text>
  <text x="350" y="90" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">the epidemiological statement &#8212; what the paper says</text>
  <rect x="30" y="110" width="640" height="46" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="350" y="130" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">P(&#963; &gt; log 3) = 0.01</text>
  <text x="350" y="148" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">the probability statement &#8212; what makes it checkable</text>
  <rect x="30" y="168" width="640" height="46" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="350" y="188" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">&#963; ~ Exponential(4.19)</text>
  <text x="350" y="206" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">the prior &#8212; what goes in the model block</text>
</svg>

## Step-by-Step Solution

Translate a substantive statement into a prior, then refit under alternatives.

```python
# Turn an interpretable statement into a PC prior, and score prior sensitivity.
# Pinned: numpy==1.26.4, pandas==2.2.2, scipy==1.13.1
import logging
import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("bayes.priors")


def pc_rate_for_sd(u: float, alpha: float = 0.01) -> float:
    """Exponential rate lambda such that P(sigma > u) = alpha.

    `u` is stated on the log-relative-risk scale: u = log(3) says the residual
    relative risk is unlikely to vary by more than threefold. That sentence is
    what goes in the paper, and this function is the only translation step."""
    if not (0 < alpha < 1) or u <= 0:
        raise ValueError("need u > 0 and 0 < alpha < 1")
    lam = -np.log(alpha) / u
    log.info("PC prior: sigma ~ Exponential(%.3f)  [P(sigma > %.3f) = %.2f, "
             "i.e. residual RR spread beyond %.1fx is %.0f%% likely]",
             lam, u, alpha, np.exp(u), 100 * alpha)
    return lam


def prior_predictive_rr(lam: float, n_draw: int = 20000, seed: int = 42) -> dict:
    """What relative risks does this prior imply before seeing data?

    Checking this is what catches a prior that permits absurd maps. A prior whose
    97.5th percentile relative risk is 40 is not weakly informative; it is wrong."""
    rng = np.random.default_rng(seed)
    sigma = rng.exponential(1 / lam, n_draw)
    rr = np.exp(rng.normal(0, sigma))
    q = np.percentile(rr, [2.5, 50, 97.5])
    log.info("prior-predictive RR: 2.5%% %.2f, median %.2f, 97.5%% %.2f", *q)
    return {"q025": q[0], "median": q[1], "q975": q[2]}


def prior_sensitivity(fits: dict, threshold: float = 1.5, p_cut: float = 0.95) -> pd.DataFrame:
    """Compare fits under different priors on what they actually change.

    `fits` maps a prior label to an (n_draws, n_areas) array of relative risks.
    The comparison is on the DECISION, not on the parameter, because a posterior
    for sigma that shifts while the flagged set does not is not a problem."""
    rows, flagged = [], {}
    for name, draws in fits.items():
        p = (draws > threshold).mean(axis=0)
        f = set(np.flatnonzero(p >= p_cut))
        flagged[name] = f
        rows.append({"prior": name, "median_sigma_proxy": float(np.std(np.log(draws), axis=0).mean()),
                     "n_flagged": len(f)})
    base = next(iter(flagged))
    for r in rows:
        f, b = flagged[r["prior"]], flagged[base]
        r["jaccard_vs_base"] = len(f & b) / len(f | b) if (f | b) else 1.0
    out = pd.DataFrame(rows)
    log.info("prior sensitivity:\n%s", out.to_string(index=False))
    return out
```

The `prior_sensitivity` function scores agreement on the *flagged set*, not on the variance parameter, because that is what a reader acts on. A prior that changes $\sigma$ by 20% while leaving the same eleven counties flagged has not changed the finding; one that leaves $\sigma$ alone while flagging a different eleven has.

## Validation & Edge Cases

**1. Always run the prior predictive check.** It takes seconds and it catches the most embarrassing errors — priors that permit relative risks of forty, or that force every area to be identical:

```text
INFO PC prior: sigma ~ Exponential(4.192)  [P(sigma > 1.099) = 0.01, i.e. residual RR spread beyond 3.0x is 1% likely]
INFO prior-predictive RR: 2.5% 0.62, median 1.00, 97.5% 1.63
INFO prior sensitivity:
      prior  median_sigma_proxy  n_flagged  jaccard_vs_base
   pc_u_log3               0.281         11            1.000
   pc_u_log10              0.334         14            0.786
 gamma_0.001               0.108          3            0.273
```

**2. Report the Jaccard agreement, not just the counts.** Two priors that both flag eleven areas may flag different elevens. The overlap is the number that says whether the conclusion is prior-driven.

**3. Do not use a uniform prior on the variance to appear neutral.** A uniform prior on a variance is strongly informative on the standard deviation and vice versa, and neither is neutral. Neutrality on a scale-parameter is not achievable; interpretability is.

**4. Beware very small numbers of areas.** Below roughly thirty areas the prior dominates whatever it is, and the honest report says so rather than presenting a posterior as if the data had spoken.

**5. Keep the prior fixed across a series.** A prior re-chosen each year makes the time series incomparable, and any change should be treated like a change of case definition — announced, dated and applied retrospectively where possible.

**6. Distinguish prior sensitivity from model sensitivity.** A conclusion that survives three priors
but collapses when the neighbour rule changes from Rook to Queen is not prior-robust in any useful
sense — it is fragile, and the prior sweep gave false comfort. Run at least one alternative
weights specification alongside the prior alternatives, and report the two sensitivities together.
The combined table is barely longer than either alone and it is much harder to misread.

**7. Keep the sweep cheap enough to actually run.** Three full MCMC fits on a county-level model is
minutes; on a tract-level model with several thousand areas it can be hours, and a sensitivity
analysis that nobody runs because it is expensive is worse than one designed to be affordable. An
integrated-nested-Laplace approximation fit is fast enough to sweep freely and close enough to the
MCMC posterior for this purpose, so use it for the sweep and reserve full sampling for the final
reported fit. State which was used for which.

The sensitivity result is best read as an overlap rather than as a count, because two priors can flag the same number of different areas:

<svg viewBox="0 0 660 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Overlap between the areas flagged under three priors. The penalised-complexity prior at log three and the one at log ten agree on eleven areas and disagree on three. The " style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Agreement Between Priors on the Flagged Set</title>
  <desc>Overlap between the areas flagged under three priors. The penalised-complexity prior at log three and the one at log ten agree on eleven areas and disagree on three. The legacy gamma prior agrees with both on only three areas and flags nothing else. Reporting only the counts — eleven, fourteen and three — would suggest the last two priors were similar when they share almost nothing.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Counts agree; membership does not</text>
  <circle cx="250" cy="140" r="80" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.6" opacity="0.75"/>
  <circle cx="360" cy="140" r="80" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.6" opacity="0.75"/>
  <circle cx="305" cy="140" r="28" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.8" opacity="0.85"/>
  <text x="305" y="144" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">11</text>
  <text x="196" y="144" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">0</text>
  <text x="416" y="144" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">3</text>
  <text x="196" y="48" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">PC, u = log 3</text>
  <text x="430" y="48" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">PC, u = log 10</text>
  <circle cx="560" cy="140" r="38" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 3" opacity="0.75"/>
  <text x="560" y="144" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">3</text>
  <text x="560" y="88" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">legacy gamma</text>
  <text x="560" y="198" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.78">a strict subset</text>
  <text x="330" y="234" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Report the overlap, not the counts &#8212; the counts alone would suggest agreement</text>
</svg>

## Compliance Notes

- **State the prior as a sentence, with its numeric form beside it.** "We assumed a 1% prior probability that residual relative risk varies by more than threefold ($\sigma \sim \text{Exp}(4.19)$)" is reviewable; a bare distribution is not.
- **Publish the sensitivity table.** It is short, it is cheap to produce, and it is the only evidence that the map is not an artefact of a default.
- **Record the prior in the run signature** alongside the seed and the expected-count model, since a re-run under a different prior is a different analysis.
- **Do not report the prior-driven areas as findings** when the sensitivity analysis shows they appear only under one prior.

## Related Topics

- [Bayesian Disease Mapping & Rate Smoothing](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/) — the parent guide covering when to smooth at all.
- [Fitting a BYM2 Model for County Disease Mapping](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/fitting-a-bym2-model-for-county-disease-mapping/) — the model these priors go into.
- [Mapping Exceedance Probabilities Instead of Raw Rates](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/mapping-exceedance-probabilities-instead-of-raw-rates/) — the decision quantity the sensitivity analysis should be run on.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Choose priors for spatial random effects in a disease map",
  "description": "Translate an epidemiological statement about plausible residual variation into a penalised-complexity prior, check it with a prior predictive, and demonstrate that the flagged areas do not depend on the choice.",
  "step": [
    { "@type": "HowToStep", "name": "State the plausible variation in words", "text": "Decide what magnitude of residual relative-risk variation is epidemiologically plausible for the condition, expressed as a probability that the standard deviation exceeds a stated value." },
    { "@type": "HowToStep", "name": "Translate to a PC prior", "text": "Convert that statement into an exponential rate on the standard deviation, keeping the sentence and the numeric form together for publication." },
    { "@type": "HowToStep", "name": "Run a prior predictive check", "text": "Simulate relative risks from the prior alone and confirm the implied spread is plausible before any data is fitted." },
    { "@type": "HowToStep", "name": "Refit under alternatives", "text": "Fit the model under at least three priors, including any legacy default, and retain the posterior draws from each." },
    { "@type": "HowToStep", "name": "Compare on the decision, not the parameter", "text": "Score agreement between fits by the overlap of the flagged area sets at the publication threshold, and publish the sensitivity table." }
  ]
}
</script>
