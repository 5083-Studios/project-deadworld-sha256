import assert from "node:assert/strict";
import {treePresets,sampleTreePreset,generatePresetTree} from "../src/rendering/trees/presets.js";
import {treeLods,buildTreeSkeletonLod} from "../src/rendering/trees/skeleton.js";
import {buildOptimizedTreeFoliageLod} from "../src/rendering/trees/foliage-clusters.js";
for(const p of treePresets){
 assert.ok(Object.isFrozen(p.skeleton.ranges));
 const variants=new Set();
 for(const seed of [0,1,42,57,123456,4294967295]){
  const c=sampleTreePreset(p.id,seed);
  assert.deepEqual(c,sampleTreePreset(p.id,seed));
  for(const [group,opts] of [[p.skeleton,c.skeletonOptions],[p.foliage,c.foliageOptions],[p.bark,c.barkOptions],[p.material,c.materialOptions]])for(const [key,[min,max]] of Object.entries(group.ranges))assert.ok(opts[key]>=min-1e-6&&opts[key]<=max+1e-6,p.id+" "+key);
  const t=generatePresetTree(p.id,seed);
  assert.equal(t.skeleton.heightMeters,c.skeletonOptions.heightMeters);
  assert.equal(t.skeleton.diameterMeters,c.skeletonOptions.diameterMeters);
  for(const lod of treeLods){
   const mesh=buildTreeSkeletonLod(t.skeleton,lod),f=buildOptimizedTreeFoliageLod(t.foliage,lod);
   assert.equal(f.lod,lod);assert.ok(Number.isFinite(f.triangles));assert.ok(mesh);
   if(lod==="medium"&&f.clusterKey)variants.add(f.clusterKey);
  }
 }
 assert.ok(variants.size<=4,p.id+" foliage variants");
}
assert.throws(()=>sampleTreePreset("invalid",0),RangeError);
assert.throws(()=>sampleTreePreset(treePresets[0].id,-1),RangeError);
console.log(treePresets.length+" presets x 6 seeds x 4 LODs validated");

const palo=sampleTreePreset('parkinsonia-microphylla',42);
assert.equal(palo.skeletonFamily,'tortuous');assert.ok(palo.skeletonOptions.crownStart>=.13&&palo.skeletonOptions.crownStart<=.30);
const sag=sampleTreePreset('carnegiea-gigantea',42);assert.ok(sag.skeletonOptions.heightMeters<=9.5&&sag.skeletonOptions.diameterMeters<=.55);
const sab=generatePresetTree('sabal-palmetto',42);
assert.ok(sab.foliage.instances.length>=24);
const elevations=sab.foliage.instances.map(i=>i.matrix[9]/Math.hypot(...i.matrix.slice(8,11)));
assert.ok(Math.min(...elevations)<-.3&&Math.max(...elevations)>.3,'full fan crown elevation');
const medium=buildOptimizedTreeFoliageLod(sab.foliage,'medium'),low=buildOptimizedTreeFoliageLod(sab.foliage,'low');
assert.equal(medium.batches.reduce((n,b)=>n+b.instanceCount,0),sab.foliage.instances.length);
assert.equal(low.batches.reduce((n,b)=>n+b.instanceCount,0),Math.ceil(sab.foliage.instances.length/2));

// Owner-approved second visual size pass; both range endpoints and exceptions.
const sizeRanges={
 "pinus-caribaea":[[1.4,2.7],[.12,.24]],
 "pinus-strobus":[[1.3,2.4],[.11,.21]],
 "pinus-banksiana":[[.64,1.3],[.07,.15]],
 "prosopis-glandulosa":[[.8,1.5],[.56,1.04]],
 "ceiba-pentandra":[[3.6,6.6],[3,5.4]],
 "rhizophora-mangle":[[.4,.75],[.25,.48]],
 "cyathea-arborea":[[1.6,3],[.65,1]],
 "acer-saccharum":[[.99,1.705],[.77,1.265]]
};
for(const [id,[length,width]] of Object.entries(sizeRanges)){
 const ranges=treePresets.find(p=>p.id===id).foliage.ranges;
 assert.deepEqual(ranges.lengthMeters,length);assert.deepEqual(ranges.widthMeters,width);
}
assert.deepEqual(treePresets.find(p=>p.id==="carnegiea-gigantea").foliage.ranges,{});

