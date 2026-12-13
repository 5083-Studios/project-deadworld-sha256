import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createTreeEcoregionCatalog,validateTreeEcoregion,generateTreePatch,woodlandAt,treeSeason} from "../src/world-data/tree-ecoregions.js";
const data=JSON.parse(readFileSync(new URL("../assets/vegetation/tree-ecoregions.json",import.meta.url)));
const c=createTreeEcoregionCatalog(data),p=c.profileFor(334);
assert.equal(c.profileFor(9999),null);
assert.deepEqual(generateTreePatch(c.profileFor(0),42),[]);
const rect={x:-100,z:-100,width:200,depth:200};
const trees=generateTreePatch(p,42,rect);
assert.ok(trees.length>0);
assert.deepEqual(trees,generateTreePatch(p,42,rect));
assert.notDeepEqual(trees,generateTreePatch(p,43,rect));
const halves=[...generateTreePatch(p,42,{...rect,width:100}),...generateTreePatch(p,42,{...rect,x:0,width:100})];
const sort=a=>[...a].sort((a,b)=>a.id.localeCompare(b.id));
assert.deepEqual(sort(halves),sort(trees));
for(let i=0;i<trees.length;i++){
 const a=trees[i];assert.equal(a.woodland,woodlandAt(p,42,a.x,a.z));
 for(let j=0;j<i;j++){const b=trees[j];assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=2);}
}
const decid=trees.find(t=>t.treeId==="acer-saccharum");
assert.ok(decid);assert.equal(treeSeason(p,decid,.5).coverage,1);assert.equal(treeSeason(p,decid,0).coverage,0);
assert.throws(()=>validateTreeEcoregion({...p,species:[{...p.species[0],proportion:.5}]}));
assert.throws(()=>validateTreeEcoregion({...p,species:[{...p.species[0],treeId:"unknown",proportion:1}]}));
assert.throws(()=>createTreeEcoregionCatalog({...data,profiles:[p,p]}));
const zeroDensity=validateTreeEcoregion({...p,treesPerHectare:0});
assert.deepEqual(generateTreePatch(zeroDensity,42,rect),[]);
const large=validateTreeEcoregion({...p,species:p.species.map(s=>({...s,sizeWeights:[0,0,1]}))});
assert.ok(generateTreePatch(large,42,rect).every(t=>t.sizeClass===2));
assert.throws(()=>validateTreeEcoregion({...p,species:p.species.map(s=>({...s,sizeWeights:[1,1,1]}))}));
const noPatches=validateTreeEcoregion({...p,woodland:{...p.woodland,patchesPerKm2:0,outsideDensityFraction:0}});
assert.deepEqual(generateTreePatch(noPatches,42,rect),[]);
const dense=validateTreeEcoregion({...p,woodland:{...p.woodland,patchesPerKm2:0,outsideDensityFraction:1},clumping:0,treesPerHectare:2500,minSeparationMeters:0,species:p.species.map(s=>({...s,minSeparationMeters:0}))});
assert.equal(generateTreePatch(dense,42,{width:100,depth:100}).length,2500);
console.log("tree ecosystem tests passed; provisional 4 ha patch:",trees.length);

