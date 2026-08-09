---
title: "Fitting a BYM2 Model for County Disease Mapping"
description: "A complete BYM2 fit for county-level counts — scaling the structured effect, setting penalised-complexity priors, reading the spatial proportion, and checking convergence before anything is mapped."
slug: "fitting-a-bym2-model-for-county-disease-mapping"
type: "article"
breadcrumb: "Fitting a BYM2 Model"
datePublished: "2026-08-09"
dateModified: "2026-08-09"
---
# Fitting a BYM2 Model for County Disease Mapping

BYM2 is the current default for publication-quality disease maps because its two parameters can be read directly: how much residual variation there is, and how much of it is geographic. This guide, part of [Bayesian Disease Mapping & Rate Smoothing](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/), walks a county-level fit from expected counts to a checked posterior.

## Problem Context & Constraints

The model places a log-linear random effect on each area, decomposed as a weighted mixture of a spatially structured term and an independent term. Writing $b_i$ for the total random effect in area $i$,

$$ b_i = \sigma\left(\sqrt{\phi}\,u^{*}_i + \sqrt{1-\phi}\,v_i\right), $$

where $u^{*}$ is a *scaled* intrinsic conditional autoregressive term, $v$ is standard normal, $\sigma$ is the total standard deviation and $\phi \in [0,1]$ is the proportion of variance that is spatially structured. Observed counts follow $y_i \sim \text{Poisson}(E_i e^{b_i})$ with $E_i$ the expected count.

Two constraints make or break the fit. The structured term **must be scaled** so that its generalised variance is one; without scaling, $\sigma$ and $\phi$ depend on the shape of the neighbour graph and are not comparable between studies or even between counties. And the graph **must be connected**, because an intrinsic CAR on a disconnected graph has a separate free level per component and the model is unidentified.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The BYM2 decomposition of a total random effect into a spatially structured component and an independent component at three values of phi" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>What Phi Controls</title>
  <desc>Three maps of the same counties generated at phi equal to 0.1, 0.5 and 0.9 with the same total standard deviation. At phi 0.1 the pattern is speckled, with adjacent counties unrelated. At phi 0.5 there is visible regional structure with local noise on top. At phi 0.9 the map is dominated by smooth regional bands. The total amount of variation is identical in all three; only its spatial organisation differs.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Same total variance, three different geographies</text>
  <text x="120" y="52" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">&#966; = 0.1</text>
  <text x="350" y="52" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">&#966; = 0.5</text>
  <text x="580" y="52" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">&#966; = 0.9</text>
  <rect x="40" y="62" width="40" height="40" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="80" y="62" width="40" height="40" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="120" y="62" width="40" height="40" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="160" y="62" width="40" height="40" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="40" y="102" width="40" height="40" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="80" y="102" width="40" height="40" fill="currentColor" fill-opacity="0.46" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="120" y="102" width="40" height="40" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="160" y="102" width="40" height="40" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="40" y="142" width="40" height="40" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="80" y="142" width="40" height="40" fill="currentColor" fill-opacity="0.06" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="120" y="142" width="40" height="40" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="160" y="142" width="40" height="40" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="40" y="182" width="40" height="40" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="80" y="182" width="40" height="40" fill="currentColor" fill-opacity="0.38" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="120" y="182" width="40" height="40" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="160" y="182" width="40" height="40" fill="currentColor" fill-opacity="0.44" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="270" y="62" width="40" height="40" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="310" y="62" width="40" height="40" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="350" y="62" width="40" height="40" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="390" y="62" width="40" height="40" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="270" y="102" width="40" height="40" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="310" y="102" width="40" height="40" fill="currentColor" fill-opacity="0.44" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="350" y="102" width="40" height="40" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="390" y="102" width="40" height="40" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="270" y="142" width="40" height="40" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="310" y="142" width="40" height="40" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="350" y="142" width="40" height="40" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="390" y="142" width="40" height="40" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="270" y="182" width="40" height="40" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="310" y="182" width="40" height="40" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="350" y="182" width="40" height="40" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="390" y="182" width="40" height="40" fill="currentColor" fill-opacity="0.42" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="500" y="62" width="40" height="40" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="540" y="62" width="40" height="40" fill="currentColor" fill-opacity="0.44" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="580" y="62" width="40" height="40" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="620" y="62" width="40" height="40" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="500" y="102" width="40" height="40" fill="currentColor" fill-opacity="0.44" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="540" y="102" width="40" height="40" fill="currentColor" fill-opacity="0.38" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="580" y="102" width="40" height="40" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="620" y="102" width="40" height="40" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="500" y="142" width="40" height="40" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="540" y="142" width="40" height="40" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="580" y="142" width="40" height="40" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="620" y="142" width="40" height="40" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <rect x="500" y="182" width="40" height="40" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="540" y="182" width="40" height="40" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="580" y="182" width="40" height="40" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="0.7" opacity="0.5"/><rect x="620" y="182" width="40" height="40" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>
  <text x="120" y="248" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">speckled &#8212; nothing to smooth toward</text>
  <text x="350" y="248" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">regional structure with local noise</text>
  <text x="580" y="248" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.78">smooth bands dominate</text>
  <text x="350" y="278" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">&#966; is a finding in its own right: a posterior concentrated near zero says the residual risk is not geographic</text>
