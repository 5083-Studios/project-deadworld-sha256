# Oceania and Malay Archipelago ecoregion placement — provisional checkpoint

Owner-approved Surface-only v1 extension (R-04/R-08/R-11; F-02/F-06/F-07/F-10). 130 new profiles, 794 total, 95 reused visual identities. All 664 previous profiles preserved. No generator, renderer, runtime, UI or public contract changes. Existing viewer consumes the data; live geographic integration remains Montréal-only.

## Evidence and calibration

Per-profile notes link regional habitat evidence. In Western New Guinea, Mamberamo field plots reported 379–484 stems/ha in primary forest and 279–505 in swamp forest at DBH ≥10 cm ([study](https://www.mdpi.com/1999-4907/12/12/1790)). These are context, not directly assigned output counts. The pilot's candidate density is reduced by woodland masks and separation thinning. [Australian NVIS](https://www.dcceew.gov.au/environment/land/publications/nvis-fact-sheet-series-4-2) distinguishes open woodland, dense rainforest, mallee, mulga and other vegetation types; [New Zealand DOC](https://www.doc.govt.nz/nature/native-plants/podocarp-hardwood-forests/) and [beech forest](https://www.doc.govt.nz/nature/native-plants/beech-forest) inform regional mixtures. Borneo peat dome composition follows [peat forest research](https://agupubs.onlinelibrary.wiley.com/doi/10.1002/2014JG002796); Sumatran peat excludes Bornean Shorea albida. Pacific forest composition uses FAO, One Earth and USGS/USDA habitat descriptions, not an island-by-island inventory. Northern Australian boab is dry-winter deciduous; eucalypts remain evergreen ([phenology research](https://researchers.cdu.edu.au/en/publications/leaf-phenology-of-woody-species-in-a-north-australian-tropical-sa/)); southern seasonal deciduous/semideciduous taxa use provisional dry-season phases. No synchronized autumn colors in evergreen forests. All proportions, spacing, candidate densities, clump geometry, size distributions and phenology keyframes are artistic ecological estimates; not measured ecoregion means. Many species associations are regional analogs and need occurrence validation. Habitat masks do not distinguish elevation, salinity, local island ranges, wetlands or soil. Coastal-only proxies are particularly incomplete. Treeless core recipes omit woody ecotones. Sparse patches can return no trees in an individual hectare.

## Unconfigured units (not falsely marked treeless)

- 142 Lord Howe Island subtropical forests
- 164 New Caledonia dry forests
- 196 Antipodes Subantarctic Islands tundra
- 628 Rapa Nui and Sala y Gómez subtropical forests
- 641 Northwest Hawai'i scrub

These need additional identity/local habitat research. Do not infer native tree absence. Rapa Nui needs toromiro and historical/current vegetation distinction; Lord Howe needs endemic palms and hardwoods; New Caledonian dry forest specialists and subantarctic southern rata/woody ecotones are missing; Northwest Hawai'i requires individual island native vegetation checks. Additional missing identity and locality caveats are recorded in the profiles and regional identity research documents.

## Verification

Actual branch placement and phenology modules run in JavaScript isolate with import/preset-ID shims; 68733 targeted assertions, all catalog profiles structurally validated, new patch determinism and membership, seasonal bounds, boab/eucalypt contrast, rainforest/desert contrast, unchanged Montréal 1133 trees per 4 ha. All referenced identities checked against branch source catalogs in initial validation. Representative seed-42 generated 1-ha counts: Central Range Papuan montane rain forests 365; Northern New Guinea lowland rain and freshwater swamp forests 390; Kimberly tropical savanna 23; Jarrah-Karri forest and shrublands 221; Great Sandy-Tanami desert 0; Borneo lowland rain forests 371; Borneo peat swamp forests 437; Hawai'i tropical moist forests 507; Tuamotu tropical moist forests 25. Not field measurements. Added native regression assertions. Native Node suite, browser viewer, live in-game rendering and headset/performance tests not run. Data remains below 4 MiB by conservative estimated UTF-8 size. No claim of complete ecological calibration.