// South American placement checkpoint: exact source identities, regional
// seasons, stable placement, and empty rocky islands. Future additions are allowed.
const regionalIds=[129,131,439,440,441,442,443,444,445,446,447,448,454,456,457,460,462,463,464,465,466,467,469,473,474,476,477,478,479,480,481,482,483,484,485,486,488,490,491,492,493,496,497,498,499,500,503,504,505,507,508,510,511,512,513,516,518,520,523,524,525,526,529,531,536,538,539,540,542,546,548,549,560,561,562,563,565,566,567,569,570,571,572,574,575,576,577,578,582,583,584,585,586,587,588,589,590,591,592,593,594,595,596,597,601,602,603,604,606,608,609,611,615,616];
const ecosystemNames=new Map(JSON.parse(readFileSync(new URL("../assets/ecosystems/catalog.json",import.meta.url))).map(e=>[e.id,e.name]));
const regionalCounts=new Map();
for(const id of regionalIds){
 const profile=c.profileFor(id);
 assert.ok(profile,"Missing South American ecosystem "+id);
 assert.equal(profile.name,ecosystemNames.get(id));
 const patch=generateTreePatch(profile,42,{width:100,depth:100});
 assert.deepEqual(patch,generateTreePatch(profile,42,{width:100,depth:100}));
 regionalCounts.set(id,patch.length);
 const species=new Map(profile.species.map(s=>[s.treeId,s]));
 for(const tree of patch){
  assert.ok(species.has(tree.treeId));
  assert.equal(tree.woodland,woodlandAt(profile,42,tree.x,tree.z));
  for(const phase of [0,.25,.5,.75,1]){
   const sample=treeSeason(profile,tree,phase);
   assert.ok(Object.values(sample).every(v=>Number.isFinite(v)&&v>=-1e-9&&v<=1+1e-9));
  }
 }
 if(!profile.treesPerHectare)assert.deepEqual(patch,[]);
}
for(const id of [129,131,562,604,609])assert.equal(c.profileFor(id).species.length,0);
assert.ok(regionalCounts.get(446)>regionalCounts.get(567));
assert.ok(regionalCounts.get(567)>regionalCounts.get(601));
const seasonAt=(id,treeId,phase)=>treeSeason(c.profileFor(id),{treeId,phenologyOffsetDays:0},phase);
assert.equal(seasonAt(561,"nothofagus-pumilio",0).coverage,1);
assert.equal(seasonAt(561,"nothofagus-pumilio",.5).coverage,0);
assert.equal(seasonAt(446,"eschweilera-coriacea",.5).coverage,1);
assert.ok(seasonAt(525,"spondias-tuberosa",.25).coverage>seasonAt(525,"spondias-tuberosa",.75).coverage);
assert.ok(seasonAt(572,"tabebuia-aurea",.65).coverage>seasonAt(572,"tabebuia-aurea",.15).coverage);
console.log("South American profile regressions passed:",regionalIds.length);

// European placement checkpoint: membership, seasonal curves and sparse refugia.
const europeanIds=[644,645,646,647,648,650,651,654,658,660,661,663,664,665,668,672,674,675,676,678,679,686,689,691,692,708,711,717,719,729,735,774,776,778,780,785,787,788,789,790,792,793,794,795,799,800,801,802,803,805,806,815];
const europeanCounts=new Map();
for(const id of europeanIds){
 const profile=c.profileFor(id);
 assert.ok(profile,"Missing European ecosystem "+id);
 assert.equal(profile.name,ecosystemNames.get(id));
 const patch=generateTreePatch(profile,42,{width:100,depth:100});
 assert.deepEqual(patch,generateTreePatch(profile,42,{width:100,depth:100}));
 europeanCounts.set(id,patch.length);
 const species=new Set(profile.species.map(s=>s.treeId));
 for(const tree of patch){
  assert.ok(species.has(tree.treeId));
  assert.equal(tree.woodland,woodlandAt(profile,42,tree.x,tree.z));
  for(const phase of [0,.25,.5,.75,1]){
   assert.ok(Object.values(treeSeason(profile,tree,phase)).every(v=>Number.isFinite(v)&&v>=-1e-9&&v<=1+1e-9));
  }
 }
 for(const s of profile.species)assert.equal(seasonAt(id,s.treeId,.5).coverage,1);
}
for(const id of [729,778]){
 assert.equal(c.profileFor(id).species.length,0);
 assert.equal(c.profileFor(id).treesPerHectare,0);
 assert.deepEqual(generateTreePatch(c.profileFor(id),42),[]);
}
for(const id of [735,774,776,815]){
 const profile=c.profileFor(id);
 assert.ok(profile.species.length>0);
 assert.ok(profile.treesPerHectare>0);
 assert.equal(profile.woodland.outsideDensityFraction,0);
 // Sparse recipes can legitimately have no trees in a particular hectare.
 let found=false;
 for(let z=0;z<2000&&!found;z+=50)for(let x=0;x<2000&&!found;x+=50)found=woodlandAt(profile,42,x,z);
 assert.ok(found,"Missing sparse woodland "+id);
}
assert.ok(europeanCounts.get(717)>europeanCounts.get(711));
assert.ok(europeanCounts.get(686)>europeanCounts.get(805));
assert.equal(seasonAt(686,"fagus-sylvatica",0).coverage,0);
assert.equal(seasonAt(689,"larix-decidua",0).coverage,0);
assert.equal(seasonAt(689,"picea-abies",0).coverage,1);
assert.equal(seasonAt(645,"laurus-azorica",0).coverage,1);
assert.equal(seasonAt(790,"quercus-alnifolia",0).coverage,1);
assert.ok(seasonAt(663,"fagus-sylvatica",.28).coverage>seasonAt(692,"fagus-sylvatica",.28).coverage);
assert.ok(seasonAt(717,"betula-pubescens",.72).coverage<seasonAt(651,"betula-pubescens",.72).coverage);
console.log("European profile regressions passed:",europeanIds.length);