// South American extension: preserve shared identities and coverage-only preview defaults.
const regionalIds=["bertholletia-excelsa","caryocar-brasiliense","cereus-jamacaru","araucaria-angustifolia","araucaria-araucana","ceroxylon-quindiuense","copernicia-alba","nothofagus-pumilio","scalesia-pedunculata","opuntia-echios","juania-australis","cyathea-copelandii","vochysia-divergens","phytolacca-dioica"];
for(const id of regionalIds)assert.ok(treePresets.some(p=>p.id===id),id);
const acai=treePresets.find(p=>p.id==="euterpe-oleracea");
assert.deepEqual(acai.species.map(s=>s.scientificName),["Euterpe oleracea","Euterpe precatoria","Euterpe edulis"]);
const jequitiba=treePresets.find(p=>p.id==="cariniana-legalis");
assert.deepEqual(jequitiba.species.map(s=>s.scientificName),["Cariniana legalis","Cariniana estrellensis"]);
const taxa=treePresets.flatMap(p=>p.species.map(s=>s.scientificName.toLowerCase()));
assert.equal(new Set(taxa).size,taxa.length);
for(const id of ["ceiba-pentandra","rhizophora-mangle","swietenia-macrophylla"])assert.equal(treePresets.filter(p=>p.id===id).length,1);
assert.equal(sampleTreePreset("opuntia-echios",42).foliageFamily,"succulent-pads");
assert.equal(sampleTreePreset("cereus-jamacaru",42).foliageFamily,"none");
assert.equal(generatePresetTree("bertholletia-excelsa",42,{coverage:0,growth:1,senescence:0}).foliage.instances.length,0);
assert.ok(generatePresetTree("bertholletia-excelsa",42).foliage.instances.length>0);

// Owner-approved Jubaea visual correction: stable three-layer crown and LOD subsets.
for(const seed of [0,1,42,57,123456,4294967295]){
 const t=generatePresetTree("jubaea-chilensis",seed),c=t.config;
 assert.ok(c.skeletonOptions.heightMeters>=8&&c.skeletonOptions.heightMeters<=18);
 assert.ok(c.skeletonOptions.diameterMeters>=1.1&&c.skeletonOptions.diameterMeters<=1.8);
 assert.ok(c.skeletonOptions.trunkTaper>=.15&&c.skeletonOptions.trunkTaper<=.3);
 assert.ok(c.foliageOptions.lengthMeters>=4.5&&c.foliageOptions.lengthMeters<=6);
 assert.ok(c.foliageOptions.widthMeters>=1.8&&c.foliageOptions.widthMeters<=2.6);
 const n=t.foliage.instances.length;
 assert.ok(n>=28&&n<=32);
 const byId=new Map(t.foliage.instances.map(i=>[i.id,i]));
 const elevation=i=>i.matrix[9]/Math.hypot(...i.matrix.slice(8,11));
 for(const lod of ["detailed","medium","low"]){
  const f=buildOptimizedTreeFoliageLod(t.foliage,lod);
  const ids=f.batches.flatMap(b=>b.instanceIds);
  assert.equal(ids.length,lod==="low"?Math.ceil(n/2):n);
  const e=ids.map(id=>elevation(byId.get(id)));
  assert.ok(Math.min(...e)<-.35&&Math.max(...e)>.35,"pinnate crown layers "+lod);
  assert.ok(ids.some(id=>byId.get(id).slot%3===1),"middle layer retained");
 }
}

