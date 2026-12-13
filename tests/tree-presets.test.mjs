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
