import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TREE_INSTANCE_FLOATS} from '../src/rendering/tree-visibility.js';
import {MAP_SIZE} from '../src/world-data/soil-lookup.js';
import {createTreeEcoregionCatalog} from '../src/world-data/tree-ecoregions.js';
import {treePilotLocal,treePilotGeographic,treePilotCandidates,treePilotInstances} from './fixtures/tree-montreal-baseline.mjs';
import {buildLiveTreeModel,treeMeshChunks,createTreeRenderer} from '../src/rendering/tree-renderer.js';
import {MAX_VISIBLE_TREES} from '../src/rendering/tree-geographic.js';
import {DEFAULT_TREE_GRAPHICS,treeGraphicsPresets,treeGraphicsOptions,getTreeGraphicsSettings,setTreeGraphicsSettings,resetTreeGraphicsSettings,applyTreeGraphicsPreset,validateTreeGraphicsSettings,treeLodAtDistance,treeGraphicsKeeps} from '../src/rendering/tree-graphics.js';
const catalog=createTreeEcoregionCatalog(JSON.parse(readFileSync(new URL('../assets/vegetation/tree-ecoregions.json',import.meta.url))));
const profile=catalog.profileFor(334),frame={lat:45.5017,lon:-73.5673,date:new Date('2026-07-15T12:00:00Z')};
for(const p of [[45.5017,-73.5673],[45.56492,-73.56165],[43.7,-79.4]]){
 const q=treePilotGeographic(...treePilotLocal(...p));assert.ok(Math.abs(q[0]-p[0])<1e-9&&Math.abs(q[1]-p[1])<1e-9);
}
const atlas={regionMask:id=>id===334?()=>true:null,regionIdsInWindow:()=>[334],regionDistances:()=>[{id:334,distanceMeters:0}]};
const field={pack:{width:1000,height:1000},sample:()=>12,frame:{position:(lat,lon)=>{const [x,z]=treePilotLocal(lat,lon);return {x:x+500,y:500-z};}}};
const terrain={field,x:500,y:500,ground:12,axes:[1,0,0,1]},region={map:{pixels:new Uint8Array(MAP_SIZE*MAP_SIZE).fill(1),sizeX:1000,sizeY:1000},dx:0,dy:0};
const candidates=treePilotCandidates(profile,atlas,frame);
assert.ok(candidates.length>0);
assert.deepEqual(candidates,treePilotCandidates(profile,atlas,frame));
assert.deepEqual(treePilotCandidates(profile,{regionMask:()=>null},frame),[]);
assert.deepEqual(treePilotCandidates(profile,atlas,{...frame,lat:0,lon:0}),[]);
const groups=treePilotInstances(candidates,profile,terrain,region,frame.date);
assert.equal([...groups.values()].reduce((n,g)=>n+g.values.length/TREE_INSTANCE_FLOATS,0),candidates.length);
assert.equal(treePilotInstances(candidates,profile,terrain,{...region,map:{...region.map,pixels:new Uint8Array(MAP_SIZE*MAP_SIZE)}},frame.date).size,0);
const winter=treePilotInstances(candidates,profile,terrain,region,new Date('2026-01-15T12:00:00Z'));
let submitted=0;
for(const [k,g] of groups){
 const m=buildLiveTreeModel(g.treeId,g.sizeClass,g.lod),w=winter.get(k);
 for(const c of m.chunks){assert.ok(c.vertices.every(Number.isFinite));assert.ok(c.indices.every(i=>i<c.vertices.length/12));}
 assert.equal(g.values.length,w.values.length);
 for(let i=0;i<g.values.length;i+=TREE_INSTANCE_FLOATS)assert.deepEqual(g.values.slice(i,i+5),w.values.slice(i,i+5));
 if(g.treeId==='acer-saccharum'){assert.equal(g.values[5],1);assert.equal(w.values[5],0);}
 submitted+=m.chunks.reduce((n,c)=>n+c.indices.length/3,0)*g.values.length/TREE_INSTANCE_FLOATS;
}
let objects=0,deleted=0,uploads=0,draws=0,triangles=0;
let boundArray=null,baseBuffer=null;const buffers=new Map(),drawnBases=new Set(),drawnCoverage=new Map();
const inst={vertexAttribDivisorANGLE(){},drawElementsInstancedANGLE:(mode,count,type,offset,n)=>{draws++;triangles+=n*count/3;const values=buffers.get(baseBuffer);if(values)for(let i=0;i<n;i++){
 const k=values[i*TREE_INSTANCE_FLOATS]+','+values[i*TREE_INSTANCE_FLOATS+1];
 drawnBases.add(k);drawnCoverage.set(k,values[(i+1)*TREE_INSTANCE_FLOATS-1]);
 }}};
