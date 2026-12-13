# Global tree ecoregion gap closure — provisional v1

Owner-approved Surface-only extension (R-04/R-08/R-11; F-02/F-06/F-07/F-10). All 794 previous profiles preserved. 53 new profiles (24 woody, 29 explicit empty core/native baselines), 847 total, 56 explicit empty including Rock and Ice. 29 new visual identities. No generator, renderer, runtime, UI or shared contract change. Montréal integration unchanged.

## Evidence and limitations

Per-profile notes link habitat evidence. Native contemporary baseline excludes introduced plantations and historical extinct wild forests (Rapa Nui and Ascension). Zero recipes represent the dominant core, not proof of absence in all margins or of all woody plants. Sayan, Ordos, Yellow Sea, Southeast Tibet, Ghorat and Madagascar ericoid thickets require additional local ecotone work. Sparse positive recipes cannot resolve elevation, hydrology, salinity or island limits: Atacama groundwater refugia, Auckland rata, Nihoa palms, Amsterdam vs Saint Paul, Europa vs Bassas da India and Trindade vs Martin Vaz are not geographical distribution maps. Local habitat masks remain necessary. New presets are botanical-informed adaptations of existing analogs, not photograph-calibrated species models; dimensions, clumping, proportions and phenology are estimates, and foliage sizes are crown-scale rendering proxies. Itigi and Europa woody forms require visual review. Asian sparse analogs and Madagascar/Ghats species composition need occurrence validation. Evergreen recipes omit synchronized autumn coloration; cold-deciduous curves approximate regional timing. No surveyed density or abundance claim.

## Added profiles

| ECO1 | Name | Woody identities | Candidate stems / eligible ha |
|---|---|---|---:|
| 17 | Madagascar humid forests | symphonia-fasciculata, tambourissa-purpurea, ravenea-sambiranensis | 720 |
| 18 | Madagascar subhumid forests | tambourissa-purpurea, symphonia-fasciculata, uapaca-bojeri | 550 |
| 33 | Zambezian evergreen dry forests | cryptosepalum-exfoliatum, marquesia-macroura | 520 |
| 37 | Ascension scrub and grasslands | Explicit empty | 0 |
| 46 | Itigi-Sumbu thicket | baphia-burttii, euphorbia-ingens | 950 |
| 67 | Amsterdam-Saint Paul Islands temperate grasslands | phylica-arborea | 380 |
| 68 | Tristan Da Cunha-Gough Islands shrub and grasslands | phylica-arborea | 360 |
| 83 | Madagascar ericoid thickets | Explicit empty | 0 |
| 96 | Ile Europa and Bassas da India xeric scrub | euphorbia-stenoclada, rhizophora-mucronata | 400 |
| 117 | Adelie Land tundra | Explicit empty | 0 |
| 118 | Central South Antarctic Peninsula tundra | Explicit empty | 0 |
| 119 | Dronning Maud Land tundra | Explicit empty | 0 |
| 120 | East Antarctic tundra | Explicit empty | 0 |
| 121 | Ellsworth Land tundra | Explicit empty | 0 |
| 122 | Ellsworth Mountains tundra | Explicit empty | 0 |
| 123 | Enderby Land tundra | Explicit empty | 0 |
| 124 | Marie Byrd Land tundra | Explicit empty | 0 |
| 125 | North Victoria Land tundra | Explicit empty | 0 |
| 126 | Northeast Antarctic Peninsula tundra | Explicit empty | 0 |
| 127 | Northwest Antarctic Peninsula tundra | Explicit empty | 0 |
| 128 | Prince Charles Mountains tundra | Explicit empty | 0 |
| 130 | South Antarctic Peninsula tundra | Explicit empty | 0 |
| 132 | South Victoria Land tundra | Explicit empty | 0 |
| 133 | Southern Indian Ocean Islands tundra | Explicit empty | 0 |
| 134 | Transantarctic Mountains tundra | Explicit empty | 0 |
| 142 | Lord Howe Island subtropical forests | cryptocarya-triplinervis, drypetes-deplanchei, howea-forsteriana, howea-belmoreana | 620 |
| 164 | New Caledonia dry forests | diospyros-fasciculosa, drypetes-deplanchei, acacia-spirorbis | 430 |
| 196 | Antipodes Subantarctic Islands tundra | metrosideros-umbellata | 360 |
| 254 | North Western Ghats montane rain forests | dipterocarpus-indicus, mesua-ferrea, magnolia-nilagirica | 620 |
| 271 | South Western Ghats montane rain forests | cullenia-exarillata, mesua-ferrea, magnolia-nilagirica | 600 |
| 275 | Sri Lanka montane rain forests | calophyllum-walkeri, syzygium-rotundifolium, magnolia-nilagirica | 650 |
| 312 | Rann of Kutch seasonal salt marsh | salvadora-persica, tamarix-aphylla | 95 |
| 455 | Cocos Island moist forests | sacoglottis-holdridgei | 700 |
| 509 | Trindade-Martin Vaz Islands tropical forests | cyathea-copelandii, colubrina-glandulosa | 450 |
| 533 | Islas Revillagigedo dry forests | ficus-cotinifolia, guettarda-insularis | 550 |
| 555 | Hispaniolan pine forests | pinus-occidentalis | 530 |
| 598 | Atacama desert | strombocarpa-tamarugo | 100 |
| 628 | Rapa Nui and Sala y Gómez subtropical forests | Explicit empty | 0 |
| 641 | Northwest Hawai'i scrub | pritchardia-remota | 180 |
| 728 | Emin Valley steppe | elaeagnus-angustifolia, salix-alba | 110 |
| 736 | Sayan Intermontane steppe | Explicit empty | 0 |
| 742 | Bohai Sea saline meadow | tamarix-chinensis | 200 |
| 748 | Yellow Sea saline meadow | Explicit empty | 0 |
| 749 | Altai alpine meadow and tundra | Explicit empty | 0 |
| 752 | Ghorat-Hazarajat alpine meadow | Explicit empty | 0 |
| 753 | Hindu Kush alpine meadow | Explicit empty | 0 |
| 755 | Khangai Mountains alpine meadow | larix-gmelinii, pinus-sylvestris | 70 |
| 761 | Ordos Plateau steppe | Explicit empty | 0 |
| 763 | Qilian Mountains subalpine meadows | Explicit empty | 0 |
| 765 | Southeast Tibet shrublands and meadows | Explicit empty | 0 |
| 766 | Sulaiman Range alpine meadows | pinus-gerardiana, juniperus-seravschanica | 130 |
| 770 | Yarlung Zanbo arid steppe | Explicit empty | 0 |
| 784 | Yamal-Gydan tundra | Explicit empty | 0 |

## Verification

Actual branch placement and phenology modules executed in a JavaScript isolate with import/export adapted and a preset lookup shim (IDs from existing profiles and new/selected source catalogs); 7555 targeted assertions passed. All 847 profiles validated structurally, new placements deterministic, membership and annual bounds checked, Montréal seed-42 4-ha count unchanged (1133). Original entries preserved and ECO1 coverage checked. Actual preset registry and full geometry generation, native Node suite, browser/GPU, game and headset checks not run. No performance claim. Data remains under 4 MiB. Actual context token usage not measured.
