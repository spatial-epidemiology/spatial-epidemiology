---
title: "Surveillance Pipeline Automation & Spatial Data Quality"
description: "Running spatial epidemiology on a schedule: orchestration that is idempotent and restartable, cloud-native storage for surveillance geography, quality assertions that fail loudly, tested geospatial code, and published map products that carry their own provenance."
slug: "surveillance-pipeline-automation-and-data-quality"
type: "overview"
breadcrumb: "Pipeline Automation"
datePublished: "2026-09-18"
dateModified: "2026-09-18"
---
# Surveillance Pipeline Automation & Spatial Data Quality

A spatial surveillance pipeline is the difference between an analysis someone ran once and a system a health department can rely on every Monday morning. This section covers the engineering that makes the methods elsewhere on this site repeatable on a schedule: orchestration, storage, data quality gates, testing, and publication.

The failure that motivates all of it is quiet. A geocoder's reference data updates, a boundary file gains a new vintage, an upstream feed changes a column name — and the nightly run completes successfully with subtly wrong output that nobody notices until a cluster alert fires in the wrong county. Automation without assertions does not reduce risk; it industrialises it. Everything below is organised around making failures loud and making successful runs reconstructable.

<svg viewBox="0 0 840 470" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A scheduled surveillance pipeline from ingestion through geocoding, analysis and publication, with quality gates between stages and a provenance store beneath" style="width:100%;max-width:840px;display:block;margin:1.75rem auto">
  <title>A Scheduled Spatial Surveillance Pipeline</title>
  <desc>A left-to-right pipeline in five stages: ingest case records and reference geography, geocode and standardise addresses, run the analytical methods such as clustering and access metrics, apply disclosure control, and publish map products and tables. Between every pair of stages sits a quality gate that can halt the run. Beneath the whole pipeline runs a provenance and configuration store recording input vintages, code versions, parameters and run identifiers, and above it runs an alerting channel that carries failures without carrying protected data.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="420" y="24" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor" opacity="0.7">Every arrow is a gate that can stop the run — that is what makes the schedule safe</text>
  <rect x="30" y="44" width="780" height="44" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.6"/>
  <text x="420" y="63" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Alerting channel — failure reason, run id, stage, never a record or an address</text>
  <text x="420" y="79" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">an alert that quotes the offending row is a disclosure incident</text>
  <rect x="30" y="118" width="140" height="74" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="100" y="144" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">1 · Ingest</text>
  <text x="100" y="162" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">cases, boundaries,</text>
  <text x="100" y="178" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">denominators</text>
  <rect x="198" y="118" width="140" height="74" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="268" y="144" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">2 · Geocode</text>
  <text x="268" y="162" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">standardise, match,</text>
  <text x="268" y="178" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">flag quality</text>
  <rect x="366" y="118" width="140" height="74" rx="8" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-width="1.9" opacity="0.85"/>
  <text x="436" y="144" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">3 · Analyse</text>
  <text x="436" y="162" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">clusters, access,</text>
  <text x="436" y="178" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">exposure joins</text>
  <rect x="534" y="118" width="140" height="74" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="604" y="144" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">4 · Suppress</text>
  <text x="604" y="162" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">disclosure control</text>
  <text x="604" y="178" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">before anything leaves</text>
  <rect x="702" y="118" width="108" height="74" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/>
  <text x="756" y="144" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">5 · Publish</text>
  <text x="756" y="162" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">tiles, tables,</text>
  <text x="756" y="178" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">reports</text>
  <line x1="170" y1="155" x2="198" y2="155" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <line x1="338" y1="155" x2="366" y2="155" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <line x1="506" y1="155" x2="534" y2="155" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <line x1="674" y1="155" x2="702" y2="155" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>
  <rect x="140" y="222" width="60" height="30" rx="5" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.7"/>
  <text x="170" y="242" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">gate</text>
  <rect x="308" y="222" width="60" height="30" rx="5" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.7"/>
  <text x="338" y="242" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">gate</text>
  <rect x="476" y="222" width="60" height="30" rx="5" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.7"/>
  <text x="506" y="242" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">gate</text>
  <rect x="644" y="222" width="60" height="30" rx="5" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2" opacity="0.7"/>
  <text x="674" y="242" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">gate</text>
  <line x1="170" y1="192" x2="170" y2="222" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
  <line x1="338" y1="192" x2="338" y2="222" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
  <line x1="506" y1="192" x2="506" y2="222" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
  <line x1="674" y1="192" x2="674" y2="222" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
  <text x="420" y="284" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">row counts · geometry validity · match rate · count reconciliation · small-cell rules</text>
  <rect x="30" y="316" width="780" height="60" rx="8" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.5" opacity="0.75"/>
  <text x="420" y="340" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Provenance store — one row per run</text>
  <text x="420" y="358" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">input dataset vintages · code commit · library versions · parameters · random seeds · gate results</text>
  <line x1="100" y1="252" x2="100" y2="316" stroke="currentColor" stroke-width="1" opacity="0.25"/>
  <line x1="268" y1="252" x2="268" y2="316" stroke="currentColor" stroke-width="1" opacity="0.25"/>
  <line x1="436" y1="252" x2="436" y2="316" stroke="currentColor" stroke-width="1" opacity="0.25"/>
  <line x1="604" y1="252" x2="604" y2="316" stroke="currentColor" stroke-width="1" opacity="0.25"/>
  <line x1="756" y1="252" x2="756" y2="316" stroke="currentColor" stroke-width="1" opacity="0.25"/>
  <rect x="180" y="404" width="480" height="48" rx="8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
  <text x="420" y="424" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">Any run reconstructable from its provenance row alone</text>
  <text x="420" y="442" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.72">which is the property that makes a scheduled analysis defensible</text>
  <line x1="420" y1="376" x2="420" y2="404" stroke="currentColor" stroke-width="1.3" opacity="0.5"/>
