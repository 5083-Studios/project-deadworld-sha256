import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createTreeEcoregionCatalog} from '../src/world-data/tree-ecoregions.js';
import {treeGeographicCandidates,treeGeographicWindow,treeGeographicPool,treeTrunkDistance,MAX_VISIBLE_TREES} from '../src/rendering/tree-geographic.js';
import {treePilotCandidates,treePilotGeographic} from './fixtures/tree-montreal-baseline.mjs';
import {DEFAULT_TREE_GRAPHICS} from '../src/rendering/tree-graphics.js';
const catalog=createTreeEcoregionCatalog(JSON.parse(readFileSync(new URL('../assets/vegetation/tree-ecoregions.json',import.meta.url))));
const pure=id=>({regionIdsInWindow:(w,s,e,n)=>{assert.ok(w>=-180&&e<=180&&w<e&&e-w<=1&&s<n&&n-s<=1);return [id];},
 regionMask:(key,w,s,e,n)=>key===id?(lat,lon)=>lat>=s&&lat<=n&&lon>=w&&lon<=e:null,
 regionDistances:()=>[{id,distanceMeters:0}]});
const date=new Date('2026-07-15T12:00:00Z'),frame=(lat,lon)=>({lat,lon,date});
const settings={...DEFAULT_TREE_GRAPHICS,densityPercent:100,thinningPercent:0};
const montreal=frame(45.5017,-73.5673),old=treePilotCandidates(catalog.profileFor(334),pure(334),montreal,settings);
const now=treeGeographicCandidates(catalog,pure(334),montreal,settings);
assert.deepEqual(now.map(t=>[t.seed,t.treeId,t.lat,t.lon]),old.map(t=>[t.seed,t.treeId,t.lat,t.lon]));
for(const [lat,lon,id] of [[-3,-60,446],[-18,47,17],[35,138,684],[-33,151,184],[80,20,17],[88.8,179.999,17],[49.9999,0,17],[50.0001,0,17],[-.0001,0,17],[0.0001,0,17],[10,179.9999,17],[10,-179.9999,17]]){
 const f=frame(lat,lon),a=pure(id),p=catalog.profileFor(id);assert.ok(p?.treesPerHectare);
 const list=treeGeographicCandidates(catalog,a,f,settings);
 assert.deepEqual(list,treeGeographicCandidates(catalog,a,f,settings));
 assert.ok(list.length<=MAX_VISIBLE_TREES);
 for(const t of list){assert.equal(t.ecoId,id);assert.ok(p.species.some(s=>s.treeId===t.treeId));assert.ok(t.lon>=-180&&t.lon<180);assert.ok(Number.isFinite(t.lat));}
 assert.equal(new Set(list.map(t=>t.id)).size,list.length);
}
assert.deepEqual(treeGeographicCandidates(catalog,pure(0),frame(-70,0),settings),[]);
assert.deepEqual(treeGeographicCandidates(catalog,pure(117),frame(-67,140),settings),[]);
assert.deepEqual(treeGeographicCandidates(catalog,pure(9999),frame(0,0),settings),[]);
assert.equal(treeGeographicWindow(frame(90,0),settings),null);
const seam={regionIdsInWindow:()=>[17,0],regionMask:(id,w,s,e,n)=>(lat,lon)=>lat>=s&&lat<=n&&lon>=w&&lon<=e&&(id===17?lon>=0:lon<0),
 regionDistances:(lat,lon)=>lon>=0?[{id:17,distanceMeters:0},{id:0,distanceMeters:Math.abs(lon)*111000}]:[{id:0,distanceMeters:0},{id:17,distanceMeters:Math.abs(lon)*111000}]};
const mixed=treeGeographicCandidates(catalog,seam,frame(1,0),settings);
assert.ok(mixed.every(t=>t.ecoId===17));assert.equal(new Set(mixed.map(t=>t.id)).size,mixed.length);
console.log('Global tree geography, bounded masks, date line, band seams and treeless profiles passed');

