---
title: "Privacy-Preserving Spatial Analytics for Public Health Data Release"
description: "How public health agencies release case-level and small-area health data without re-identifying individuals — geographic masking, spatial k-anonymity, dasymetric suppression, and differential privacy inside one governed, audit-ready disclosure-control pipeline."
slug: "privacy-preserving-spatial-analytics"
type: "overview"
breadcrumb: "Privacy-Preserving Spatial Analytics"
datePublished: "2026-07-13"
dateModified: "2026-07-13"
---
# Privacy-Preserving Spatial Analytics for Public Health Data Release

Privacy-preserving spatial analytics is the discipline of releasing case-level and small-area health data — outbreak points, disease rates, screening counts — without letting anyone reverse the geography back to a named individual. This section walks the full disclosure-control path an agency owns: a re-identification threat model for both point and areal data, a governance architecture that routes each dataset to the right protection, four method families that trade privacy against analytic utility in different ways, and the validation and audit machinery that makes a release defensible when a regulator or a journalist asks how it was produced.

The problem is not abstract. A single de-identified case point carries a latitude and longitude precise enough to name a household; a choropleth of rates over census blocks can leak a count of one when a rare diagnosis meets a small denominator. Location is itself a direct identifier the moment it is precise enough, and stripping names does nothing to fix that. The four method families below — perturbing points, generalizing to k-anonymous areas, suppressing small counts, and injecting calibrated noise — are the only defensible answers, and choosing among them is a governance decision, not a preference.