// Owner-approved wax palm and mature tree cactus corrections.
for(const seed of [0,1,42,57,123456,4294967295]){
 const t=generatePresetTree("ceroxylon-quindiuense",seed),n=t.foliage.instances.length;
 assert.ok(t.skeleton.heightMeters>=18&&t.skeleton.heightMeters<=32&&n>=22&&n<=30);
 const byId=new Map(t.foliage.instances.map(i=>[i.id,i]));
 for(const lod of ["detailed","medium","low"]){
  const f=buildOptimizedTreeFoliageLod(t.foliage,lod),ids=f.batches.flatMap(b=>b.instanceIds);
  assert.equal(ids.length,lod==="low"?Math.ceil(n/2):n);
  const e=ids.map(id=>{const m=byId.get(id).matrix;return m[9]/Math.hypot(...m.slice(8,11));});
  assert.ok(Math.min(...e)<-.3&&Math.max(...e)>.35,"wax palm layered crown");
 }
 const o=generatePresetTree("opuntia-echios",seed);
 assert.equal(o.config.barkMaterial,"reddish-papery");assert.equal(o.config.foliageMaterial,"succulent");
 assert.equal(o.skeleton.paths.length,1+o.config.skeletonOptions.branchCount);
 assert.ok(o.skeleton.paths.slice(1).every(a=>a.kind==="branch"&&a.order===1));
 assert.ok(o.skeleton.sockets.every(s=>s.kind==="pad"));
 assert.ok(o.foliage.instances.length>=60);
 const seen=new Set(o.foliage.instances.map(i=>i.id));let prior=Infinity;
 for(const lod of ["detailed","medium","low"]){
  const f=buildOptimizedTreeFoliageLod(o.foliage,lod);
  assert.ok(f.triangles>0&&f.triangles<=prior);prior=f.triangles;
  assert.ok(f.batches.every(b=>b.geometry.positions.every(Number.isFinite)&&b.geometry.normals.every(Number.isFinite)&&b.instanceIds.every(id=>seen.has(id))));
  assert.ok(f.batches.every(b=>b.textured===(lod!=="detailed")));
 }
}

// African regression: major forms and distinct proportions.
for(const seed of [0,1,42,57,123456,4294967295]){
 const g=sampleTreePreset("adansonia-grandidieri",seed),a=sampleTreePreset("adansonia-digitata",seed);
 assert.ok(g.skeletonOptions.crownStart>a.skeletonOptions.crownStart&&g.skeletonOptions.trunkTaper<a.skeletonOptions.trunkTaper);
 assert.ok(generatePresetTree("borassus-aethiopum",seed).foliage.instances.length>=24);
 assert.equal(generatePresetTree("euphorbia-ingens",seed).foliage.instances.length,0);
}

// North African data extension: representative distinct identities and crown shape.
for(const id of ["cedrus-atlantica","abies-marocana","pinus-halepensis","pinus-pinea","pinus-pinaster","tetraclinis-articulata","cupressus-dupreziana","cupressus-atlantica","juniperus-thurifera","juniperus-turbinata","juniperus-canariensis","juniperus-cedrus","quercus-suber","quercus-ilex","quercus-canariensis","quercus-coccifera","argania-spinosa","pistacia-atlantica","pistacia-lentiscus","olea-europaea","olea-europaea-subsp-laperrinei","ceratonia-siliqua","tamarix-aphylla","balanites-aegyptiaca","ziziphus-spina-christi","vachellia-flava","maerua-crassifolia","phoenix-dactylifera","phoenix-canariensis","chamaerops-humilis","pinus-canariensis","dracaena-draco","euphorbia-canariensis","euphorbia-officinarum","laurus-novocanariensis","ocotea-foetens","persea-indica","apollonias-barbujana","erica-arborea","arbutus-canariensis","picconia-excelsa","fraxinus-dimorpha","ficus-sycomorus"])assert.ok(treePresets.some(p=>p.id===id),id);
for(const seed of [0,1,42,57,123456,4294967295]){
 const p=sampleTreePreset("phoenix-canariensis",seed),d=sampleTreePreset("phoenix-dactylifera",seed);
 assert.ok(p.skeletonOptions.diameterMeters>d.skeletonOptions.diameterMeters);
 assert.ok(p.foliageOptions.crownLayering>=.8);
 assert.ok(generatePresetTree("phoenix-canariensis",seed).foliage.instances.length>=29);
 assert.equal(generatePresetTree("euphorbia-canariensis",seed).foliage.instances.length,0);
 assert.equal(sampleTreePreset("dracaena-draco",seed).foliageFamily,"succulent-rosettes");
}