// African placement: native-habitat visual recipes, reverse phenology, and sparse refugia.
const africanIds=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,19,20,21,22,23,24,25,26,27,28,29,30,31,32,34,35,36,38,39,40,41,42,43,44,45,47,48,49,50,51,52,53,54,55,57,58,60,61,62,63,64,65,66,69,70,71,72,73,74,75,76,77,78,79,80,81,82,84,85,86,87,88,89,90,91,92,93,94,95,97,98,99,100,101,102,103,104,105,106,110,111,112,113,114,115,116,701,744,745,758,796,797,798,822,823,833,836,837,839,842,844,845,846];
const africanCounts=new Map();
for(const id of africanIds){
 const profile=c.profileFor(id);
 assert.ok(profile,"Missing African ecosystem "+id);
 assert.equal(profile.name,ecosystemNames.get(id));
 const patch=generateTreePatch(profile,42,{width:100,depth:100});
 assert.deepEqual(patch,generateTreePatch(profile,42,{width:100,depth:100}));
 africanCounts.set(id,patch.length);
 const species=new Set(profile.species.map(s=>s.treeId));
 for(const tree of patch){
  assert.ok(species.has(tree.treeId));
  assert.equal(tree.woodland,woodlandAt(profile,42,tree.x,tree.z));
  for(const phase of [0,.25,.5,.75,1]){
   assert.ok(Object.values(treeSeason(profile,tree,phase)).every(v=>Number.isFinite(v)&&v>=-1e-9&&v<=1+1e-9));
  }
 }
 for(const s of profile.species)for(const phase of [0,.25,.5,.75,1]){
  assert.ok(Object.values(seasonAtSample(profile,s.treeId,phase)).every(v=>Number.isFinite(v)&&v>=-1e-9&&v<=1+1e-9));
 }
}
function seasonAtSample(profile,treeId,phase){
 return treeSeason(profile,{treeId,phenologyOffsetDays:0},phase);
}
assert.equal(trees.length,1133);
assert.ok(africanCounts.get(3)>africanCounts.get(53));
assert.ok(africanCounts.get(39)>africanCounts.get(65));
assert.ok(seasonAt(53,"faidherbia-albida",.1).coverage>seasonAt(53,"faidherbia-albida",.6).coverage);
assert.ok(seasonAt(53,"adansonia-digitata",.1).coverage<seasonAt(53,"adansonia-digitata",.6).coverage);
assert.ok(seasonAt(39,"brachystegia-spiciformis",.76).coverage>seasonAt(39,"brachystegia-spiciformis",.6).coverage);
assert.ok(seasonAt(32,"adansonia-grandidieri",.15).coverage>seasonAt(32,"adansonia-grandidieri",.65).coverage);
assert.equal(seasonAt(3,"gilbertiodendron-dewevrei",0).coverage,1);
assert.ok(c.profileFor(111).species.every(s=>s.treeId!=="rhizophora-mucronata"));
assert.ok(c.profileFor(112).species.every(s=>s.treeId!=="rhizophora-mangle"));
for(const id of [54,69,70,73,78,80,86,89,90,103,822,845]){
 const profile=c.profileFor(id);
 assert.equal(profile.woodland.outsideDensityFraction,0);
 let found=false;
 for(let z=0;z<3000&&!found;z+=20)for(let x=0;x<3000&&!found;x+=20)found=woodlandAt(profile,42,x,z);
 assert.ok(found,"Missing localized woody refugia "+id);
}
console.log("African profile regressions passed:",africanIds.length);

