import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeGeometrySources,anchorHeightError,anchorRenderGround,terrainRenderView,inverseAxes,createTerrainMeshRenderer,MAX_VERTICES,MAX_INDICES} from '../src/rendering/terrain-mesh-renderer.js';
const webglSource=readFileSync(new URL('../src/rendering/webgl.js',import.meta.url),'utf8');
const meshSource=readFileSync(new URL('../src/rendering/terrain-mesh-renderer.js',import.meta.url),'utf8');
const sources=makeGeometrySources();
assert.ok(!/landFrag|terrainTexture|uploadTerrain|uTerrain|terrainDistance|terrainTexel/.test(webglSource));
assert.ok(!/uTerrain|terrainDistance|terrainTexel|terrainHit/.test(meshSource));
assert.ok(!/terrainDistance|uTerrain|texture2D/.test(sources.background));
assert.ok(!/terrainDistance|uTerrain/.test(sources.fragment));
assert.ok(sources.background.includes('sky=mix(sky'));
assert.ok(sources.fragment.includes('texture2D(uBlendColor'));
assert.ok(!/uTerrain|terrainDistance|terrainHeight|terrainHit/.test(sources.preview));
assert.ok(sources.preview.includes('float disc=b*b-h;'));
assert.deepEqual(inverseAxes([0,1,-1,0]).map(x=>x||0),[0,-1,1,0]);
const field={size:257,pack:{width:32000,height:32000},sample:(x,y)=>100+.02*x-.03*y};
const view={field,x:16042,y:16071,axes:[0,1,-1,0]};
view.ground=field.sample(view.x,view.y);
assert.ok(anchorHeightError(view)<.002);
const saddle={...field,sample:(x,y)=>100+.001*(x-16000)*(y-16000)};
const sv={...view,field:saddle,ground:saddle.sample(view.x,view.y)};
assert.ok(anchorHeightError(sv)>.2);
assert.ok(anchorRenderGround(sv)>sv.ground+1.65); // old datum can place eyes underground
assert.ok(webglSource.includes('terrain:terrainRenderView(terrain,mesh)'));
assert.equal(terrainRenderView(sv,{ready:false}),sv);
let n=0,uploads=0,draws=0,deletions=0;const drawRanges=[];
const gl={ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,STATIC_DRAW:3,NO_ERROR:0,TRIANGLES:4,UNSIGNED_SHORT:5,FLOAT:6,DEPTH_TEST:7,LESS:8,BLEND:9,CULL_FACE:10,
  createBuffer:()=>++n,deleteBuffer:()=>deletions++,bindBuffer(){},bufferData(){},bufferSubData(){uploads++;},getError:()=>0,
  useProgram(){},uniform2f(){},uniformMatrix2fv(){},uniform1f(){},uniform3f(){},uniformMatrix3fv(){},uniformMatrix4fv(){},uniform3fv(){},uniform1i(){},
  disable(){},enable(){},depthFunc(){},depthMask(){},enableVertexAttribArray(){},vertexAttribPointer(){},disableVertexAttribArray(){},drawElements(mode,count,type,offset){assert.equal(mode,4);assert.ok(count>0&&count<=MAX_INDICES);assert.equal(type,5);assert.ok(offset>=0&&offset%2===0);draws++;drawRanges.push([count,offset]);}};