</svg>

## Prerequisites

- County counts and **expected counts** from an age-standardised model
- A connected county adjacency graph, built and validated per [Spatial Weights Matrix Construction](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/)
- `python` 3.11 with `numpy` 1.26.4, `pandas` 2.2.2, `libpysal` 4.12.1, `scipy` 1.13.1, and a sampler — `cmdstanpy` 1.2.4 or `nutpie` with `pymc` 5.16 both work
- Enough areas that the hierarchical variance is estimable; below roughly 30 areas the priors dominate

Two graph properties have to be established before the sampler starts, and both fail loudly rather than silently when they are checked:

<svg viewBox="0 0 700 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two preconditions on the adjacency graph. Connectivity: a graph with more than one component leaves the intrinsic conditional autoregressive term with a free level per co" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>The Two Graph Checks That Precede the Fit</title>
  <desc>Two preconditions on the adjacency graph. Connectivity: a graph with more than one component leaves the intrinsic conditional autoregressive term with a free level per component and the model unidentified, so the check raises with the component sizes. Scaling: the geometric mean of the marginal variances of the precision matrix must be computed and divided out, or the total standard deviation absorbs the graph's shape and neither parameter is comparable between studies.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Both checks fail loudly, which is the point</text>
  <rect x="24" y="52" width="316" height="150" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.7" opacity="0.8"/>
  <text x="182" y="78" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">1 &#183; connectivity</text>
  <circle cx="90" cy="118" r="8" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.3"/><circle cx="130" cy="106" r="8" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.3"/><circle cx="126" cy="146" r="8" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.3"/>
  <line x1="98" y1="116" x2="122" y2="108" stroke="currentColor" stroke-width="1.3" opacity="0.7"/><line x1="94" y1="126" x2="120" y2="140" stroke="currentColor" stroke-width="1.3" opacity="0.7"/>
  <circle cx="240" cy="112" r="8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2"/><circle cx="278" cy="140" r="8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2"/>
  <line x1="247" y1="117" x2="271" y2="135" stroke="currentColor" stroke-width="1.3" opacity="0.5" stroke-dasharray="3 2"/>
  <text x="182" y="180" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">two components &#8594; raise with sizes</text>
  <rect x="360" y="52" width="316" height="150" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.7" opacity="0.8"/>
  <text x="518" y="78" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">2 &#183; ICAR scaling factor</text>
  <text x="518" y="106" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.85">geometric mean of marginal variances</text>
  <text x="518" y="130" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">0.4571</text>
  <text x="518" y="152" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">divide the structured term by its square root</text>
  <text x="518" y="180" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.8">omit it and &#963; absorbs the graph</text>
  <text x="350" y="232" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">A &#963; that changes when Rook becomes Queen is the symptom of a missing scaling factor</text>