// European identity-only extension; existing global registry sweep covers all seeds and LODs.
for(const id of ["pinus-sylvestris","picea-abies","abies-alba","abies-sibirica","larix-decidua","pinus-cembra","pinus-mugo","pinus-uncinata","pinus-nigra","pinus-heldreichii","pinus-peuce","picea-omorika","abies-pinsapo","abies-cephalonica","cupressus-sempervirens","juniperus-communis","juniperus-oxycedrus","juniperus-excelsa","taxus-baccata","fagus-sylvatica","quercus-robur","quercus-pubescens","quercus-pyrenaica","quercus-cerris","quercus-trojana","betula-pendula","populus-tremula","populus-alba","populus-nigra","salix-alba","salix-caprea","alnus-glutinosa","carpinus-betulus","ostrya-carpinifolia","castanea-sativa","acer-pseudoplatanus","acer-campestre","fraxinus-excelsior","fraxinus-ornus","tilia-cordata","ulmus-glabra","sorbus-aucuparia","prunus-avium","corylus-avellana","ilex-aquifolium","arbutus-unedo","pistacia-terebinthus","laurus-nobilis","platanus-orientalis","zelkova-abelicea","phoenix-theophrasti","juniperus-brevifolia","laurus-azorica","ilex-azorica","picconia-azorica","morella-faya","tamarix-gallica","elaeagnus-angustifolia"]) assert.ok(treePresets.some(p=>p.id===id),id);
assert.equal(sampleTreePreset('pinus-mugo',42).skeletonOptions.crownStart,0);
assert.equal(sampleTreePreset('phoenix-theophrasti',42).skeletonFamily,'palm');
assert.ok(sampleTreePreset('phoenix-theophrasti',42).foliageOptions.crownLayering>=.8);

assert.ok(treePresets.some(p=>p.id==="zelkova-carpinifolia"));
assert.ok(sampleTreePreset("zelkova-carpinifolia",42).skeletonOptions.heightMeters>sampleTreePreset("zelkova-abelicea",42).skeletonOptions.heightMeters);
assert.equal(sampleTreePreset("cupressus-sempervirens",42).skeletonFamily,"tiered");

// Malay Archipelago identity-only extension; global sweep above exercises six seeds and four LODs.
for(const id of ["rubroshorea-leprosula","dipterocarpus-grandiflorus","dryobalanops-aromatica","koompassia-excelsa","dyera-costulata","dyera-polyphylla","shorea-albida","gonystylus-bancanus","agathis-borneensis","agathis-dammara","pinus-kesiya","pinus-merkusii","dacrycarpus-imbricatus","castanopsis-javanica","lithocarpus-sundaicus","diospyros-celebica","eucalyptus-deglupta","eucalyptus-urophylla","pterocarpus-indicus","intsia-bijuga","ficus-benjamina","casuarina-equisetifolia","terminalia-catappa","aleurites-moluccanus","santalum-album","myristica-fragrans","syzygium-aromaticum","bruguiera-gymnorhiza","pandanus-tectorius","araucaria-hunsteinii","nothofagus-pullei","arenga-pinnata","metroxylon-sagu","saribus-rotundifolius","sphaeropteris-glauca","nypa-fruticans","borassus-flabellifer","caryota-mitis"]) assert.ok(treePresets.some(p=>p.id===id),id);
for(const seed of [0,1,42,57,123456,4294967295]){
 const t=generatePresetTree("koompassia-excelsa",seed),s=generatePresetTree("dyera-polyphylla",seed);
 assert.ok(t.skeleton.heightMeters>s.skeleton.heightMeters);
 assert.ok(t.skeleton.paths.some(p=>p.kind==="root"));
 assert.equal(sampleTreePreset("pandanus-tectorius",seed).foliageFamily,"succulent-rosettes");
 assert.ok(generatePresetTree("metroxylon-sagu",seed).foliage.instances.length>=14);
 assert.ok(sampleTreePreset("nypa-fruticans",seed).skeletonOptions.heightMeters<=.45);
}

// Additional archipelago dominant forms and shared cross-region mangrove.
for(const id of ["rubroshorea-polysperma","richetia-faguetiana","parashorea-malaanonan","casuarina-junghuhniana","pometia-pinnata","tetrameles-nudiflora"])assert.ok(treePresets.some(p=>p.id===id),id);
assert.ok(treePresets.find(p=>p.id==="rhizophora-mucronata").species.some(s=>s.scientificName==="Rhizophora apiculata"));
for(const seed of [0,1,42,57,123456,4294967295]){
 assert.ok(sampleTreePreset("richetia-faguetiana",seed).skeletonOptions.crownStart>=.69);
 assert.equal(sampleTreePreset("casuarina-junghuhniana",seed).skeletonFamily,"excurrent");
 assert.ok(generatePresetTree("tetrameles-nudiflora",seed).skeleton.paths.some(p=>p.kind==="root"));
}

