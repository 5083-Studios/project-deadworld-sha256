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