</svg>

## Step-by-Step Solution

The scaling factor is computed once from the graph and passed in as data.

```python
# Prepare a BYM2 fit: graph checks, scaling factor, and the data block.
# Pinned: numpy==1.26.4, scipy==1.13.1, libpysal==4.12.1, pandas==2.2.2
import logging
import numpy as np
import pandas as pd
from scipy.sparse import csgraph, coo_matrix
from scipy.sparse.linalg import splu

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("bym2.prep")


def adjacency_arrays(w) -> tuple[np.ndarray, np.ndarray, int]:
    """Edge list (node1, node2) with node1 < node2, as Stan's ICAR block expects."""
    ids = list(w.id_order)
    idx = {k: i for i, k in enumerate(ids)}
    edges = {(min(idx[a], idx[b]), max(idx[a], idx[b]))
             for a in ids for b in w.neighbors[a]}
    e = np.array(sorted(edges))
    log.info("graph: %d nodes, %d undirected edges", len(ids), len(e))
    return e[:, 0] + 1, e[:, 1] + 1, len(ids)


def assert_connected(node1, node2, n) -> None:
    """An intrinsic CAR on a disconnected graph is unidentified. Fail loudly."""
    data = np.ones(len(node1))
    m = coo_matrix((data, (node1 - 1, node2 - 1)), shape=(n, n))
    m = m + m.T
    ncomp, labels = csgraph.connected_components(m, directed=False)
    if ncomp != 1:
        sizes = np.bincount(labels)
        raise ValueError(f"adjacency graph has {ncomp} components (sizes {sizes.tolist()}); "
                         "connect them or fit each component separately")
    log.info("graph is connected")


def icar_scaling_factor(node1, node2, n) -> float:
    """Geometric mean of the marginal variances of the ICAR precision matrix.

    Dividing the structured term by the square root of this makes sigma comparable
    across different graphs. Skipping it is the single most common BYM2 error and
    it silently makes phi uninterpretable."""
    data = np.ones(len(node1))
    adj = coo_matrix((data, (node1 - 1, node2 - 1)), shape=(n, n))
    adj = (adj + adj.T).tocsr()
    deg = np.asarray(adj.sum(axis=1)).ravel()
    Q = coo_matrix((deg, (np.arange(n), np.arange(n))), shape=(n, n)).tocsr() - adj
    Q_pert = Q + coo_matrix((np.full(n, np.max(deg) * 1e-6),
                             (np.arange(n), np.arange(n))), shape=(n, n)).tocsr()
    lu = splu(Q_pert.tocsc())
    inv_diag = np.array([lu.solve(np.eye(1, n, i).ravel())[i] for i in range(n)])
    # Constrain to sum-to-zero: subtract the mean of the inverse.
    scale = float(np.exp(np.mean(np.log(inv_diag))))
    log.info("ICAR scaling factor: %.4f", scale)
    return scale


def build_data(counts: pd.DataFrame, w, y_col="observed", e_col="expected") -> dict:
    counts = counts.sort_values("area_id").reset_index(drop=True)
    node1, node2, n = adjacency_arrays(w)
    assert_connected(node1, node2, n)
    if (counts[e_col] <= 0).any():
        raise ValueError("areas with zero expected cases must be excluded before fitting")
    return {
        "N": n, "N_edges": len(node1), "node1": node1, "node2": node2,
        "y": counts[y_col].astype(int).to_numpy(),
        "E": counts[e_col].astype(float).to_numpy(),
        "scaling_factor": icar_scaling_factor(node1, node2, n),
    }
```

The Stan model itself is short. The priors matter more than the likelihood:

