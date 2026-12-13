import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildTerrainChunk,planTerrainChunks} from '../src/rendering/terrain-mesh.js';
import {grassCell} from '../src/rendering/grass-renderer.js';
// Nonplanar cells with a discrepancy large enough to hide grass.
const field={size:257,pack:{width:32000,height:32000},sample:(x,y)=>100+.05*(x-16000)+.03*(y-16000)+.001*(x-16000)*(y-16000)};
const mesh=buildTerrainChunk(field,planTerrainChunks({field,x:16020,y:16030})[36]);
function meshHeight(x,y){
  const v=mesh.vertices,t=mesh.indices;
  for(let i=0;i<t.length;i+=3){
    const a=t[i]*5,b=t[i+1]*5,c=t[i+2]*5;
    const bx=v[b]-v[a],by=v[b+1]-v[a+1],cx=v[c]-v[a],cy=v[c+1]-v[a+1];
    const dx=x-v[a],dy=y-v[a+1],det=bx*cy-by*cx;
    const u=(dx*cy-dy*cx)/det,w=(bx*dy-by*dx)/det;
    if(u>=-1e-9&&w>=-1e-9&&u+w<=1+1e-9)return (1-u-w)*v[a+2]+u*v[b+2]+w*v[c+2];
  }
  throw Error('Point outside mesh');
}
for(const x of [16000,16001,16020,16060,16124,16125,16126,16200])
for(const y of [16000,16015,16040,16124,16125,16126,16200]){
  const h=grassCell(field,x,y).height;
  assert.ok(Math.abs(h-meshHeight(x,y))<1e-5);
  for(const [ax,ay] of [[16020,16030],[16080,16075],[16130,16140],[16020,16030]]){
    const ground=field.sample(ax,ay),curvature=((x-ax)**2+(y-ay)**2)/(2*6371000);
    assert.ok(Math.abs((h-ground-curvature)-(meshHeight(x,y)-ground-curvature))<1e-5);
  }
}
assert.ok(Math.abs(grassCell(field,16060,16060).height-field.sample(16060,16060))>1);
for(const file of ['grass-renderer.js','tree-renderer.js']){
  const source=readFileSync(new URL('../src/rendering/'+file,import.meta.url),'utf8');
  assert.ok(!/uPatchOrigin|uPatchSize|uPatchHeights/.test(source));
  assert.ok(source.includes('aBase.z-uGround-dot(en,en)/(2.*6371000.)'));
  assert.ok(/grassCell\(f,/.test(source));
}
console.log('Fixed terrain vegetation grounding fixtures passed');