// Oceania identity-only extension: global sweep exercises all LODs.
for(const id of ["eucalyptus-regnans","eucalyptus-diversicolor","eucalyptus-marginata","eucalyptus-camaldulensis","corymbia-aparrerinja","eucalyptus-tetrodonta","eucalyptus-pauciflora","eucalyptus-dumosa","adansonia-gregorii","acacia-aneura","acacia-harpophylla","allocasuarina-decaisneana","xanthorrhoea-preissii","araucaria-bidwillii","araucaria-cunninghamii","araucaria-heterophylla","araucaria-columnaris","agathis-australis","agathis-robusta","dacrydium-cupressinum","dacrycarpus-dacrydioides","podocarpus-totara","lophozonia-menziesii","fuscospora-fusca","nothofagus-cunninghamii","lagarostrobos-franklinii","metrosideros-excelsa","cordyline-australis","rhopalostylis-sapida","alsophila-dealbata","acacia-koa","metrosideros-polymorpha","pritchardia-martii","pritchardia-pacifica","pisonia-grandis","agathis-macrophylla","campnosperma-brevipetiolata","octomeles-sumatrana","alstonia-scholaris"]) assert.ok(treePresets.some(p=>p.id===id),id);
for(const seed of [0,1,42,57,123456,4294967295]){
 const ash=sampleTreePreset("eucalyptus-regnans",seed),mallee=sampleTreePreset("eucalyptus-dumosa",seed),boab=sampleTreePreset("adansonia-gregorii",seed);
 assert.ok(ash.skeletonOptions.heightMeters>mallee.skeletonOptions.heightMeters&&mallee.skeletonOptions.crownStart===0);
 assert.ok(boab.skeletonOptions.diameterMeters>=2);
 assert.equal(sampleTreePreset("xanthorrhoea-preissii",seed).foliageFamily,"succulent-rosettes");
 assert.ok(generatePresetTree("rhopalostylis-sapida",seed).foliage.instances.length>=14);
}

// Oceania second increment: distinct xeric, montane, fern and island identities.
for(const id of ["eucalyptus-salmonophloia","eucalyptus-miniata","eucalyptus-obliqua","eucalyptus-coolabah","melaleuca-quinquenervia","banksia-grandis","callitris-columellaris","licuala-ramsayi","dicksonia-antarctica","fuscospora-cliffortioides","shawia-traversiorum","dracophyllum-arboreum","agathis-ovata","cibotium-glaucum"]) assert.ok(treePresets.some(p=>p.id===id),id);
assert.ok(treePresets.find(p=>p.id==="metrosideros-excelsa").species.some(s=>s.scientificName==="Metrosideros kermadecensis"));
for(const seed of [0,1,42,57,123456,4294967295]){
 assert.equal(sampleTreePreset("banksia-grandis",seed).foliageFamily,"lobed-broadleaf");
 assert.equal(sampleTreePreset("callitris-columellaris",seed).skeletonFamily,"columnar");
 assert.ok(generatePresetTree("licuala-ramsayi",seed).foliage.instances.length>=15);
 assert.ok(sampleTreePreset("agathis-ovata",seed).skeletonOptions.heightMeters<sampleTreePreset("agathis-australis",seed).skeletonOptions.heightMeters);
}

