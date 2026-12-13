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