// Asian habitat placement checkpoint: exact ECO1 identities, stable patches and seasonal regimes.
const asianIds=[56,59,107,108,109,218,222,223,224,225,226,228,232,233,234,235,236,237,238,239,242,243,244,249,250,251,252,253,255,256,257,258,259,260,261,263,264,265,266,268,269,270,272,274,282,283,284,285,286,287,290,291,292,293,294,295,296,297,298,299,300,301,302,304,306,307,308,309,310,311,314,315,316,317,318,319,320,321,323,642,643,649,652,653,655,656,657,659,662,666,667,669,670,671,673,677,680,681,682,683,684,685,687,688,690,693,694,695,696,697,698,699,700,702,703,704,705,706,707,709,710,712,713,714,715,716,718,720,721,722,723,724,725,726,727,730,731,732,733,734,737,738,739,740,741,743,746,747,750,751,754,756,757,759,760,762,764,767,768,769,771,772,773,775,777,779,781,782,783,786,791,804,807,808,809,810,811,812,813,814,816,817,818,819,820,821,824,825,826,827,828,829,830,831,832,834,835,838,840,841,843];
const asianCounts=new Map();
for(const id of asianIds){
 const profile=c.profileFor(id);
 assert.ok(profile,"Missing Asian ecosystem "+id);
 assert.equal(profile.name,ecosystemNames.get(id));
 const patch=generateTreePatch(profile,42,{width:100,depth:100});
 assert.deepEqual(patch,generateTreePatch(profile,42,{width:100,depth:100}));
 asianCounts.set(id,patch.length);
 const species=new Set(profile.species.map(s=>s.treeId));
 for(const tree of patch){
  assert.ok(species.has(tree.treeId));
  assert.equal(tree.woodland,woodlandAt(profile,42,tree.x,tree.z));
  for(const phase of [0,.25,.5,.75,1])
   assert.ok(Object.values(treeSeason(profile,tree,phase)).every(v=>Number.isFinite(v)&&v>=-1e-9&&v<=1+1e-9));
 }
 for(const s of profile.species)for(const phase of [0,.25,.5,.75,1])
  assert.ok(Object.values(seasonAtSample(profile,s.treeId,phase)).every(v=>Number.isFinite(v)&&v>=-1e-9&&v<=1+1e-9));
 if(!profile.treesPerHectare)assert.deepEqual(patch,[]);
}
for(const id of [750,754,759,762,764,768,772,775,777,783]){
 assert.equal(c.profileFor(id).species.length,0);
 assert.equal(c.profileFor(id).treesPerHectare,0);
}
assert.equal(seasonAt(710,"larix-gmelinii",0).coverage,0);
assert.equal(seasonAt(710,"larix-gmelinii",.5).coverage,1);
assert.equal(seasonAt(710,"pinus-sylvestris",0).coverage,1);
assert.ok(seasonAt(714,"larix-gmelinii",.43).coverage<seasonAt(710,"larix-gmelinii",.43).coverage);
assert.ok(seasonAt(290,"tectona-grandis",.32).coverage>seasonAt(290,"tectona-grandis",.16).coverage);
assert.ok(seasonAt(56,"anogeissus-dhofarica",.6).coverage>seasonAt(56,"anogeissus-dhofarica",.2).coverage);
assert.equal(seasonAt(268,"castanopsis-chinensis",0).coverage,1);
assert.ok(asianCounts.get(299)>asianCounts.get(291));
assert.ok(asianCounts.get(656)>asianCounts.get(741));
assert.equal(c.profileFor(320).species[0].treeId,"avicennia-marina");
assert.equal(c.profileFor(320).species[0].proportion,1);
assert.equal(c.profileFor(818).woodland.outsideDensityFraction,.015);
assert.equal(trees.length,1133);
console.log("Asian profile regressions passed:",asianIds.length);