// East Asian identity-only extension; existing global sweep covers all LODs and seeds.
for(const id of ["pinus-koraiensis","pinus-densiflora","pinus-thunbergii","pinus-tabuliformis","pinus-massoniana","pinus-armandii","pinus-pumila","larix-gmelinii","larix-kaempferi","picea-jezoensis","picea-koraiensis","picea-crassifolia","abies-nephrolepis","abies-sachalinensis","abies-koreana","abies-fabri","tsuga-diversifolia","cryptomeria-japonica","chamaecyparis-obtusa","thujopsis-dolabrata","sciadopitys-verticillata","cunninghamia-lanceolata","metasequoia-glyptostroboides","taiwania-cryptomerioides","chamaecyparis-formosensis","betula-ermanii","fagus-crenata","quercus-mongolica","quercus-acutissima","juglans-mandshurica","zelkova-serrata","cercidiphyllum-japonicum","ginkgo-biloba","cinnamomum-camphora","castanopsis-sieboldii","haloxylon-ammodendron","trachycarpus-fortunei","livistona-chinensis"])assert.ok(treePresets.some(p=>p.id===id),id);
for(const seed of [0,1,42,57,123456,4294967295]){
 assert.equal(sampleTreePreset("pinus-pumila",seed).skeletonOptions.crownStart,0);
 assert.ok(sampleTreePreset("haloxylon-ammodendron",seed).skeletonOptions.heightMeters<=3.5);
 for(const id of ["trachycarpus-fortunei","livistona-chinensis"]){const t=generatePresetTree(id,seed);assert.equal(t.config.skeletonFamily,"palm");assert.ok(t.foliage.instances.length>=24);}
}

// Second East Asian increment: western mountains, riparian and evergreen forest forms.
for(const id of ["populus-euphratica","ulmus-pumila","picea-schrenkiana","pinus-yunnanensis","larix-potaninii","tsuga-chinensis","abies-delavayi","abies-mariesii","juniperus-tibetica","pinus-parviflora","platycladus-orientalis","betula-platyphylla","fraxinus-mandshurica","tilia-amurensis","phellodendron-amurense","quercus-variabilis","quercus-serrata","quercus-glauca","acer-palmatum","acer-pictum","styrax-japonicus","castanopsis-chinensis","schima-superba","syzygium-rehderianum","machilus-thunbergii","kleinhovia-hospita","spondias-pinnata","ficus-microcarpa","glyptostrobus-pensilis","davidia-involucrata","sphaeropteris-lepifera","cycas-revoluta","schima-mertensiana"])assert.ok(treePresets.some(p=>p.id===id),id);
for(const seed of [0,1,42,57,123456,4294967295]){
 const a=sampleTreePreset("populus-euphratica",seed);assert.ok(a.skeletonOptions.heightMeters<=14&&a.skeletonFamily==="tortuous");
 assert.equal(sampleTreePreset("quercus-variabilis",seed).barkMaterial,"thick-corky");
 assert.equal(sampleTreePreset("sphaeropteris-lepifera",seed).foliageFamily,"fern-fronds");
 const c=generatePresetTree("cycas-revoluta",seed);assert.ok(c.skeleton.heightMeters<=3&&c.foliage.instances.length>=23);
}

// Middle Eastern identity-only extension; global sweep above covers all seeds and LODs.
for(const id of ["cedrus-libani","pinus-brutia","abies-cilicica","picea-orientalis","quercus-brantii","quercus-libani","quercus-castaneifolia","parrotia-persica","pterocarya-fraxinifolia","juniperus-seravschanica","pistacia-vera","prunus-scoparia","prosopis-cineraria","anogeissus-dhofarica","boswellia-sacra","commiphora-gileadensis","senegalia-senegal","dracaena-cinnabari","adenium-socotranum","dendrosicyos-socotranus","euphorbia-arbuscula"])assert.ok(treePresets.some(p=>p.id===id),id);
assert.ok(treePresets.find(p=>p.id==="juniperus-seravschanica").species.some(s=>s.scientificName==="Juniperus polycarpos"));
for(const seed of [0,1,42,57,123456,4294967295]){
 const d=generatePresetTree("dracaena-cinnabari",seed),a=sampleTreePreset("adenium-socotranum",seed),c=sampleTreePreset("dendrosicyos-socotranus",seed);
 assert.equal(d.config.foliageFamily,"succulent-rosettes");assert.ok(d.skeleton.parameters.crownStart>=.57&&d.foliage.instances.length>0);
 assert.ok(a.skeletonOptions.diameterMeters>=.85&&a.skeletonOptions.crownStart>=.67);
 assert.ok(c.skeletonOptions.crownStart>=.6&&c.foliageFamily==="lobed-broadleaf");
 assert.equal(sampleTreePreset("prunus-scoparia",seed).skeletonOptions.crownStart,0);
 assert.equal(sampleTreePreset("cedrus-libani",seed).skeletonFamily,"tiered");
}