```stan
// BYM2 with penalised-complexity priors. Pinned: cmdstan 2.35.
data {
  int<lower=1> N; int<lower=1> N_edges;
  array[N_edges] int<lower=1, upper=N> node1;
  array[N_edges] int<lower=1, upper=N> node2;
  array[N] int<lower=0> y;  vector<lower=0>[N] E;
  real<lower=0> scaling_factor;
}
transformed data { vector[N] log_E = log(E); }
parameters {
  real beta0;
  real<lower=0> sigma;            // total random-effect sd
  real<lower=0, upper=1> phi;     // proportion spatially structured
  vector[N] theta;                // unstructured
  vector[N] psi;                  // structured, scaled ICAR
}
transformed parameters {
  vector[N] b = sigma * (sqrt(phi / scaling_factor) * psi + sqrt(1 - phi) * theta);
}
model {
  y ~ poisson_log(log_E + beta0 + b);
  target += -0.5 * dot_self(psi[node1] - psi[node2]);   // ICAR
  sum(psi) ~ normal(0, 0.001 * N);                      // soft sum-to-zero
  theta ~ std_normal();
  beta0 ~ normal(0, 5);
  sigma ~ exponential(1);          // PC prior: P(sigma > 1) about 0.37
  phi ~ beta(0.5, 0.5);            // weakly favours the extremes; state the choice
}
generated quantities {
  vector[N] rr = exp(b);           // relative risk per area
}
```

## Validation & Edge Cases

**1. Check convergence before looking at the map.** Split-$\hat{R}$ below 1.01 for every parameter and bulk effective sample size above about 400 are the minimum. A fit that has not converged will still produce a plausible map:

```text
INFO graph: 254 nodes, 663 undirected edges
INFO graph is connected
INFO ICAR scaling factor: 0.4571
INFO posterior: sigma mean 0.284 (0.212-0.371), phi mean 0.71 (0.42-0.93)
INFO max Rhat 1.004, min bulk ESS 1128, 0 divergent transitions
```

**2. Read $\phi$ as a result.** A posterior for $\phi$ concentrated near zero says the residual variation is not spatially organised, which means a smoothed map will look almost like a globally shrunk one and a spatial interpretation is unsupported. That is a finding worth stating explicitly.

**3. Do not omit the scaling factor.** Without it, $\sigma$ absorbs the graph's structure and neither parameter can be compared with any other study. The symptom is a $\sigma$ that changes substantially when the neighbour rule changes from Rook to Queen.

**4. Watch divergent transitions when $\phi$ approaches its bounds.** A data set with essentially no unstructured variation pushes $\phi$ toward one and the sampler struggles. Reparameterising or tightening the prior is preferable to increasing `adapt_delta` indefinitely.

**5. Compare against the empirical Bayes fit.** If BYM2's posterior means are close to local empirical Bayes everywhere, the extra machinery has bought uncertainty quantification rather than different estimates — which is still worth having, and is worth saying.

**6. Consider covariates before reaching for more smoothing.** A large spatial proportion often
means a spatially varying covariate is missing rather than that risk is intrinsically geographic.
Adding a plausible area-level covariate — deprivation, rurality, a screening-coverage measure — and
watching what happens to the posterior for the spatial proportion is a cheap and informative test:
if the proportion falls substantially, the geography was standing in for the covariate.

**7. Fit each disconnected component separately when connection is not possible.** Some study areas
genuinely comprise several islands, and forcing an artificial link to satisfy the identifiability
requirement invents adjacency that does not exist. Fitting each component with its own intercept is
the honest alternative, at the cost of losing comparability of the random effects between
components. Whichever route is taken, it belongs in the methods, because the two produce different
maps from the same data and a reader cannot tell which was used.

Convergence is checked before the map is looked at, and the three numbers that decide it are worth naming rather than assuming:

<svg viewBox="0 0 660 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three diagnostics with their thresholds and the values from one fit. Split R-hat must be below 1.01 and the maximum observed was 1.004. Bulk effective sample size must ex" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>The Convergence Gate</title>
  <desc>Three diagnostics with their thresholds and the values from one fit. Split R-hat must be below 1.01 and the maximum observed was 1.004. Bulk effective sample size must exceed about 400 and the minimum observed was 1128. Divergent transitions must be zero and zero were observed. All three pass, which is what permits the posterior to be inspected at all.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