// North/Central America habitat checkpoint (partial native catalog, explicit gaps).
const northAmericanIds=[324,325,326,327,328,329,330,331,332,333,335,336,337,338,339,340,341,342,343,344,345,346,347,348,349,350,351,352,353,354,355,356,357,358,359,360,361,362,363,364,365,366,367,368,369,370,371,372,373,374,375,376,377,378,379,380,381,382,383,384,385,386,387,388,389,390,391,392,393,394,395,396,397,398,399,400,401,402,403,404,405,406,407,408,409,410,411,412,413,414,415,416,417,418,419,420,421,422,423,424,425,426,427,428,429,430,431,432,433,434,435,436,437,438,449,450,451,452,453,458,459,461,468,470,471,472,475,487,489,494,495,501,502,506,514,515,517,519,521,522,527,528,530,532,534,535,537,541,543,544,545,547,550,551,552,553,554,556,557,558,559,564,568,573,579,580,581,599,600,605,607,610,612,613,614,617];
for(const id of northAmericanIds){
 const profile=c.profileFor(id);
 assert.ok(profile,"Missing North American ecosystem "+id);
 assert.equal(profile.name,ecosystemNames.get(id));
 const rect={width:100,depth:100}, patch=generateTreePatch(profile,42,rect);
 assert.deepEqual(patch,generateTreePatch(profile,42,rect));
 for(const tree of patch){
  assert.ok(profile.species.some(s=>s.treeId===tree.treeId));
  assert.equal(tree.woodland,woodlandAt(profile,42,tree.x,tree.z));
 }
 for(const s of profile.species)for(const phase of [0,.25,.5,.75,1])
  assert.ok(Object.values(seasonAtSample(profile,s.treeId,phase)).every(v=>Number.isFinite(v)&&v>=-1e-9&&v<=1+1e-9));
 if(!profile.treesPerHectare)assert.deepEqual(patch,[]);
}
assert.equal(seasonAt(370,"populus-tremuloides",0).coverage,0);
assert.equal(seasonAt(370,"picea-mariana",0).coverage,1);
assert.ok(seasonAt(527,"bursera-simaruba",.65).coverage>seasonAt(527,"bursera-simaruba",.2).coverage);
assert.ok(seasonAt(328,"acer-saccharum",.35).coverage>seasonAt(370,"populus-tremuloides",.35).coverage);
assert.equal(c.profileFor(412).treesPerHectare,0);
assert.equal(c.profileFor(568).species.length,0);
assert.equal(trees.length,1133);
console.log("North American profile regressions passed:",northAmericanIds.length);