<svg viewBox="0 0 820 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Governed disclosure-control architecture routing raw case points through a method choice to a validated public release" style="width:100%;max-width:820px;display:block;margin:1.75rem auto">
  <title>Disclosure-Control Architecture for Health Data Release</title>
  <desc>A horizontal governed pipeline. Stage one, de-identified case points arrive from ingestion. Stage two classifies the release as point or areal and reads the disclosure policy. Stage three chooses a control, fanning out to four method families: geographic masking, spatial k-anonymity, dasymetric small-count suppression, and differential privacy. Stage four validates disclosure risk against a k-anonymity and epsilon-budget threshold. Stage five emits the released product — a safe map or statistic. An immutable audit log band runs underneath every stage.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <defs>
    <marker id="pp-arr" markerWidth="9" markerHeight="9" refX="7" refY="3.5" orient="auto">
      <path d="M0,0 L0,7 L9,3.5 z" fill="currentColor" opacity="0.55"/>
    </marker>
  </defs>
  <text x="410" y="24" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" opacity="0.65">Governed disclosure control — raw case points become a validated, audit-stamped public release</text>
  <rect x="14" y="40" width="150" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="89" y="64" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">1 · Raw case</text>
  <text x="89" y="79" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">points</text>
  <text x="89" y="94" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">de-identified</text>
  <rect x="178" y="40" width="150" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="253" y="64" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">2 · Classify</text>
  <text x="253" y="79" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">release</text>
  <text x="253" y="94" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">point · areal</text>
  <rect x="342" y="40" width="150" height="62" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="2" opacity="0.85"/>
  <text x="417" y="64" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">3 · Choose</text>
  <text x="417" y="79" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">control</text>
  <text x="417" y="94" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">covered here</text>
  <rect x="506" y="40" width="150" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="581" y="64" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">4 · Validate</text>
  <text x="581" y="79" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">disclosure risk</text>
  <text x="581" y="94" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">k · &#949; budget</text>
  <rect x="670" y="40" width="136" height="62" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>
  <text x="738" y="64" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">5 · Released</text>
  <text x="738" y="79" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">product</text>
  <text x="738" y="94" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">safe map</text>
  <line x1="164" y1="71" x2="178" y2="71" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#pp-arr)"/>
  <line x1="328" y1="71" x2="342" y2="71" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#pp-arr)"/>
  <line x1="492" y1="71" x2="506" y2="71" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#pp-arr)"/>
  <line x1="656" y1="71" x2="670" y2="71" stroke="currentColor" stroke-width="1.5" opacity="0.6" marker-end="url(#pp-arr)"/>
  <line x1="417" y1="102" x2="417" y2="132" stroke="currentColor" stroke-width="1.4" opacity="0.5"/>
  <path d="M417,132 L110,132 L110,160" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pp-arr)"/>
  <path d="M417,132 L315,132 L315,160" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pp-arr)"/>
  <path d="M417,132 L520,132 L520,160" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pp-arr)"/>
  <path d="M417,132 L725,132 L725,160" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" marker-end="url(#pp-arr)"/>
  <rect x="36" y="160" width="148" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <text x="110" y="181" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Geographic</text>
  <text x="110" y="196" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">masking</text>
  <rect x="241" y="160" width="148" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <text x="315" y="181" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Spatial</text>
  <text x="315" y="196" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">k-anonymity</text>
  <rect x="446" y="160" width="148" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <text x="520" y="181" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Dasymetric</text>
  <text x="520" y="196" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">suppression</text>
  <rect x="651" y="160" width="148" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <text x="725" y="181" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Differential</text>
  <text x="725" y="196" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">privacy</text>
  <path d="M110,210 L110,234 L581,234 L581,102" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.32" stroke-dasharray="4 4"/>
  <path d="M315,210 L315,234" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.32" stroke-dasharray="4 4"/>
  <path d="M520,210 L520,234" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.32" stroke-dasharray="4 4"/>
  <path d="M725,210 L725,234 L581,234" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.32" stroke-dasharray="4 4"/>
  <text x="345" y="228" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.55">every method re-converges to disclosure-risk validation &#8594;</text>
  <rect x="14" y="286" width="792" height="42" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="410" y="306" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Immutable disclosure-control audit log</text>
  <text x="410" y="320" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">RNG seed &#183; mask parameters &#183; k threshold &#183; &#949; budget spent &#183; suppression rules — spans every stage</text>
  <line x1="89" y1="102" x2="89" y2="286" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <line x1="253" y1="102" x2="253" y2="286" stroke="currentColor" stroke-width="1" opacity="0.18"/>
  <line x1="738" y1="102" x2="738" y2="286" stroke="currentColor" stroke-width="1" opacity="0.18"/>
</svg>

The architecture is one deterministic function, not a menu. The same input, the same random seed, and the same policy file must always produce the same release, because a disclosure-control step that cannot be reproduced cannot be audited — and an unauditable release is one you cannot defend the day someone claims a patient was re-identified from your map. The choice of control at stage three is bound to a policy hash written at stage one and re-checked at stage four, so the protection applied is always the protection that was authorized.

## The Re-Identification Threat Model

Every disclosure decision starts from an adversary model: who is attacking, what they already know, and what they gain. In public health releases the realistic adversary is not a cryptographer but a motivated neighbor, an insurer, an investigative reporter, or a data broker holding a commercial address list. Their power comes from *linkage* — joining your released geography to an external table that maps location to identity. The threat differs sharply between point data and areal data, and conflating the two is the most common way agencies leak.

For **point-level data** — one geocoded record per case — the coordinate is the vulnerability. A residential geocode at full precision is effectively a household identifier; reverse-geocoding services turn it back into a mailing address in one call. Publishing "de-identified" case points with names removed but coordinates intact is disclosure by another name. The relevant risk metric is *spatial k-anonymity*: how many candidate households could plausibly have generated the released location. If the answer is one, the release names a patient. A defensible point release therefore either perturbs each coordinate so that at least $k$ households are equally plausible sources, or abandons points for an aggregated product.

For **areal data** — counts or rates over census units — the vulnerabilities are the *small numerator* and the *small denominator*. A count of 1 in a block group is an individual; a count that equals the block group's entire population of a demographic subgroup is that person by deduction. Worse, differencing attacks combine multiple "safe-looking" tables: if a county total and every constituent tract but one are published, the missing tract is recoverable by subtraction. Areal risk is quantified by minimum cell counts, by the complementary suppression needed to defeat differencing, and — when a formal guarantee is required — by a differential-privacy budget that bounds what any single record can contribute to any published number.

Two properties make health geography especially exposed. First, disease is rare, so numerators are small and small numerators are inherently identifying. Second, the covariates that make epidemiology useful — age, sex, race, diagnosis — are exactly the quasi-identifiers an adversary uses for linkage, so a stratified rate map multiplies disclosure risk with every stratum. The threat model is the input to method selection: you cannot choose a control until you have written down the adversary's auxiliary data and the geographic resolution the release actually requires.

## Governance & Decision Architecture

Disclosure control is a governed workflow before it is a Python function. The policy — minimum cell count, target $k$, whether a formal privacy budget is spent and how much — is set by a data governance body and encoded once, as the same machine-readable object referenced in your [compliance mapping frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/). The pipeline's job is to enforce that policy deterministically and to record enough evidence that an external reviewer can re-run the decision. Governance answers three questions in order: what resolution does the use case genuinely need, what does the adversary know, and what guarantee must the release carry.

The decision architecture then routes each dataset. Point releases that must preserve fine-scale spatial pattern for analysis route to masking; point releases where any household-level inference is unacceptable route to aggregation. Areal releases route to suppression when the audience needs raw counts and to differential privacy when the release will be queried repeatedly or combined with others, because repeated exact queries are what differencing attacks exploit. The routing is not mutually exclusive — a production release often masks points *and* suppresses the small-count strata of the aggregate built from them — but every branch lands in the same validation gate.

```python
# Policy-driven routing gate for a health data release.
# Pinned: geopandas==0.14.4, pyproj==3.6.1
import hashlib
import json
import logging

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("disclosure.route")

def route_release(kind: str, policy: dict) -> str:
    """Map (data kind, governance policy) to a disclosure-control method.

    kind:   'point' | 'areal'
    policy: parsed disclosure policy — the SAME object hashed into provenance.
    """
    # Bind the exact policy to this decision so the route is reconstructable.
    policy_hash = hashlib.sha256(
        json.dumps(policy, sort_keys=True).encode()
    ).hexdigest()

    if kind == "point":
        method = "geomask" if policy["preserve_point_pattern"] else "aggregate_k_anon"
    elif kind == "areal":
        # Repeatedly queried or linkable products need a formal guarantee.
        method = "differential_privacy" if policy["formal_guarantee"] else "small_count_suppression"
    else:
        raise ValueError(f"Unknown release kind: {kind!r}")

    log.info("route kind=%s method=%s target_k=%s policy_sha256=%s",
             kind, method, policy.get("target_k"), policy_hash[:12])
    return method
```

The audit log is the load-bearing artifact. For a masking run it must capture the random seed, the displacement parameters, and the achieved minimum $k$; for a suppression run, the threshold and the complementary cells suppressed; for a differential-privacy run, the mechanism, the sensitivity, and the $\varepsilon$ spent against the budget. None of these entries may contain a raw coordinate or a true small count — the log proves *what protection was applied* without itself becoming a disclosure vector.

## The Four Method Families — When to Reach for Each

The four families are complementary, each matched to a data geometry and a guarantee. The overview below states the decision rule; the linked guides carry the production implementations.

**[Geographic masking](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/)** perturbs each case point by a random displacement, preserving an analyzable point pattern while breaking the exact address. Reach for it when downstream users genuinely need point-level geometry — kernel density surfaces, distance-based cluster tests — and an approximate location is analytically sufficient. Its weakness is that a naive perturbation can land a masked point on or beside the true one, and its strength depends entirely on the local population surface, which is why masking must be paired with validation.

**[Spatial k-anonymity for microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/)** makes the guarantee explicit: a masked or aggregated location satisfies spatial $k$-anonymity if at least $k$ people are plausibly at least as close to the released location as the true subject. Formally, for a released location $\ell$ and true location $x$ over a population surface, the achieved anonymity is

$$k(\ell) = \big|\{\,p : d(p, \ell) \le d(x, \ell)\,\}\big|,$$

the count of population within the displacement disc. Reach for this family when you must *prove* a per-record guarantee rather than assert one, or when adaptive areal aggregation is preferable to point perturbation for rare-disease microdata.

**[Dasymetric population suppression](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/)** protects areal counts and rate maps by suppressing cells whose numerator or denominator falls below a threshold, and refining where population actually lives using ancillary land-use data so suppression is neither too timid nor too destructive. Reach for it when the release is a choropleth of counts or rates and the audience needs the true (not noised) values wherever they are safe to show. The subtlety is complementary suppression: hiding one small cell is pointless if it can be recovered by subtracting the visible cells from a published total.

**[Differential privacy for spatial aggregates](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/)** adds calibrated noise to published counts so that the presence or absence of any single individual changes every output only within a bounded factor. A mechanism $M$ satisfies $\varepsilon$-differential privacy if for all datasets $D, D'$ differing in one record and all output sets $S$,

$$\Pr[M(D) \in S] \le e^{\varepsilon}\,\Pr[M(D') \in S].$$

The Laplace mechanism achieves this for a count query of sensitivity $\Delta f = 1$ by adding noise drawn from $\mathrm{Laplace}(0, 1/\varepsilon)$. Reach for it when the release will be queried repeatedly, combined with other releases, or published across nested geographies where a formal, composable guarantee is the only defense against differencing. Its cost is utility: small $\varepsilon$ buys strong privacy but injects noise that can swamp a rare-disease signal, so the budget must be allocated deliberately.

| Data geometry | Analytic need | Reach for | Guarantee |
|---|---|---|---|
| Case points, pattern must survive | approximate location OK | Geographic masking | plausible-source, validated by k |
| Case points, rare disease microdata | provable per-record anonymity | Spatial k-anonymity / adaptive aggregation | explicit $k$ |
| Areal counts / rate choropleth | true values where safe | Dasymetric suppression | min cell count + complementary suppression |
| Repeatedly queried or nested tables | composable, adversary-agnostic | Differential privacy | $\varepsilon$-bounded |

In practice a mature program layers them: mask the points, aggregate the masked points to a $k$-anonymous areal unit, suppress the small strata, and — if the table feeds a public query interface — spend a differential-privacy budget on the counts. The families are not rivals; they are stages of defense in depth.

The four families are not interchangeable, and the cleanest way to see why is to plot what each
costs against what each buys:

<svg viewBox="0 0 660 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The four disclosure-control families positioned by the strength of their privacy guarantee against how much analytic utility they preserve" style="width:100%;max-width:660px;display:block;margin:1.75rem auto">
  <title>Privacy Guarantee Against Analytic Utility</title>
  <desc>Four method families plotted by the formal strength of their privacy guarantee on the horizontal axis and the analytic utility they preserve on the vertical axis. Geomasking preserves high utility but offers only an empirical, attack-dependent guarantee. Spatial k-anonymity offers a stronger but still syntactic guarantee at moderate utility cost. Small-count suppression offers a firm guarantee for the suppressed cells only, at the cost of missing data exactly where rates matter most. Differential privacy offers the only formal, composable guarantee, and pays for it with noise that dominates small counts.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="330" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">There is no free corner of this plot</text>
  <rect x="63" y="56" width="1.6" height="192" fill="currentColor" opacity="0.55"/>
  <rect x="64" y="247" width="560" height="1.6" fill="currentColor" opacity="0.55"/>
  <text x="34" y="152" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" transform="rotate(-90 34 152)">utility retained</text>
  <text x="344" y="296" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">strength of the guarantee &#8594;</text>
  <text x="120" y="268" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">empirical</text>
  <text x="330" y="268" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">syntactic</text>
  <text x="540" y="268" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">formal, composable</text>
  <circle cx="112" cy="92" r="13" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.6"/>
  <text x="112" y="70" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Geomasking</text>
  <text x="112" y="122" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">point-level analysis survives</text>
  <circle cx="292" cy="136" r="13" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.6"/>
  <text x="292" y="114" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Spatial k-anonymity</text>
  <text x="292" y="166" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">geography coarsens where it must</text>
  <circle cx="392" cy="206" r="13" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.6"/>
  <text x="392" y="234" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Small-count suppression</text>
  <text x="392" y="184" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">holes exactly where rates matter</text>
  <circle cx="556" cy="170" r="13" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.6"/>
  <text x="556" y="148" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">Differential privacy</text>
  <text x="556" y="200" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">noise dominates small counts</text>
  <text x="330" y="314" text-anchor="middle" font-size="10.5" font-weight="600" fill="currentColor" opacity="0.72">Pick the weakest guarantee that satisfies the obligation &#8212; stronger is not better if it destroys the analysis</text>
</svg>

That last line is the part most often got wrong in both directions. Reaching for differential
privacy on a release that a documented k-anonymity threshold would satisfy buys a guarantee nobody
required and hands the epidemiologist a rate surface too noisy to use. Reaching for geomasking on a
release that will be joined to a small-area denominator buys almost nothing, because an attacker who
can reconstruct the denominator can often undo the displacement. The obligation comes first, the
method second.

## Composition Is the Failure Nobody Plans For

Each family above is safe in isolation and none of them is safe when applied repeatedly to
overlapping data. This is the single most common way an agency's disclosure control fails in
practice, and it fails silently, because every individual release passed its own review.

<svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three separately-approved releases of the same underlying cases, whose intersection reconstructs information none of them disclosed alone" style="width:100%;max-width:700px;display:block;margin:1.75rem auto">
  <title>Three Safe Releases That Are Not Safe Together</title>
  <desc>Three overlapping releases drawn from the same case register. A quarterly rate map by census tract, an annual count by ZIP code, and an age-stratified table by county each cleared review on their own. Their intersection is shaded: subtracting the ZIP totals from the tract totals over the overlapping period narrows several cells to a single individual, disclosing information that no one of the three releases contained.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="350" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="currentColor">Each release passed review; the three together did not</text>
  <circle cx="278" cy="150" r="86" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.6" opacity="0.7"/>
  <circle cx="422" cy="150" r="86" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.6" opacity="0.7"/>
  <circle cx="350" cy="212" r="86" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.6" opacity="0.7"/>
  <circle cx="350" cy="172" r="24" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="2"/>
  <rect x="112" y="78" width="168" height="40" rx="7" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.2" opacity="0.55"/>
  <text x="196" y="96" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">quarterly rates</text>
  <text x="196" y="110" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">by tract</text>
  <rect x="428" y="78" width="168" height="40" rx="7" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.2" opacity="0.55"/>
  <text x="512" y="96" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">annual counts</text>
  <text x="512" y="110" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">by ZIP</text>
  <text x="350" y="286" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">age-stratified table by county</text>
  <text x="480" y="176" font-size="9.5" font-weight="700" fill="currentColor">n = 1</text>
  <line x1="376" y1="172" x2="472" y2="172" stroke="currentColor" stroke-width="1.2" opacity="0.55"/>
  <text x="350" y="60" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.75">same case register, three publication schedules</text>
</svg>

The defence is a release register rather than a cleverer method: one record per published product,
carrying the source extract, the geography, the period, the strata, and the control applied. Before
any new release, the register is queried for products that overlap it on the same cases, and the
disclosure review is run against the *union*, not against the new product alone. Under differential
privacy this is formalised as budget composition and the arithmetic is explicit; under the other
three families there is no arithmetic, so the register and a human reviewer are the whole of the
control.

Two practical rules follow. Keep the register even for products that were exempt from review, since
an exempt product still constrains what a later one may disclose. And treat a change of geography
between releases of the same series as a new product rather than a continuation: a series that
publishes by tract for three years and by ZIP thereafter has released two different aggregations of
the same people, which is exactly the situation the intersection above depends on.

The table-level and point-level protections above each defend one product. Real disclosure risk usually comes from combinations of products, and [Disclosure Review & Release Governance](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/disclosure-review-and-release-governance/) covers the process around them: a register of every release, automated checks for recoverable counts across overlapping tables, a review board that works from a common checklist, and residual risk statements with named owners that are kept current as releases accumulate.

## Upstream and Downstream Connections

Disclosure control does not begin at masking and it does not end at a file. **Upstream**, the raw geocodes arrive from an ingestion layer whose de-identification rules are already defined by the governing compliance policy — HIPAA Safe Harbor's prohibition on retaining fine geography for small populations, GDPR's data-minimization mandate to discard precise coordinates once an aggregate is assigned. Those rules set the policy this section enforces; the routing gate above is where they become executable assertions rather than documentation. If ingestion already coarsened geography to Safe Harbor limits, the disclosure budget you have left to spend is smaller, and the method choice must account for it.

**Downstream**, the released product is consumed by exactly the analyses this site documents elsewhere. A masked point layer feeds point-pattern cluster detection; a suppressed rate map feeds the autocorrelation and hotspot methods in [disease clustering and spatial statistical modeling](https://www.spatial-epidemiology.org/disease-clustering-spatial-statistical-modeling/). This coupling is the reason masking cannot be evaluated in isolation: a displacement large enough to guarantee $k$-anonymity but small enough to preserve a real cluster is the target, and only a downstream cluster test tells you whether the pattern survived. The provenance record threads both directions — the same policy hash that ingestion stamped, that disclosure control enforced, and that the published statistic carries, is what lets a reviewer reconcile the whole chain after the fact.

### Who signs, and what they are signing

Disclosure control fails as often through unclear authority as through weak method. A release that
three people each believed somebody else had reviewed is the classic case, and it is prevented by
naming a single accountable approver per product rather than a committee. That person is signing a
specific claim: that the control applied is adequate for this data, at this geography, given
everything else already published from the same register. They cannot make that claim without the
release register, which is why the register is a precondition for the signature rather than a
record of it.

## Production Implementation Checklist

- [ ] Adversary model written down: auxiliary data assumed, and the required geographic resolution justified against it
- [ ] Release classified as point or areal, and routed by policy — not by analyst preference
- [ ] Disclosure policy encoded as a machine-readable object and hashed (SHA-256) into the run provenance
- [ ] Point releases masked with a logged RNG seed and displacement parameters, then validated for achieved minimum $k$
- [ ] Areal releases screened for small numerators and denominators, with complementary suppression to defeat differencing
- [ ] Differential-privacy releases record mechanism, sensitivity, and $\varepsilon$ spent against a declared budget
- [ ] No raw coordinate or true small count ever written to the audit log
- [ ] Downstream cluster/rate analysis re-run on the protected product to confirm the epidemiological signal survived
- [ ] Same policy hash carried from ingestion through disclosure control to the published artifact
- [ ] Library versions pinned and recorded alongside the release

## Frequently Asked Questions

**Isn't removing names and addresses enough to de-identify case data?**
No. A residential coordinate at full precision is itself a direct identifier — reverse-geocoding turns it back into an address, and linkage against a commercial address list re-attaches a name. De-identification of spatial data means controlling the geography (mask, aggregate, suppress, or noise it), not just stripping the obvious fields.

**How do I choose between masking, suppression, and differential privacy?**
Start from data geometry and guarantee. Points whose pattern must survive go to geographic masking; areal counts that must stay true where safe go to dasymetric suppression; anything queried repeatedly or combined with other releases goes to differential privacy for a composable guarantee. Rare-disease microdata that needs a provable per-record floor goes to spatial k-anonymity.

**What is a differencing attack and which method defends against it?**
A differencing attack recovers a suppressed or noised value by subtracting published neighbors from a published total — for example, deriving one hidden tract from a county total and all other tracts. Complementary suppression defends static tables; differential privacy defends repeatedly queried or nested-geography releases by bounding every record's contribution to every output.

**Why must the whole pipeline be deterministic and audited?**
Because the day someone alleges a patient was re-identified from your map, your defense is the provenance record: the seed, the parameters, the achieved $k$, the $\varepsilon$ spent, and the policy hash proving the protection applied was the protection authorized. An unreproducible release is indefensible regardless of how careful the analyst was.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Release Public Health Spatial Data Without Re-Identifying Individuals",
  "description": "Route de-identified case data through a governed disclosure-control pipeline: model the threat, choose masking, aggregation, suppression, or differential privacy, validate disclosure risk, and publish an audit-stamped product.",
  "step": [
    { "@type": "HowToStep", "name": "Model the adversary", "text": "Write down what auxiliary data an attacker holds and the geographic resolution the use case genuinely needs, then classify the release as point or areal." },
    { "@type": "HowToStep", "name": "Route by policy", "text": "Encode the disclosure policy as a machine-readable object, hash it into provenance, and route point releases to masking or aggregation and areal releases to suppression or differential privacy." },
    { "@type": "HowToStep", "name": "Apply the control", "text": "Perturb points with a logged seed, aggregate to k-anonymous units, suppress small numerators and denominators with complementary suppression, or add Laplace noise against a declared epsilon budget." },
    { "@type": "HowToStep", "name": "Validate disclosure risk", "text": "Confirm each masked point achieves at least k plausible sources, that no small cell survives, and that the epsilon spent stays within budget." },
    { "@type": "HowToStep", "name": "Publish and prove", "text": "Emit the released product with the policy hash, seed, achieved k, and epsilon spent recorded in an immutable audit log that contains no raw coordinates or true small counts." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Isn't removing names and addresses enough to de-identify case data?", "acceptedAnswer": { "@type": "Answer", "text": "No. A residential coordinate at full precision is itself a direct identifier because reverse-geocoding turns it back into an address and linkage against a commercial address list re-attaches a name. De-identification of spatial data means controlling the geography by masking, aggregating, suppressing, or noising it, not just stripping the obvious fields." } },
    { "@type": "Question", "name": "How do I choose between masking, suppression, and differential privacy?", "acceptedAnswer": { "@type": "Answer", "text": "Start from data geometry and required guarantee. Points whose pattern must survive go to geographic masking; areal counts that must stay true where safe go to dasymetric suppression; anything queried repeatedly or combined with other releases goes to differential privacy for a composable guarantee; rare-disease microdata needing a provable per-record floor goes to spatial k-anonymity." } },
    { "@type": "Question", "name": "What is a differencing attack and which method defends against it?", "acceptedAnswer": { "@type": "Answer", "text": "A differencing attack recovers a suppressed or noised value by subtracting published neighbors from a published total, such as deriving one hidden tract from a county total and all other tracts. Complementary suppression defends static tables; differential privacy defends repeatedly queried or nested-geography releases by bounding every record's contribution to every output." } },
    { "@type": "Question", "name": "Why must the whole pipeline be deterministic and audited?", "acceptedAnswer": { "@type": "Answer", "text": "Because if someone alleges a patient was re-identified from a map, the defense is the provenance record: the seed, the parameters, the achieved k, the epsilon spent, and the policy hash proving the protection applied was the protection authorized. An unreproducible release is indefensible regardless of analyst care." } }
  ]
}
</script>

## Related Topics

- [Geographic Masking Techniques](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/geographic-masking-techniques/) — perturbing case points to break exact addresses while preserving analyzable spatial pattern.
- [Spatial K-Anonymity for Microdata](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/k-anonymity-for-spatial-microdata/) — proving a per-record anonymity floor for case-point and rare-disease releases.
- [Dasymetric Population Suppression](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/dasymetric-population-suppression/) — small-count suppression and land-use-refined protection for rate maps.
- [Differential Privacy for Spatial Aggregates](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/) — calibrated noise and privacy-budget allocation across nested geographies.
- [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/) — the HIPAA/GDPR policy layer that sets the disclosure rules this section enforces.
