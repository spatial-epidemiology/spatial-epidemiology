export default {
  name: "Spatial Epidemiology & Public Health GIS Automation",
  shortName: "Spatial Epi",
  url: "https://www.spatial-epidemiology.org",
  lang: "en",
  locale: "en_US",
  description:
    "A practitioner-focused resource for spatial epidemiology, public health GIS automation, and compliance-ready spatial analytics.",
  tagline:
    "Production pipelines for disease clustering, healthcare access, and privacy-preserving spatial analysis.",
  author: "Spatial Epidemiology",
  themeColor: "#0e7c86",
  themeColorDark: "#0c1a20",
  backgroundColor: "#f6fafb",
  navLabels: {
    "spatial-epidemiology-fundamentals-data-standards": "Fundamentals",
    "disease-clustering-spatial-statistical-modeling": "Disease Clustering",
    "healthcare-access-network-analysis-automation": "Healthcare Access",
    "privacy-preserving-spatial-analytics": "Privacy Analytics"
  },

  // Topic areas added in the maturity release, surfaced on the homepage so new
  // work is reachable in one click rather than only through a section page.
  newThisRelease: [
    "/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/",
    "/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/",
    "/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/",
    "/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/",
    "/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/"
  ],

  // A curated entry set. The full catalogue is reachable from each section page;
  // listing every guide here would bury the ones worth starting with.
  startHere: [
    "/spatial-epidemiology-fundamentals-data-standards/coordinate-reference-systems-for-public-health/how-to-align-wgs84-and-utm-for-county-health-data/",
    "/spatial-epidemiology-fundamentals-data-standards/geocoding-quality-and-address-standardization/measuring-geocoder-match-rate-bias-in-surveillance-data/",
    "/spatial-epidemiology-fundamentals-data-standards/spatial-weights-matrix-construction/queen-vs-rook-contiguity-weights-in-libpysal/",
    "/spatial-epidemiology-fundamentals-data-standards/areal-interpolation-and-boundary-harmonization/crosswalking-2010-to-2020-census-tracts-for-trend-analysis/",
    "/disease-clustering-spatial-statistical-modeling/global-local-morans-i-implementation/calculating-local-morans-i-for-infectious-disease-outbreaks/",
    "/disease-clustering-spatial-statistical-modeling/space-time-cluster-detection/running-a-prospective-space-time-scan-for-early-warning/",
    "/disease-clustering-spatial-statistical-modeling/bayesian-disease-mapping-and-rate-smoothing/fitting-a-bym2-model-for-county-disease-mapping/",
    "/disease-clustering-spatial-statistical-modeling/getis-ord-gi-hotspot-detection/detecting-hotspot-instability-across-weight-specifications/",
    "/healthcare-access-network-analysis-automation/spatial-equity-index-calculation/calculating-the-two-step-floating-catchment-area-index/",
    "/healthcare-access-network-analysis-automation/public-transit-accessibility-modeling/building-gtfs-travel-time-matrices-for-clinic-access/",
    "/privacy-preserving-spatial-analytics/geographic-masking-techniques/donut-geomasking-for-patient-address-points/",
    "/privacy-preserving-spatial-analytics/differential-privacy-for-spatial-aggregates/adding-laplace-noise-to-census-tract-case-counts/"
  ]
};
