import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MAP_SIZE} from '../src/world-data/soil-lookup.js';
import {createTreeEcoregionCatalog} from '../src/world-data/tree-ecoregions.js';
import {treePilotLocal,treePilotGeographic,treePilotCandidates,treePilotInstances,buildLiveTreeModel,createTreeRenderer} from '../src/rendering/tree-renderer.js';
const catalog=createTreeEcoregionCatalog(JSON.parse(readFileSync(new URL('../assets/vegetation/tree-ecoregions.json',import.meta.url))));
const profile=catalog.profileFor(334),frame={lat:45.5017,lon:-73.5673,date:new Date('2026-07-15T12:00:00Z')};
for(const p of [[45.5017,-73.5673],[45.56492,-73.56165],[43.7,-79.4]]){
 const q=treePilotGeographic(...treePilotLocal(...p));assert.ok(Math.abs(q[0]-p[0])<1e-9&&Math.abs(q[1]-p[1])<1e-9);
}
const atlas={regionMask:id=>id===334?()=>true:null};
const field={pack:{width:1000,height:1000},sample:()=>12,frame:{position:(lat,lon)=>{const [x,z]=treePilotLocal(lat,lon);return {x:x+500,y:500-z};}}};
const terrain={field,x:500,y:500,ground:12,axes:[1,0,0,1]},region={map:{pixels:new Uint8Array(MAP_SIZE*MAP_SIZE).fill(1),sizeX:1000,sizeY:1000},dx:0,dy:0};
const candidates=treePilotCandidates(profile,atlas,frame);
assert.ok(candidates.length>0);
assert.deepEqual(candidates,treePilotCandidates(profile,atlas,frame));
assert.deepEqual(treePilotCandidates(profile,{regionMask:()=>null},frame),[]);
assert.deepEqual(treePilotCandidates(profile,atlas,{...frame,lat:0,lon:0}),[]);
const groups=treePilotInstances(candidates,profile,terrain,region,frame.date);
assert.equal([...groups.values()].reduce((n,g)=>n+g.values.length/8,0),candidates.length);
assert.equal(treePilotInstances(candidates,profile,terrain,{...region,map:{...region.map,pixels:new Uint8Array(MAP_SIZE*MAP_SIZE)}},frame.date).size,0);
const winter=treePilotInstances(candidates,profile,terrain,region,new Date('2026-01-15T12:00:00Z'));
let submitted=0;
for(const [k,g] of groups){
 const m=buildLiveTreeModel(g.treeId,g.sizeClass),w=winter.get(k);
 assert.ok(m.vertices.every(Number.isFinite));assert.ok(m.indices.every(i=>i<m.vertices.length/12));
 assert.equal(g.values.length,w.values.length);
 for(let i=0;i<g.values.length;i+=8)assert.deepEqual(g.values.slice(i,i+5),w.values.slice(i,i+5));
 if(g.treeId==='acer-saccharum'){assert.equal(g.values[5],1);assert.equal(w.values[5],0);}
 submitted+=m.indices.length/3*g.values.length/8;
}
let objects=0,deleted=0,uploads=0,draws=0,triangles=0;
const inst={vertexAttribDivisorANGLE(){},drawElementsInstancedANGLE:(mode,count,type,offset,n)=>{draws++;triangles+=n*count/3;}};
const gl=new Proxy({}, {get(_,k){
 if(k==='getExtension')return ()=>inst;
 if(k==='getError')return ()=>0;if(k==='NO_ERROR')return 0;if(k==='isContextLost')return ()=>false;
 if(k.startsWith('create'))return ()=>({id:++objects});if(k.startsWith('delete'))return ()=>deleted++;
 if(k==='bufferData')return ()=>uploads++;if(k.toUpperCase()===k)return k;return ()=>{};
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