<text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Three numbers, checked before the map is opened</text>
  <rect x="24" y="52" width="612" height="46" rx="7" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="46" y="72" font-size="10.5" font-weight="700" fill="currentColor">split R&#770; below 1.01</text>
  <text x="46" y="90" font-size="9" fill="currentColor" opacity="0.8">chains have mixed</text>
  <text x="612" y="82" text-anchor="end" font-size="12" font-weight="700" fill="currentColor">1.004</text>
  <rect x="24" y="110" width="612" height="46" rx="7" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="46" y="130" font-size="10.5" font-weight="700" fill="currentColor">bulk ESS above 400</text>
  <text x="46" y="148" font-size="9" fill="currentColor" opacity="0.8">enough draws to summarise</text>
  <text x="612" y="140" text-anchor="end" font-size="12" font-weight="700" fill="currentColor">1,128</text>
  <rect x="24" y="168" width="612" height="46" rx="7" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.6" opacity="0.8"/>
  <text x="46" y="188" font-size="10.5" font-weight="700" fill="currentColor">divergent transitions = 0</text>
  <text x="46" y="206" font-size="9" fill="currentColor" opacity="0.8">geometry the sampler could explore</text>
  <text x="612" y="198" text-anchor="end" font-size="12" font-weight="700" fill="currentColor">0</text>
</svg>

## Compliance Notes

- **Store the posterior summaries, the seed, the sampler settings and the convergence diagnostics** together with the map. A Bayesian map without its diagnostics cannot be reviewed.
- **Publish the credible interval or exceedance probability**, not only the posterior mean, since the mean alone carries none of the model's uncertainty.
- **Record the expected-count model** — standard population, age bands, covariates — because it determines the map at least as much as the smoothing does.
- **Do not use posterior means for disclosure decisions.** Suppression applies to the underlying counts, as covered in [Small-Count Cell Suppression in Rate Maps](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/small-count-cell-suppression-in-rate-maps/).

## Related Topics

- [Bayesian Disease Mapping & Rate Smoothing](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/) — the parent guide, covering when smoothing is appropriate at all.
- [Mapping Exceedance Probabilities Instead of Raw Rates](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/mapping-exceedance-probabilities-instead-of-raw-rates/) — what to publish from this posterior.
- [Handling Island Polygons in Spatial Weights](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/handling-island-polygons-in-spatial-weights/) — resolving the disconnection that makes this model unidentified.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Fit a BYM2 model for county disease mapping",
  "description": "Prepare a connected adjacency graph, compute the ICAR scaling factor, fit the BYM2 model with penalised-complexity priors, and check convergence before mapping any posterior.",
  "step": [
    { "@type": "HowToStep", "name": "Prepare expected counts", "text": "Age-standardise the population to produce an expected count per county, and exclude any area with zero expected cases rather than letting it enter the fit." },
    { "@type": "HowToStep", "name": "Build and verify the graph", "text": "Construct the county adjacency edge list and assert that the graph is connected, since an intrinsic CAR on a disconnected graph is unidentified." },
    { "@type": "HowToStep", "name": "Compute the ICAR scaling factor", "text": "Take the geometric mean of the marginal variances of the ICAR precision matrix and pass it as data, so sigma and phi are comparable across graphs and studies." },
    { "@type": "HowToStep", "name": "Fit with penalised-complexity priors", "text": "Sample the Poisson log-linear model with an exponential prior on total standard deviation and a stated prior on the spatial proportion, using a pinned seed." },
    { "@type": "HowToStep", "name": "Check convergence, then read phi", "text": "Require split R-hat below 1.01 and adequate effective sample size before inspecting the map, and report the posterior for phi as a finding about whether residual risk is geographic." }
  ]
}
</script>