// Second Middle Eastern increment: Cyprus, Hyrcanian and southern Arabian forms.
for(const id of ["cedrus-brevifolia","quercus-alnifolia","quercus-calliprinos","albizia-julibrissin","gleditsia-caspica","dracaena-serrulata","boswellia-elongata","moringa-peregrina","ficus-vasta"])assert.ok(treePresets.some(p=>p.id===id),id);
for(const seed of [0,1,42,57,123456,4294967295]){
 assert.equal(sampleTreePreset("quercus-alnifolia",seed).skeletonFamily,"multi-stem");
 assert.equal(sampleTreePreset("dracaena-serrulata",seed).foliageFamily,"succulent-rosettes");
 assert.ok(sampleTreePreset("prosopis-cineraria",seed).foliageOptions.leafletCount<=6);
 assert.equal(sampleTreePreset("albizia-julibrissin",seed).skeletonFamily,"umbrella");
}

// Russia/Central Asia regional identities, covered by the global seed/LOD sweep.
for(const id of ["malus-sieversii","juglans-regia","juniperus-semiglobosa","haloxylon-persicum","populus-pruinosa","betula-dahurica","betula-costata","picea-glehnii"]){
 const p=treePresets.find(p=>p.id===id);assert.ok(p,id);assert.ok(p.research.botanical.length&&p.research.photographs.length);
 assert.ok(generatePresetTree(id,42).foliage.instances.length>0);
 assert.equal(generatePresetTree(id,42,{coverage:0,growth:1,senescence:0}).foliage.instances.length,0);
}
assert.equal(sampleTreePreset("populus-pruinosa",42).foliageMaterial,"silver-pubescent");
assert.equal(sampleTreePreset("betula-dahurica",42).barkMaterial,"dark-irregular-cracked");
assert.ok(sampleTreePreset("haloxylon-persicum",42).skeletonOptions.heightMeters<=4.5);

// Indian subcontinent identity extension; the global sweep exercises every row.
for(const id of ["cedrus-deodara","pinus-wallichiana","pinus-roxburghii","abies-pindrow","picea-smithiana","pinus-gerardiana","abies-spectabilis","tsuga-dumosa","cupressus-torulosa","betula-utilis","quercus-semecarpifolia","rhododendron-arboreum","shorea-robusta","tectona-grandis","dalbergia-sissoo","azadirachta-indica","ficus-benghalensis","ficus-religiosa","butea-monosperma","terminalia-arjuna","heritiera-fomes","excoecaria-agallocha","mesua-ferrea","dipterocarpus-zeylanicus","dipterocarpus-indicus","pterocarpus-dalbergioides","diospyros-ebenum","vachellia-nilotica","phoenix-sylvestris"]){
 const p=treePresets.find(p=>p.id===id);assert.ok(p,id);
 const t=generatePresetTree(id,42);assert.ok(t.foliage.instances.length>0,id);
 assert.equal(generatePresetTree(id,42,{coverage:0,growth:1,senescence:0}).foliage.instances.length,0,id);
}
assert.equal(sampleTreePreset('phoenix-sylvestris',42).skeletonFamily,'palm');
assert.ok(sampleTreePreset('pinus-roxburghii',42).skeletonOptions.crownStart>.5);

// Mainland Southeast Asia: global sweep above exercises all seeds and LODs.
for(const id of ["dipterocarpus-obtusifolius","dipterocarpus-tuberculatus","shorea-siamensis","shorea-obtusa","dipterocarpus-alatus","hopea-odorata","anisoptera-costata","pterocarpus-macrocarpus","dalbergia-cochinchinensis","xylia-xylocarpa","afzelia-xylocarpa","lagerstroemia-speciosa","tectona-hamiltoniana","terminalia-oliveri","barringtonia-acutangula","melaleuca-cajuputi","fokienia-hodginsii","keteleeria-evelyniana","pinus-dalatensis","pinus-krempfii","dacrydium-elatum","schima-wallichii","cycas-siamensis","caryota-urens"]) assert.ok(treePresets.some(p=>p.id===id),id);
assert.equal(sampleTreePreset('pinus-krempfii',42).skeletonFamily,'umbrella');
assert.equal(sampleTreePreset('melaleuca-cajuputi',42).barkMaterial,'white-papery');
assert.ok(sampleTreePreset('cycas-siamensis',42).foliageOptions.crownLayering>=.8);