// Oceania / Malay Archipelago: exact identities, deterministic placement and seasonal contrast.
const oceanianIds=[135,136,137,138,139,140,141,143,144,145,146,147,148,149,150,151,152,153,154,155,156,157,158,159,160,161,162,163,165,166,167,168,169,170,171,172,173,174,175,176,177,178,179,180,181,182,183,184,185,186,187,188,189,190,191,192,193,194,195,197,198,199,200,201,202,203,204,205,206,207,208,209,210,211,212,213,214,215,216,217,219,220,221,227,229,230,231,240,241,245,246,247,248,262,267,273,276,277,278,279,280,281,288,289,303,305,313,322,618,619,620,621,622,623,624,625,626,627,629,630,631,632,633,634,635,636,637,638,639,640];
for(const id of oceanianIds){
 const profile=c.profileFor(id);
 assert.ok(profile,"Missing Oceanian/Malay ecosystem "+id);
 assert.equal(profile.name,ecosystemNames.get(id));
 const patch=generateTreePatch(profile,42);
 assert.deepEqual(patch,generateTreePatch(profile,42));
 for(const tree of patch){
  assert.ok(profile.species.some(s=>s.treeId===tree.treeId));
  assert.equal(tree.woodland,woodlandAt(profile,42,tree.x,tree.z));
 }
 for(const s of profile.species)for(const phase of [0,.25,.5,.75,1])
  assert.ok(Object.values(seasonAtSample(profile,s.treeId,phase)).every(v=>Number.isFinite(v)&&v>=-1e-9&&v<=1+1e-9));
 if(!profile.treesPerHectare)assert.deepEqual(patch,[]);
}
assert.ok(seasonAt(186,"adansonia-gregorii",.1).coverage>seasonAt(186,"adansonia-gregorii",.6).coverage);
assert.equal(seasonAt(186,"eucalyptus-tetrodonta",.6).coverage,1);
assert.ok(generateTreePatch(c.profileFor(219),42).length>generateTreePatch(c.profileFor(210),42).length);
assert.ok(c.profileFor(280).species.every(s=>s.treeId!=="shorea-albida"));
assert.equal(c.profileFor(217).woodland.outsideDensityFraction,0);
assert.equal(trees.length,1133);
console.log("Oceania/Malay Archipelago profile regressions passed:",oceanianIds.length);

// Global ECO1 coverage and final gap profiles.
assert.equal(c.profiles.length,ecosystemNames.size);
for(const id of ecosystemNames.keys())assert.ok(c.profileFor(id),"Missing tree profile "+id);
for(const id of [37,83,117,118,119,120,121,122,123,124,125,126,127,128,130,132,133,134,628,736,748,749,752,753,761,763,765,770,784]){
 const p=c.profileFor(id);assert.equal(p.treesPerHectare,0);assert.equal(p.species.length,0);assert.deepEqual(generateTreePatch(p,42),[]);
}
for(const id of [17,18,33,46,67,68,96,142,164,196,254,271,275,312,455,509,533,555,598,641,728,742,755,766]){
 const p=c.profileFor(id);assert.equal(p.name,ecosystemNames.get(id));assert.ok(p.treesPerHectare>0);const patch=generateTreePatch(p,42);assert.deepEqual(patch,generateTreePatch(p,42));
 for(const tree of patch){assert.ok(p.species.some(s=>s.treeId===tree.treeId));assert.equal(tree.woodland,woodlandAt(p,42,tree.x,tree.z));}
 for(const s of p.species)for(const phase of [0,.25,.5,.75,1])assert.ok(Object.values(seasonAtSample(p,s.treeId,phase)).every(v=>Number.isFinite(v)&&v>=-1e-9&&v<=1+1e-9));
}
assert.equal(c.profileFor(555).species[0].treeId,"pinus-occidentalis");
assert.equal(c.profileFor(598).woodland.outsideDensityFraction,0);
assert.equal(c.profileFor(628).species.length,0);
assert.equal(c.profileFor(196).species[0].treeId,"metrosideros-umbellata");
assert.equal(trees.length,1133);
console.log("Global tree profile coverage:",c.profiles.length);