// A snapped window can cross the date line while its lattice stays unwrapped.
const dateLine=frame(10,179.999999),dw=treeGeographicWindow(dateLine,settings);
const crossed=treeGeographicCandidates(catalog,pure(17),dateLine,settings);
assert.ok(crossed.some(t=>t.lon<0)&&crossed.some(t=>t.lon>0));
for(const t of crossed)assert.ok(t.distanceMeters<=dw.radius);
const two={...seam,regionIdsInWindow:()=>[17,446],regionMask:(id,w,s,e,n)=>(lat,lon)=>lat>=s&&lat<=n&&lon>=w&&lon<=e&&(id===17?lon>=0:lon<0),regionDistances:(lat,lon)=>lon>=0?[{id:17,distanceMeters:0},{id:446,distanceMeters:Math.abs(lon)*111000}]:[{id:446,distanceMeters:0},{id:17,distanceMeters:Math.abs(lon)*111000}]};
const both=treeGeographicCandidates(catalog,two,frame(1,0),settings);
assert.ok(both.some(t=>t.ecoId===17)&&both.some(t=>t.ecoId===446));
for(const t of both)assert.ok(catalog.profileFor(t.ecoId).species.some(s=>s.treeId===t.treeId));

// Rebuild the actual snapped placement pool on both sides of a cache boundary.
// Stable interior density and canonical identities must survive forward/back.
const frameAt=x=>frame(...treePilotGeographic(x,6));
const before=frameAt(11.9),after=frameAt(12.1);
assert.notEqual(treeGeographicWindow(before,settings).key,treeGeographicWindow(after,settings).key);
for(const thinningPercent of [0,95]){
 const s={...settings,densityPercent:60,thinningPercent};
 const a=treeGeographicCandidates(catalog,pure(334),before,s),b=treeGeographicCandidates(catalog,pure(334),after,s);
 const inside=t=>treeTrunkDistance(t,before)<s.distanceMeters*.70&&treeTrunkDistance(t,after)<s.distanceMeters*.70;
 const ids=list=>list.filter(inside).map(t=>[t.id,t.seed,t.treeId,t.lat,t.lon]).sort((a,b)=>a[0].localeCompare(b[0]));
 assert.ok(ids(a).length>0);assert.deepEqual(ids(a),ids(b));
 assert.deepEqual(a,treeGeographicCandidates(catalog,pure(334),before,s));
}
console.log('Actual geographic pool crossing: stable interior in both thinning modes');

// Issue #46: dense tropical profiles should not regress to sparse woodland.
// Synthetic exact single-ECO1 masks isolate placement, not real atlas or GPU.
// #45 now selects within the actual 40 m radius rather than the old 50 m padded window.
// Full-density floors recalibrated conservatively for actual range; balanced floors retained.
const rainforestFixtures=[
 [-3,-60,446,250,440],[-3,-60,484,240,430],[-3,-60,511,240,430],
 [-18,47,17,220,370],[1,114,219,190,320],[-2,23,3,140,220],
 [10,76,254,150,260]
];
for(const [lat,lon,id,balancedMin,fullMin] of rainforestFixtures){
 const f=frame(lat,lon),a=pure(id);
 const balanced=treeGeographicCandidates(catalog,a,f,DEFAULT_TREE_GRAPHICS);
 const full=treeGeographicCandidates(catalog,a,f,settings);
 assert.ok(balanced.length>=balancedMin,'Sparse balanced rainforest '+id);
 assert.ok(full.length>=fullMin,'Sparse full-density rainforest '+id);
 assert.ok(full.length<=MAX_VISIBLE_TREES);
 assert.deepEqual(balanced,treeGeographicCandidates(catalog,a,f,DEFAULT_TREE_GRAPHICS));
 assert.deepEqual(treeGeographicCandidates(catalog,a,f,{...settings,densityPercent:0}),[]);
}
assert.equal(treeGeographicCandidates(catalog,pure(334),montreal,DEFAULT_TREE_GRAPHICS).length,106);
assert.equal(now.length,190);
console.log('Rainforest density and unaffected Montréal regression passed');