const gl=new Proxy({}, {get(_,k){
 if(k==='getExtension')return ()=>inst;
 if(k==='getError')return ()=>0;if(k==='NO_ERROR')return 0;if(k==='isContextLost')return ()=>false;
 if(k.startsWith('create'))return ()=>({id:++objects});if(k.startsWith('delete'))return ()=>deleted++;
 if(k==='bindBuffer')return (target,b)=>{if(target==='ARRAY_BUFFER')boundArray=b;};
 if(k==='vertexAttribPointer')return (attribute,size,type,normalized,stride,offset)=>{
 if(attribute==='aBase'){assert.equal(stride,TREE_INSTANCE_FLOATS*4);baseBuffer=boundArray;}
 if(attribute==='aSeason'){assert.equal(size,4);assert.equal(stride,TREE_INSTANCE_FLOATS*4);assert.equal(offset,20);}
 };
 if(k==='bufferData')return (target,values)=>{uploads++;if(target==='ARRAY_BUFFER'&&boundArray)buffers.set(boundArray,values);};if(k.toUpperCase()===k)return k;return ()=>{};
}});
const shader=new Proxy({p:{}},{get:(t,k)=>t[k]??k});
const snapshot={ready:true,frame,terrain,region,sky:{sun:[0,1,0],moon:{moonlight:0}},lighting:{moon:1,illumination:1}};
const eye={transform:[1,0,0,0,0,1,0,0,0,0,1,0,0,1.75,0,1],projection:new Float32Array(16)};
const renderer=createTreeRenderer(gl,()=>shader);renderer.setData({atlas,treeCatalog:catalog});
for(let i=0;i<groups.size+1;i++)renderer.prepare(snapshot);
const stable=uploads;renderer.prepare(snapshot);assert.equal(uploads,stable);
renderer.draw(snapshot,eye);renderer.draw(snapshot,eye);
assert.equal(draws,groups.size*2);assert.equal(triangles,submitted*2);assert.equal(uploads,stable);
renderer.prepare({...snapshot,ready:false});renderer.draw(snapshot,eye);assert.equal(draws,groups.size*2);
renderer.dispose();assert.equal(deleted,objects+1); // mock program does not count as created GL object
const disabled=createTreeRenderer(gl,()=>shader,{enabled:false});disabled.setData({atlas,treeCatalog:catalog});disabled.prepare(snapshot);disabled.draw(snapshot,eye);assert.equal(draws,groups.size*2);
console.log('Live tree pilot fixture:',{trees:candidates.length,batches:groups.size,submittedPerEye:submitted});