</svg>

The pipeline is a chain of pure transformations with gates between them. Each stage reads inputs it did not create, writes outputs it fully owns, and records what it did. That shape is what makes a failed run restartable from the stage that failed rather than from the beginning, and what makes a question six months later — why did the 14 March run flag that tract — answerable.

Two organisational facts shape every one of these controls. First, the person who wrote the pipeline
is frequently not the person operating it at 6 a.m. when a run fails, so the failure has to explain
itself without requiring the author. Second, a surveillance pipeline outlives the project that
funded it; the code will be read in three years by someone with no memory of the decisions in it,
and the record left behind is the only thing that will tell them why a threshold is 0.82 rather
than 0.9.


## Data Governance & Compliance Architecture

Automation changes the governance problem rather than removing it. A manual analysis has a person between the data and the output; a scheduled one does not, so the controls must be in the code.

**The alerting channel is the most common leak.** A pipeline that emails an exception traceback has emailed whatever was in the variables — an address, a record identifier, a small-cell count. Alerts must carry a run identifier, a stage, a failure class and a count, and nothing else. Diagnostic detail stays inside the protected environment, retrievable by someone with access using the run identifier.

**Disclosure control belongs in the pipeline, not after it.** The suppression stage must run before any artifact leaves the protected boundary, and it must fail closed: if the suppression step errors, nothing publishes. Wiring it as a post-processing step on published output means a failure publishes raw counts. The rules themselves come from [Privacy-Preserving Spatial Analytics](https://www.spatial-epidemiology.org/privacy-preserving-spatial-analytics/), encoded as the machine-readable policy described in [Compliance Mapping Frameworks](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/compliance-mapping-frameworks/).

**Retention has to be scheduled too.** A pipeline that writes an intermediate per run accumulates thousands of copies of the most disclosive tables in the system. Intermediates need a lifecycle policy with the same authority as the source data's, and the policy needs to be enforced by the storage layer rather than by a cleanup script someone might disable.

**Access to run outputs is not the same as access to the pipeline.** Analysts reading published tables, operators restarting failed runs and developers changing the code are three different privilege levels, and collapsing them into one service account is how an automation system becomes the weakest link in an otherwise careful architecture.

### Where the pipeline boundary sits

The single most consequential architectural decision is where the protected boundary is drawn, and
it should be drawn as late as possible. A pipeline that de-identifies at ingestion looks safer and
is usually less safe in practice, because every stage after it that genuinely needs an address —
geocoding, exposure assignment, catchment allocation — must then be done somewhere else, by hand,
outside the audited system. The pattern that holds up is a fully protected pipeline with one
narrow, heavily instrumented egress: the suppression stage. Everything upstream of it runs on real
data under access control; nothing downstream of it has ever seen a coordinate.

That boundary also determines what testing is possible. Code running inside the protected
environment cannot be exercised by developers who lack access to it, which is why the synthetic
fixtures described later are not a convenience but a requirement — they are the only way the
address-handling stages get tested by the people who maintain them.


## Spatial Data Preparation

Scheduled pipelines have preparation problems that one-off analyses do not, all arising from the fact that the inputs change underneath them.

**Pin every reference dataset by vintage.** Boundary files, geocoder reference data, denominators and crosswalks all update. A pipeline that reads "the current tract file" produces results that change for reasons unrelated to the data it is analysing. Pin the vintage in configuration, upgrade deliberately, and record which vintage each run used — the mechanics are in [Versioning Boundary Files Across Vintages](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/versioning-boundary-files-across-vintages/).

**Assert the schema at the boundary.** An upstream feed that renames a column, changes a date format or switches a coordinate order will not raise an error in most spatial code — it will produce plausible garbage. A schema assertion at ingestion that checks column names, types, coordinate ranges and row-count plausibility catches nearly all of it.

**Enforce the coordinate reference system on entry.** Convert everything to the pipeline's working system at ingestion and assert it thereafter, following [Coordinate Reference Systems for Public Health](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/). A pipeline that carries mixed systems will eventually join two of them.

**Validate geometry before it reaches an algorithm.** Self-intersecting polygons and unclosed rings enter from upstream editing, and a spatial weights build or an overlay will either fail loudly or, worse, silently produce a slightly wrong result.

### Failure modes that only appear on a schedule

Four failure classes are specific to automation and do not occur in interactive analysis.

**Silent upstream substitution.** A feed that fails and returns an empty file, or yesterday's file,
looks like a successful run with fewer cases. A row-count plausibility check against the recent
distribution catches it; a null check does not, because the file is well-formed.

**Partial writes.** A run killed mid-write leaves a truncated output that the next stage happily
reads. Writing to a temporary location and moving atomically on completion is the fix, and it is
the single most valuable habit in pipeline engineering.

**Clock and time-zone drift.** A pipeline that defines "yesterday" in local time and a source system
that stamps records in coordinated universal time will disagree for one hour every day and for a
whole day twice a year. Define every window in one explicit time zone and store it with the run.

**Slowly accumulating state.** A cache that is never invalidated, a geocoder result table that keeps
old matches, a deduplication key that drifts — none of these fail on any single run, and all of them
degrade the output over months. They are found only by re-running an old date and comparing, which
is a check worth scheduling in its own right.


## Core Methods Overview

The five topics in this section correspond to the five things a scheduled pipeline must get right, in the order they bite.

[Orchestrating Spatial Surveillance Pipelines](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/orchestrating-spatial-surveillance-pipelines/) covers the control flow: scheduling, dependencies between stages, idempotency so a re-run is safe, restartability so a failure does not cost the whole night, and backfills that do not corrupt the present. The central design property is that every stage should be safe to run twice.

[Cloud-Native Geospatial Storage for Surveillance](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/) covers where the data lives: partitioned columnar archives that support time-sliced queries without a database, cloud-optimized rasters that can be read by window, and the vintage management that keeps a multi-year archive queryable. It extends the format reasoning in [Spatial Data Types & Formats](https://www.spatial-epidemiology.org/spatial-epidemiology-fundamentals-data-standards/spatial-data-types-formats/) from a single file to an evolving corpus.

[Spatial Data Quality Monitoring](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/spatial-data-quality-monitoring/) covers the gates themselves: geometry validity assertions, drift detection on the distribution of case geography, reconciliation of counts across geographic levels, and the scorecard that makes quality visible to people who do not read logs.

[Testing Geospatial Analysis Code](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/testing-geospatial-analysis-code/) covers correctness before deployment: property-based tests for transformations whose correct output is hard to write down, synthetic case data with known answers, pinned library versions so a dependency upgrade cannot silently change a projection, and regression tests on cluster detection output.

[Publishing Surveillance Map Products](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/publishing-surveillance-map-products/) covers the last mile: vector tiles built from already-suppressed data, read-only interfaces for partner agencies, automated static exports for recurring reports, and the standards metadata that lets a recipient know what they received.

## Threshold Tuning & Validation

A pipeline's thresholds are as consequential as any statistical parameter, and they need the same discipline.

**Gate thresholds must be derived from history, not guessed.** A rule that fails the run when the geocoding match rate drops below 85% should be set from the observed distribution of match rates over previous runs, not from a round number. Compute the historical distribution, set the threshold at a percentile that would have fired rarely, and record what it would have caught.

**Distinguish a warning from a halt.** Not every anomaly should stop a surveillance pipeline, because a halted pipeline provides no surveillance at all. Health-critical gates — disclosure control, count reconciliation — halt. Quality gates — a match rate slightly low, a boundary file a month old — warn and continue, with the warning surfaced in the scorecard.

**Reconciliation is the strongest single gate.** Counting the same quantity two ways and requiring
agreement catches more real defects than any other check. Cases summed by tract must equal cases
summed by county must equal the raw record count minus the explicitly excluded. When the three
disagree, something in the geography joined wrong, and the discrepancy names roughly where.


**Validate the whole pipeline, not each stage.** Stage tests pass while the composition fails, usually at a join. An end-to-end test on synthetic data with a known answer, run on every deployment, catches the composition errors that unit tests structurally cannot.

**Re-validate after every dependency change.** A projection library upgrade can shift coordinates by metres, which is invisible in a unit test and visible in a cluster boundary. Pin versions, upgrade deliberately, and run the regression suite as part of the upgrade rather than after it.

<svg viewBox="0 0 760 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Gate thresholds derived from the historical distribution of a quality metric, with warn and halt levels marked" style="width:100%;max-width:760px;display:block;margin:1.75rem auto">
  <title>Setting a Gate Threshold From History</title>
  <desc>A distribution of nightly geocoding match rates observed over two years of runs. The bulk of runs sit in a narrow band at the high end. A warn threshold is placed at the low percentile where roughly one run a month would have triggered, and a halt threshold is placed further out where only a genuine upstream failure would reach. The chart notes that a round number such as eighty-five per cent would have sat in the middle of the normal range for this pipeline, firing constantly and training operators to ignore it.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="380" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">A threshold that fires every night trains people to ignore it</text>
  <line x1="90" y1="240" x2="90" y2="50" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <line x1="90" y1="240" x2="700" y2="240" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
  <path d="M90,238 C200,236 300,230 390,206 C470,184 530,110 580,72 C616,58 646,54 690,52 L690,240 Z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="2.2" opacity="0.85"/>
  <line x1="300" y1="240" x2="300" y2="86" stroke="currentColor" stroke-width="1.6" opacity="0.7" stroke-dasharray="5 3"/>
  <text x="308" y="82" font-size="9.5" font-weight="700" fill="currentColor">halt: genuine upstream failure</text>
  <line x1="420" y1="240" x2="420" y2="120" stroke="currentColor" stroke-width="1.6" opacity="0.7" stroke-dasharray="5 3"/>
  <text x="428" y="116" font-size="9.5" font-weight="700" fill="currentColor">warn: about one run a month</text>
  <line x1="530" y1="240" x2="530" y2="150" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>
  <text x="538" y="146" font-size="9.5" fill="currentColor" opacity="0.8">a round 85% would sit here</text>
  <text x="538" y="162" font-size="9" fill="currentColor" opacity="0.7">inside the normal range</text>
  <text x="120" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">low</text>
  <text x="660" y="260" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.7">high</text>
  <text x="395" y="282" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" opacity="0.75">nightly geocoding match rate, two years of runs</text>
  <text x="395" y="304" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">Record what each candidate threshold would have caught before you adopt it</text>
</svg>

### What a run costs and what it is worth

Automation has a running cost that is easy to under-budget. A nightly geocode of a full case backlog,
a state-wide exposure join and a prospective scan over several disease groups is hours of compute and
a non-trivial storage bill, and it recurs. The budgeting question is not whether the pipeline is
cheaper than the manual process — it usually is not, once maintenance is counted — but what the
schedule buys. It buys three things a manual process cannot: a detection latency measured in a day
rather than a reporting cycle, an audit trail that exists by construction, and a guarantee that the
same method was applied to every week rather than whichever weeks somebody had time for.

Those benefits argue for a specific scope discipline. Run on a schedule the analyses whose value
depends on timeliness or on consistency across periods — aberration detection, weekly access
recalculation, quality scorecards. Leave on demand the analyses that are investigative, where a
human is formulating a question each time. A pipeline that schedules exploratory work produces
output nobody reads and costs the same as output somebody does.

### Migrating an existing manual analysis

Most surveillance pipelines begin as a notebook that worked. The migration that succeeds moves in a
fixed order: first make the notebook reproducible on the same inputs, pinning versions and removing
interactive state; then split it into stages with explicit inputs and outputs; then add the schema
and reconciliation assertions, which will fail immediately and reveal the informal fixes that were
happening by hand; then schedule it; and only then optimise. Reordering those steps — scheduling
first, assertions later — is how an organisation ends up with an automated system it does not trust
and cannot stop using.

The step that surprises people is the third one. A notebook that has run monthly for two years will
fail its first reconciliation assertion, because the analyst has been quietly correcting a
mismatch each month without recording it. That discovery is the main value of the migration, and it
arrives before any of the automation does.


The migration order described above is worth fixing in a diagram, because reordering it is the most common way an automation project goes wrong:

<svg viewBox="0 0 760 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Five migration steps from a working notebook to an optimised scheduled pipeline, in the order that works" style="width:100%;max-width:760px;display:block;margin:1.75rem auto">
  <title>From Notebook to Pipeline, in Order</title>
  <desc>Five steps left to right. First make the notebook reproducible on the same inputs by pinning versions and removing interactive state. Second split it into stages with explicit inputs and outputs. Third add schema and reconciliation assertions, which typically fail immediately and reveal informal monthly fixes. Fourth schedule it. Fifth optimise. A note under the third step records that its first failure is the main value of the migration, and a warning notes that scheduling before asserting produces an automated system nobody trusts.</desc>
  <rect class="svg-bg" x="0" y="0" width="100%" height="100%" style="fill:var(--surface)"/>
  <text x="380" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">Assert before you schedule; optimise last</text>
  <rect x="20" y="56" width="132" height="70" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="86" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">1 · Reproduce</text>
  <text x="86" y="100" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">pin versions,</text>
  <text x="86" y="114" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">drop hidden state</text>
  <rect x="170" y="56" width="132" height="70" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="236" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">2 · Split</text>
  <text x="236" y="100" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">stages with explicit</text>
  <text x="236" y="114" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">inputs and outputs</text>
  <rect x="320" y="56" width="132" height="70" rx="8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.9" opacity="0.85"/>
  <text x="386" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">3 · Assert</text>
  <text x="386" y="100" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">schema and</text>
  <text x="386" y="114" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">reconciliation</text>
  <rect x="470" y="56" width="132" height="70" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="536" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">4 · Schedule</text>
  <text x="536" y="100" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">only once it</text>
  <text x="536" y="114" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">fails loudly</text>
  <rect x="620" y="56" width="120" height="70" rx="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <text x="680" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">5 · Optimise</text>
  <text x="680" y="100" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">with tests</text>
  <text x="680" y="114" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="0.75">protecting it</text>
  <line x1="152" y1="91" x2="170" y2="91" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="302" y1="91" x2="320" y2="91" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="452" y1="91" x2="470" y2="91" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="602" y1="91" x2="620" y2="91" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
  <line x1="386" y1="126" x2="386" y2="156" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
  <rect x="236" y="156" width="300" height="50" rx="7" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="5 3" opacity="0.6"/>
  <text x="386" y="176" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">first failure reveals the monthly hand-fix</text>
  <text x="386" y="194" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.75">the main value of the migration</text>
  <text x="380" y="244" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">Scheduling before asserting automates a process nobody has verified</text>
</svg>

## Operationalization & Output Standards

**One run, one identifier, one provenance row.** Every artifact the pipeline produces carries the run identifier that made it. That single convention answers most operational questions: which inputs produced this map, which code version, what were the parameters, did the gates pass.

**Outputs are immutable.** A run writes new artifacts rather than overwriting yesterday's. Overwriting destroys the ability to compare, to roll back, and to explain what a recipient saw last week.

**Publish with standards metadata.** A map product leaving the agency needs its lineage, its spatial and temporal extent, its constraints on use, and its contact — the ISO 19115 content described in [Documenting a Release With ISO 19115 Metadata](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/publishing-surveillance-map-products/documenting-a-release-with-iso-19115-metadata/). Without it an interagency recipient cannot tell a suppressed product from an unsuppressed one.

**Serialize for the consumer.** GeoParquet for analysts, cloud-optimized GeoTIFF for rasters, vector tiles for web maps, and a plain CSV with a data dictionary for the people who will open it in a spreadsheet regardless of what you provide.

## Production Implementation Checklist

- [ ] Every stage safe to run twice, with re-runs producing identical output from identical inputs
- [ ] Failed runs restartable from the failed stage rather than from the beginning
- [ ] All reference datasets pinned by vintage in configuration and recorded per run
- [ ] Schema assertions at every ingestion boundary covering names, types, ranges and row counts
- [ ] Coordinate reference system converted once at ingestion and asserted thereafter
- [ ] Geometry validity checked before any spatial algorithm consumes a layer
- [ ] Gate thresholds derived from the historical distribution, with what they would have caught recorded
- [ ] Halting gates and warning gates distinguished deliberately and documented
- [ ] Disclosure control inside the pipeline, before the protected boundary, failing closed
- [ ] Alerts carrying run identifier, stage and failure class only, never a record or an address
- [ ] Intermediates governed by an enforced retention policy, not a cleanup script
- [ ] Reader, operator and developer privileges separated rather than sharing one service account
- [ ] Library and projection-engine versions pinned, with a regression suite run on every upgrade
- [ ] End-to-end test on synthetic data with a known answer run on every deployment
- [ ] Every artifact stamped with its run identifier, and outputs written immutably
- [ ] Published products accompanied by standards metadata stating lineage, extent and constraints

## Frequently Asked Questions

**Do I need a workflow orchestrator, or will cron do?**
Cron is adequate for a single job with no dependencies and no restart requirement. The moment one stage depends on another, or a failure should skip downstream work rather than run it on stale inputs, an orchestrator earns its complexity. The deciding question is not scale but whether a partial failure needs to be handled correctly.

**How do I test spatial code when the correct answer is a geometry?**
By testing properties rather than values. A reprojection round-trip should return the original coordinates within tolerance; an areal interpolation should conserve totals; a buffer should contain its input. Those assertions are writable even when the expected output geometry is not, and they catch the errors that matter.

**Should the pipeline run on protected data or on a de-identified copy?**
On protected data, inside the protected environment, with de-identification as a pipeline stage rather than a precondition. Building the pipeline against a de-identified copy means the geocoding and exposure joins — the stages that require real addresses — are never exercised by the automation.

**What belongs in provenance?**
Enough to rebuild the run: input dataset identifiers and vintages, the code commit, library versions, every parameter, every random seed, and the gate results. If a reviewer with that row and access to the archive cannot reproduce the output, the provenance is incomplete.

**How much should a pipeline do before a human looks at it?**
Everything up to publication, and nothing past it for a product that will be read as an official statement. A fully automated release is appropriate for internal dashboards and inappropriate for a public cluster alert, where the cost of an automated false positive is measured in community alarm rather than in a rerun.

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "Run Spatial Epidemiology on a Schedule Safely",
  "description": "Build a surveillance pipeline whose stages are idempotent and restartable, whose inputs are pinned and asserted, whose gates are derived from history, and whose outputs carry reconstructable provenance.",
  "step": [
    { "@type": "HowToStep", "name": "Pin and assert the inputs", "text": "Pin every reference dataset by vintage, assert schema, coordinate reference system and geometry validity at the ingestion boundary, and record the vintages used per run." },
    { "@type": "HowToStep", "name": "Make every stage safe to re-run", "text": "Design stages as pure transformations that fully own their outputs, so a re-run produces identical results and a failure is restartable from the failed stage." },
    { "@type": "HowToStep", "name": "Set gates from history", "text": "Derive thresholds from the observed distribution of each quality metric over previous runs, and decide deliberately which gates halt and which only warn." },
    { "@type": "HowToStep", "name": "Put disclosure control inside", "text": "Run suppression before any artifact crosses the protected boundary and make it fail closed, so an error publishes nothing rather than raw counts." },
    { "@type": "HowToStep", "name": "Keep alerts content-free", "text": "Emit run identifier, stage, failure class and counts only, leaving diagnostic detail retrievable inside the protected environment." },
    { "@type": "HowToStep", "name": "Record provenance per run", "text": "Write one row per run carrying input vintages, code commit, library versions, parameters, seeds and gate results, and stamp every artifact with the run identifier." },
    { "@type": "HowToStep", "name": "Publish with metadata", "text": "Serialize products for their consumers and attach standards metadata stating lineage, extent and constraints so recipients can tell what they received." }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    { "@type": "Question", "name": "Do I need a workflow orchestrator, or will cron do?", "acceptedAnswer": { "@type": "Answer", "text": "Cron suffices for a single job with no dependencies and no restart requirement. Once one stage depends on another, or a failure should skip downstream work rather than run it on stale inputs, an orchestrator earns its complexity. The deciding question is partial-failure handling, not scale." } },
    { "@type": "Question", "name": "How do I test spatial code when the correct answer is a geometry?", "acceptedAnswer": { "@type": "Answer", "text": "Test properties rather than values: a reprojection round-trip should return the original coordinates within tolerance, an areal interpolation should conserve totals, a buffer should contain its input. These assertions are writable when an expected geometry is not." } },
    { "@type": "Question", "name": "Should the pipeline run on protected data or a de-identified copy?", "acceptedAnswer": { "@type": "Answer", "text": "On protected data inside the protected environment, with de-identification as a pipeline stage rather than a precondition, so the geocoding and exposure joins that need real addresses are actually exercised by the automation." } },
    { "@type": "Question", "name": "What belongs in a pipeline's provenance record?", "acceptedAnswer": { "@type": "Answer", "text": "Enough to rebuild the run: input dataset identifiers and vintages, the code commit, library versions, every parameter, every random seed and the gate results. If a reviewer with that row and archive access cannot reproduce the output, it is incomplete." } },
    { "@type": "Question", "name": "How much should a pipeline do before a human looks at it?", "acceptedAnswer": { "@type": "Answer", "text": "Everything up to publication, and nothing past it for a product read as an official statement. Full automation suits internal dashboards but not a public cluster alert, where a false positive costs community alarm rather than a rerun." } }
  ]
}
</script>

## Related Topics

- [Orchestrating Spatial Surveillance Pipelines](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/orchestrating-spatial-surveillance-pipelines/) — scheduling, idempotency, restartability and safe backfills.
- [Cloud-Native Geospatial Storage for Surveillance](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/cloud-native-geospatial-storage/) — partitioned archives, cloud-optimized rasters and vintage management.
- [Spatial Data Quality Monitoring](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/spatial-data-quality-monitoring/) — the assertions and drift detectors behind every gate above.
- [Testing Geospatial Analysis Code](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/testing-geospatial-analysis-code/) — property-based tests, synthetic fixtures and regression suites.
- [Publishing Surveillance Map Products](https://www.spatial-epidemiology.org/surveillance-pipeline-automation-and-data-quality/publishing-surveillance-map-products/) — tiles, partner interfaces, report exports and standards metadata.