const mesh=createTerrainMeshRenderer(gl,()=>({p:1,aField:0,aGradient:1}),sources);
for(let i=0;i<63;i++)assert.equal(mesh.prepare(view).ready,false);
const result=mesh.prepare(view);
assert.equal(result.ready,true);assert.equal(uploads,128);
assert.ok(result.layout.vertices<=MAX_VERTICES);
const snapshot={terrain:terrainRenderView(view,result),mesh:result,region:{dx:0,dy:0,map:{sizeX:32000,sizeY:32000}},sky:{sun:[0,1,0],moon:{moonlight:0}},lighting:{moon:1,horizon:1,zenith:1,illumination:1},blendField:{waves:[[0,0,0],[0,0,0]]}};
const eye={transform:[1,0,0,0,0,1,0,0,0,0,1,0,-.032,1.65,0,1],projection:[1,0,0,0,0,1,0,0,.1,0,-1,-1,0,0,-.1,0]};
mesh.draw(snapshot,eye);mesh.draw(snapshot,{...eye,transform:eye.transform.map((v,i)=>i===12?.032:v)});
assert.equal(draws,2);assert.equal(uploads,128);
assert.equal(mesh.prepare(view).ready,true);assert.equal(uploads,128);
assert.equal(mesh.prepare({...view,x:20042,ground:field.sample(20042,view.y)}).ready,true);
assert.equal(uploads,130);
assert.equal(mesh.prepare(sv).ready,false);
assert.ok(deletions>=4);
for(let i=0;i<62;i++)assert.equal(mesh.prepare(sv).ready,false);
const saddleResult=mesh.prepare(sv);
assert.equal(saddleResult.ready,true);assert.ok(saddleResult.error>.2);
// Repeated movement within one chunk, including crossing a 125 m cell boundary,
// must not upload new geometry, change layout, or alter the draw index range.
const before=uploads,layout=saddleResult.layout;
for(const x of [16080,16124,16126,16175,16126,16124,16080,sv.x]){
  const moved={...sv,x,ground:saddle.sample(x,sv.y)};
  const current=mesh.prepare(moved);
  assert.equal(current.ready,true);
  assert.equal(current.layout,layout);
  assert.equal(uploads,before);
  assert.ok(Number.isFinite(current.error));
  const visual=terrainRenderView(moved,current);
  assert.equal(visual.ground,current.renderGround);
  assert.equal(moved.ground,saddle.sample(x,sv.y));
  assert.equal(visual.field,moved.field);
  mesh.draw({...snapshot,terrain:visual,mesh:current},eye);
}
assert.equal(draws,10);
assert.deepEqual(drawRanges.slice(2),Array.from({length:8},()=>[layout.indices,0]));
assert.equal(uploads,before);
mesh.reset();

// Independently interpolate actual Float32 mesh vertices, after the same
// vertex curvature transform, for positive/negative saddle and rotated axes.
for(const sign of [-1,1]){
  const field={...view.field,sample:(x,y)=>100+sign*.001*(x-16000)*(y-16000)};
  const plan=planTerrainChunks({field,x:16020,y:16030});
  const chunk=buildTerrainChunk(field,plan[36]);
  const v=chunk.vertices,idx=chunk.indices;
  for(const axes of [[1,0,0,1],[0,1,-1,0],[1.001,.02,-.01,.998]]){
    for(const x of [16000,16020,16060,16124.99,16125,16125.01,16180])for(const y of [16000,16030,16060,16124.99,16125,16125.01,16180]){
      const p={field,x,y,axes,ground:field.sample(x,y)},ground=anchorRenderGround(p),a=inverseAxes(axes);
      let rendered;
      for(let i=0;i<idx.length;i+=3){
        const [j,k,l]=[idx[i]*5,idx[i+1]*5,idx[i+2]*5];
        const bx=v[k]-v[j],by=v[k+1]-v[j+1],cx=v[l]-v[j],cy=v[l+1]-v[j+1],det=bx*cy-by*cx;
        const dx=x-v[j],dy=y-v[j+1],u=(dx*cy-dy*cx)/det,z=(bx*dy-by*dx)/det;
        if(u< -1e-10||z< -1e-10||u+z>1+1e-10)continue;
        const height=n=>{const X=v[n]-x,Y=v[n+1]-y,e=a[0]*X+a[2]*Y,N=a[1]*X+a[3]*Y;return v[n+2]-ground-(e*e+N*N)/(2*6371000);};
        rendered=(1-u-z)*height(j)+u*height(k)+z*height(l);break;
      }
      assert.ok(Number.isFinite(rendered)&&Math.abs(rendered)<1e-8);
      assert.ok(Math.abs(1.65-rendered-1.65)<1e-8);
    }
  }
}