for(const preset of Object.values(treeGraphicsPresets))assert.deepEqual(validateTreeGraphicsSettings(preset),preset);
assert.ok(Object.isFrozen(getTreeGraphicsSettings()));assert.ok(Object.isFrozen(treeGraphicsOptions));
const initial=getTreeGraphicsSettings();assert.throws(()=>setTreeGraphicsSettings({densityPercent:101}));assert.throws(()=>setTreeGraphicsSettings({bogus:1}));assert.equal(getTreeGraphicsSettings(),initial);
assert.equal(setTreeGraphicsSettings({densityPercent:initial.densityPercent}),initial);
assert.equal(applyTreeGraphicsPreset('ultra').quality,'high');assert.deepEqual(resetTreeGraphicsSettings(),DEFAULT_TREE_GRAPHICS);
const full={...DEFAULT_TREE_GRAPHICS,densityPercent:100,thinningPercent:0};
const all=treePilotCandidates(profile,atlas,frame,full);
const identities=new Map(all.map(t=>[t.id,t]));
for(const t of candidates){const a=identities.get(t.id);assert.ok(a);assert.equal(a.seed,t.seed);assert.equal(a.treeId,t.treeId);assert.equal(a.rotation,t.rotation);}
assert.ok(candidates.length<all.length);
assert.deepEqual(treePilotCandidates(profile,atlas,frame,{...full,quality:'off'}),[]);
assert.deepEqual(treePilotCandidates(profile,atlas,frame,{...full,densityPercent:0}),[]);
const high={...full,quality:'high',detailMeters:10,mediumMeters:25};
assert.equal(treeLodAtDistance(5,high),'detailed');assert.equal(treeLodAtDistance(20,high),'medium');assert.equal(treeLodAtDistance(30,high),'low');
assert.equal(treeLodAtDistance(5,{...high,quality:'medium'}),'medium');assert.equal(treeLodAtDistance(5,full),'low');
assert.equal(treeLodAtDistance(5,{...high,detailMeters:0,mediumMeters:0}),'low');
for(let i=0;i<1000;i++){if(treeGraphicsKeeps(i,40,{...full,thinningPercent:95}))assert.ok(treeGraphicsKeeps(i,40,full));}
const mixed=treePilotCandidates(profile,atlas,frame,high);assert.ok(mixed.some(t=>t.lod==='detailed'));assert.ok(mixed.some(t=>t.lod==='medium'));assert.ok(mixed.some(t=>t.lod==='low'));
assert.ok(treePilotCandidates(profile,atlas,frame,treeGraphicsPresets.ultra).length<=MAX_VISIBLE_TREES);
const largeV=new Float32Array(65538*12),largeI=Array.from({length:65538},(_,i)=>i);
const chunks=treeMeshChunks(largeV,largeI);assert.equal(chunks.length,2);assert.equal(chunks.reduce((n,c)=>n+c.indices.length,0),largeI.length);
for(const c of chunks)assert.ok(c.indices.every(i=>i<c.vertices.length/12));
for(const lod of ['medium','detailed']){
 const model=buildLiveTreeModel('acer-saccharum',1,lod);
 assert.ok(model.chunks.length);for(const c of model.chunks){assert.ok(c.vertices.every(Number.isFinite));assert.ok(c.indices.every(i=>i<c.vertices.length/12));}
}
let current=DEFAULT_TREE_GRAPHICS;
const changing=createTreeRenderer(gl,()=>shader,{readSettings:()=>current});changing.setData({atlas,treeCatalog:catalog});
for(let i=0;i<55;i++)changing.prepare(snapshot);
const before=draws;changing.draw(snapshot,eye);assert.ok(draws>before);
const firstEye=draws;current={...full,quality:'off'};changing.draw(snapshot,eye);assert.equal(draws-firstEye,firstEye-before); // shared preparation owns the snapshot
changing.prepare(snapshot);const offDraws=draws;changing.draw(snapshot,eye);assert.equal(draws,offDraws);
current=high;for(let i=0;i<55;i++)changing.prepare(snapshot);
const highUploads=uploads;changing.draw(snapshot,eye);changing.draw(snapshot,eye);assert.equal(uploads,highUploads);assert.ok(draws>offDraws);
changing.dispose();
console.log('Tree graphics settings, deterministic selection, LOD, shared snapshot and cleanup fixtures passed');

// Render-level forward/back check: capture actual uploaded trunk bases from
// instanced draws, not only candidate membership or total draw counts.
const movementSettings={...DEFAULT_TREE_GRAPHICS,densityPercent:60,thinningPercent:95,quality:'high'};
const movement=createTreeRenderer(gl,()=>shader,{readSettings:()=>movementSettings});
movement.setData({atlas,treeCatalog:catalog});
function move(x,z){
 const [lat,lon]=treePilotGeographic(x,z);
 const s={...snapshot,frame:{...frame,lat,lon},terrain:{...terrain,x:500+x,y:500-z}};
 movement.prepare(s);drawnBases.clear();drawnCoverage.clear();movement.draw(s,eye);
 return new Set(drawnBases);
}
let initialBases;
for(let i=0;i<60;i++)initialBases=move(11.9,6);
const interior=[...initialBases].filter(k=>{
 const [x,y]=k.split(',').map(Number);return Math.hypot(x-511.9,y-494)<22;
});
assert.ok(interior.length>0);
for(const x of [12.1,13,15,18,15,12.1,11.9,9,11.9]){
 const bases=move(x,6);
 for(const k of interior)assert.ok(bases.has(k),'Missing warm interior trunk '+k+' at '+x);
}
// Inspect submitted coverage, including a partial fade, and prove the
// two eyes see exactly the same instance data without another upload.
move(11.9,6);
const coverage=[...drawnCoverage.entries()];
assert.ok(coverage.some(([,c])=>c>0&&c<1));
assert.ok(coverage.every(([,c])=>c>0&&c<=1));
const fadeUploads=uploads;
drawnCoverage.clear();
const [lat,lon]=treePilotGeographic(11.9,6);
const fadeSnapshot={...snapshot,frame:{...frame,lat,lon},terrain:{...terrain,x:511.9,y:494}};
movement.draw(fadeSnapshot,{...eye,transform:eye.transform.map((v,i)=>i===12?v+.032:v)});
assert.deepEqual([...drawnCoverage.entries()],coverage);
assert.equal(uploads,fadeUploads);
movement.dispose();
console.log('Renderer forward/back: stable uploaded interior trunk bases',interior.length);
