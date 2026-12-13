// Surface-owned global tree rendering. Shared preparation, WebGL1 instancing.
// Legacy Montréal diagnostic helpers retained for regression comparison.
import {generateTreePatch,treeSeason} from '../world-data/tree-ecoregions.js';
import {getTreePreset,sampleTreePreset,generatePresetTree} from './trees/presets.js';
import {buildTreeSkeletonLod} from './trees/skeleton.js';
import {buildOptimizedTreeFoliageLod,bakeFoliageCluster} from './trees/foliage-clusters.js';
import {sampleFoliageMaterial} from './trees/foliage-material.js';
import {grassCell} from './grass-renderer.js';
import {inverseAxes} from './terrain-mesh-renderer.js';
import {materialAt} from '../world-data/soil-lookup.js';
import {DEFAULT_TREE_GRAPHICS,getTreeGraphicsSettings,treeGraphicsCoverage,treeLodAtDistance,TREE_DITHER_LEVELS} from './tree-graphics.js';
import {createLiveBarkCache,liveBarkUV,MAX_LIVE_BARK_MATERIALS} from './trees/live-bark-cache.js';
import {treeGeographicWindow,treeGeographicPool,treeTrunkDistance,createTreeTransition,MAX_VISIBLE_TREES} from './tree-geographic.js';
import {selectGroundedTrees,planTreeModels,MAX_TREE_MODELS,TREE_INSTANCE_FLOATS} from './tree-visibility.js';
export const TREE_PILOT_ID=334,TREE_RANGE_METERS=DEFAULT_TREE_GRAPHICS.distanceMeters;
export {MAX_VISIBLE_TREES};
const R=6371000,RAD=Math.PI/180,LAT=45.5017,LON=-73.5673,C=Math.cos(LAT*RAD),S=Math.sin(LAT*RAD);
const SNAP=12,PADDING=10,SEED=42,MAX_MODELS=MAX_TREE_MODELS;
export function treePilotLocal(lat,lon){return [(lon-LON)*RAD*R*C,-R*(Math.sin(lat*RAD)-S)/C];}
export function treePilotGeographic(x,z){return [Math.asin(S-z*C/R)/RAD,LON+x/(R*RAD*C)];}
function dayPhase(date){const y=date.getUTCFullYear(),a=Date.UTC(y,0,1),b=Date.UTC(y+1,0,1);return (Date.UTC(y,date.getUTCMonth(),date.getUTCDate())-a)/(b-a);}
function windowFor(frame,settings){
 if(!Number.isFinite(frame.lat)||!Number.isFinite(frame.lon)||frame.lat<35||frame.lat>55||frame.lon< -95||frame.lon> -55)return null;
 const [x,z]=treePilotLocal(frame.lat,frame.lon),cx=Math.floor(x/SNAP),cz=Math.floor(z/SNAP);
 const center=[(cx+.5)*SNAP,(cz+.5)*SNAP],scale=Math.cos(frame.lat*RAD)/C;
 const radius=settings.distanceMeters+PADDING,halfX=radius/scale+2,halfZ=radius*scale+2;
 const rect={x:center[0]-halfX,z:center[1]-halfZ,width:2*halfX,depth:2*halfZ};
 const [south,west]=treePilotGeographic(rect.x,rect.z+rect.depth),[north,east]=treePilotGeographic(rect.x+rect.width,rect.z);
 return {key:cx+':'+cz,rect,bounds:[west,south,east,north],center,scale};
}
export function treePilotCandidates(profile,atlas,frame,settings=DEFAULT_TREE_GRAPHICS){
 const w=windowFor(frame,settings);if(!w||!profile?.treesPerHectare||settings.quality==='off'||!settings.densityPercent)return [];
 const mask=atlas.regionMask(TREE_PILOT_ID,...w.bounds);if(!mask)return [];
 const selected=generateTreePatch(profile,SEED,w.rect).flatMap(t=>{
  const [lat,lon]=treePilotGeographic(t.x,t.z),d=treeTrunkDistance({lat,lon},frame);
  const visibilityCoverage=treeGraphicsCoverage(t.seed,d,settings);
  if(d>settings.distanceMeters||!visibilityCoverage)return [];
  return mask(lat,lon)?[{...t,lat,lon,distanceMeters:d,visibilityCoverage,lod:treeLodAtDistance(d,settings)}]:[];
 });
 // Limit visible candidate workload, preferring nearby specimens. Stable seed and ID
 // breaks ties; no camera-eye or calendar input. Land/terrain gating follows.
 selected.sort((a,b)=>a.distanceMeters-b.distanceMeters||a.seed-b.seed||(a.id<b.id?-1:a.id>b.id?1:0));
 return selected.slice(0,MAX_VISIBLE_TREES);
}
function treeInstanceRows(candidates,profile,terrain,region,date){
 const rows=[],f=terrain.field,inv=inverseAxes(terrain.axes),phase=dayPhase(date);
 for(const t of candidates){
  const p=f.frame.position(t.lat,t.lon);if(!p)continue;
  const dx=p.x-terrain.x,dy=p.y-terrain.y,id=materialAt(region,inv[0]*dx+inv[2]*dy,inv[1]*dx+inv[3]*dy);
  if(id<1||id>32)continue;
  const cell=grassCell(f,p.x,p.y);if(!cell)continue;
  const recipe=typeof profile.profileFor==='function'?profile.profileFor(t.ecoId):profile;
  if(!recipe)continue;
  const season=treeSeason(recipe,t,phase);
  rows.push({...t,values:[p.x,p.y,cell.height,Math.cos(t.rotation),Math.sin(t.rotation),season.coverage,season.growth,season.senescence]});
 }
 return rows;
}
export function treePilotInstances(candidates,profile,terrain,region,date){
 const groups=new Map();
 for(const t of treeInstanceRows(candidates,profile,terrain,region,date)){
  const lod=t.lod??'low',key=t.treeId+':'+t.sizeClass+':'+lod;
  if(!groups.has(key))groups.set(key,{treeId:t.treeId,sizeClass:t.sizeClass,lod,values:[]});
  groups.get(key).values.push(...t.values,t.visibilityCoverage??1);
 }
 return groups;
}
// The legacy single-profile helper and the live global path share geometry
// grounding and seasonal batching; a mixed candidate carries its own ECO1 ID.
export function treeGeographicInstances(candidates,catalog,terrain,region,date){
 return treePilotInstances(candidates,catalog,terrain,region,date);
}
function variantSeed(id,k){
 const range=getTreePreset(id).skeleton.ranges.heightMeters,target=range[0]+[.15,.5,.85][k]*(range[1]-range[0]);
 let best=0,error=Infinity;
 for(let i=0;i<64;i++){const seed=(314159+i*9973)>>>0,h=sampleTreePreset(id,seed).skeletonOptions.heightMeters,e=Math.abs(h-target);if(e<error){best=seed;error=e;}}
 return best;
}
// Flatten canonical foliage cards ONCE per reusable tree variant. Whole trees
// are instanced, not per-tree meshes. Each shoot retains pivot and shed rank.
export function buildLiveTreeModel(id,sizeClass,lod='low'){
 if(!['detailed','medium','low'].includes(lod))throw RangeError('Unsupported live tree LOD');
 const tree=generatePresetTree(id,variantSeed(id,sizeClass)),sk=buildTreeSkeletonLod(tree.skeleton,lod),fol=buildOptimizedTreeFoliageLod(tree.foliage,lod);
 const vertices=[],indices=[];
 const push=(p,n,uv,pivot,rank)=>vertices.push(...p,...n,...uv,...pivot,rank);
 for(let i=0;i<sk.positions.length/3;i++)push(sk.positions.subarray(i*3,i*3+3),sk.normals.subarray(i*3,i*3+3),liveBarkUV(...sk.barkUVs.subarray(i*3,i*3+3),tree.bark),[0,0,0],-1);
 for(const i of sk.indices)indices.push(i);
 for(const b of fol.batches){
  const g=b.geometry;
  for(let j=0;j<b.instanceCount;j++){
   const m=b.matrices.subarray(j*16,j*16+16),base=vertices.length/12,pivot=[m[12],m[13],m[14]];
   let h=Math.imul(b.instanceIds[j]+1,0x9e3779b1);h=Math.imul(h^(h>>>16),0x7feb352d);
   const rank=Math.min(.999999,((h^(h>>>15))>>>0)/4294967296)+(b.textured?0:1);
   for(let i=0;i<g.positions.length/3;i++){
    const [x,y,z]=g.positions.subarray(i*3,i*3+3),[a,c,d]=g.normals.subarray(i*3,i*3+3);
    push([m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]],
      [m[0]*a+m[4]*c+m[8]*d,m[1]*a+m[5]*c+m[9]*d,m[2]*a+m[6]*c+m[10]*d],g.uvs.subarray(i*2,i*2+2),pivot,rank);
   }
   for(const i of g.indices)indices.push(base+i);
  }
 }
 const chunks=treeMeshChunks(vertices,indices);
 const palette=[{growth:0,senescence:0},{growth:1,senescence:0},{growth:1,senescence:1}].map(s=>sampleFoliageMaterial(tree.config.foliageMaterial,s,tree.config.materialOptions).color);
 return {chunks,atlas:fol.clusterSource?bakeFoliageCluster(fol.clusterSource):null,palette,bark:tree.bark.fallback.map((v,i)=>v*tree.bark.tint[i]),barkId:tree.config.barkMaterial,barkTint:tree.bark.tint,barkNormalStrength:tree.bark.normalIntensity};
}
// WebGL1 supports uint16 indices without an optional extension. Split only
// oversized models; remap triangles without dropping any geometry.
export function treeMeshChunks(vertices,indices){
 if(vertices.length/12<=65535)return [{vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}];
 const chunks=[];let remap=new Map(),v=[],i=[];
 const flush=()=>{if(i.length)chunks.push({vertices:new Float32Array(v),indices:new Uint16Array(i)});remap=new Map();v=[];i=[];};
 for(let k=0;k<indices.length;k+=3){
  const triangle=[indices[k],indices[k+1],indices[k+2]];
  if(remap.size+triangle.filter(n=>!remap.has(n)).length>65535)flush();
  for(const n of triangle){
   if(!remap.has(n)){remap.set(n,remap.size);for(let j=0;j<12;j++)v.push(vertices[n*12+j]);}
   i.push(remap.get(n));
  }
 }
 flush();return chunks;
}
const vs=`
precision highp float;
attribute vec3 aPos,aNormal,aBase;
attribute vec4 aSeason;
attribute vec2 aUV,aRot;
attribute vec4 aLeaf;
uniform vec2 uAnchor,uPatchOrigin,uPatchSize;
uniform vec4 uPatchHeights;
uniform float uGround;
uniform mediump float uRange;
uniform mat2 uInverseAxes;
uniform vec3 uEye,uBark,uYoung,uMature,uFall;
uniform mat3 uView;
uniform mat4 uProjection;
varying mediump vec2 vUV;
varying mediump vec3 vColor;
varying mediump float vLeaf,vKeep,vDistance,vShade;
varying mediump vec4 vDither;
varying mediump vec3 vBarkNormal,vBarkPosition;
float heightAt(){
 vec2 p=(aBase.xy-uPatchOrigin)/uPatchSize;
 if(any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.))))return aBase.z;
 vec2 anchor=clamp((uAnchor-uPatchOrigin)/uPatchSize,vec2(0.),vec2(1.));
 vec2 d=p-anchor;if(length(d)<.000001)return uGround;
 vec2 t=vec2(1.e10);
 if(d.x>0.)t.x=(1.-anchor.x)/d.x;else if(d.x<0.)t.x=-anchor.x/d.x;
 if(d.y>0.)t.y=(1.-anchor.y)/d.y;else if(d.y<0.)t.y=-anchor.y/d.y;
 float k=max(1.,min(t.x,t.y));vec2 edge=clamp(anchor+d*k,0.,1.);
 float h;if(t.x<t.y)h=d.x>0.?mix(uPatchHeights.y,uPatchHeights.z,edge.y):mix(uPatchHeights.x,uPatchHeights.w,edge.y);
 else h=d.y>0.?mix(uPatchHeights.w,uPatchHeights.z,edge.x):mix(uPatchHeights.x,uPatchHeights.y,edge.x);
 return mix(uGround,h,1./k);
}
void main(){
 vec2 en=uInverseAxes*(aBase.xy-uAnchor);vDistance=length(en);
 bool leaf=aLeaf.w>=0.;vLeaf=leaf?(aLeaf.w>=1.?2.:1.):0.;vKeep=leaf?(fract(aLeaf.w)<aSeason.x&&aSeason.y>0.?1.:0.):1.;
 vec3 q=leaf?mix(aLeaf.xyz,aPos,aSeason.y):aPos;
 // Stable model-local surface coordinates, offset by the fixed rotation.
 // No eye, screen pixel, frame number or terrain render-origin dependency.
 vDither=vec4(q+vec3(aRot.x,0.,aRot.y),aSeason.w);
 float up=heightAt()-uGround-dot(en,en)/(2.*6371000.);
 vec3 pos=vec3(en.x+aRot.x*q.x+aRot.y*q.z,up+q.y,-en.y-aRot.y*q.x+aRot.x*q.z);
 vUV=aUV;vColor=leaf?mix(mix(uYoung,uMature,aSeason.y),uFall,aSeason.z):uBark;
 vec3 n=normalize(vec3(aRot.x*aNormal.x+aRot.y*aNormal.z,aNormal.y,-aRot.y*aNormal.x+aRot.x*aNormal.z));
 vBarkNormal=n;vBarkPosition=pos;
 vShade=.55+.45*abs(dot(n,normalize(vec3(.4,.8,.3))));
 gl_Position=uProjection*vec4(uView*(pos-uEye),1.);
 if(vKeep<.5||vDistance>uRange)gl_Position=vec4(2.,2.,2.,1.);
}`;
const fs=`
precision mediump float;
uniform sampler2D uAtlas,uBarkAlbedo;uniform vec3 uSun,uBarkTint;
uniform float uBarkReady;
uniform float uMoonlight,uIllumination;
uniform mediump float uRange;
varying mediump vec2 vUV;varying mediump vec3 vColor;
varying mediump float vLeaf,vKeep,vDistance,vShade;
varying mediump vec4 vDither;
// NORMAL_DECLARATIONS
// A deterministic permutation of a 4x4x4 object-space voxel pattern.
// Arithmetic after mod stays within mediump exact integer range.
float ditherRank(vec3 p){
 vec3 c=mod(floor(p*32.),4.);
 return (mod(dot(c,vec3(1.,4.,16.))*13.,${TREE_DITHER_LEVELS}.)+.5)/${TREE_DITHER_LEVELS}.;
}
void main(){
 if(vKeep<.5||vDistance>uRange)discard;
 if(vDither.w<1.&&ditherRank(vDither.xyz)>=vDither.w)discard;
 float shade=vShade;vec3 color=vColor;
 if(vLeaf>.5&&vLeaf<1.5){vec4 a=texture2D(uAtlas,vUV);if(a.a<.35)discard;shade=.65+.35*a.r;}
 if(vLeaf<.5&&uBarkReady>.5){
  color=texture2D(uBarkAlbedo,vUV).rgb*uBarkTint;
  // NORMAL_SHADING
 }
 float day=smoothstep(-.13,.26,uSun.y);
 float light=clamp(.055+.85*day+.26*uMoonlight+.12*uIllumination*day,.045,1.);
 gl_FragColor=vec4(color*shade*light,1.);
}`;
// Normal mapping is optional on WebGL1; albedo works without derivatives.
// Detailed models only use a normal map. Degenerate cap UVs retain base shading.
function fragmentSource(normals){
 if(!normals)return fs;
 return '#extension GL_OES_standard_derivatives : enable\n'+fs
  .replace('// NORMAL_DECLARATIONS',`uniform sampler2D uBarkNormal;
uniform float uBarkNormalStrength;
varying mediump vec3 vBarkNormal,vBarkPosition;`)
  .replace('// NORMAL_SHADING',`if(uBarkNormalStrength>0.){
   vec3 p1=dFdx(vBarkPosition),p2=dFdy(vBarkPosition);
   vec2 d1=dFdx(vUV),d2=dFdy(vUV);
   float det=d1.x*d2.y-d1.y*d2.x;
   if(abs(det)>.00001){
    vec3 n=normalize(vBarkNormal);
    vec3 t=(p1*d2.y-p2*d1.y)/det,b=(p2*d1.x-p1*d2.x)/det;
    t-=n*dot(n,t);b-=n*dot(n,b);
    if(length(t)>.0001&&length(b)>.0001){
     t=normalize(t);b-=t*dot(t,b);
     if(length(b)>.0001){
      vec3 mapN=texture2D(uBarkNormal,vUV).rgb*2.-1.;
      mapN.xy*=uBarkNormalStrength;
      n=normalize(t*mapN.x+normalize(b)*mapN.y+n*max(.01,mapN.z));
      shade=.55+.45*abs(dot(n,normalize(vec3(.4,.8,.3))));
     }
    }
   }
  }`);
}
export function createTreeRenderer(gl,program,{enabled=true,diagnostics=false,readSettings=getTreeGraphicsSettings,barkImageFactory}={}){
 let data=null,transition=null,shader=null,instanced=null,field=null,map=null,key=null,day=null,failed=false,candidates=[],groups=new Map(),omittedTrees=0;
 const models=new Map();let loggedKey=null,settings=null,barkCache=null,normalMaps=false;
 let rows=[],desiredLods=new Map(),assignments=new Map(),pose=null,pending=false;
 function deleteModel(k){
  const m=models.get(k);if(!m)return;
  for(const c of m.chunks){gl.deleteBuffer(c.vertices);gl.deleteBuffer(c.indices);}
  gl.deleteBuffer(m.instances);gl.deleteTexture(m.texture);models.delete(k);
 }
 function release(){
  for(const k of models.keys())deleteModel(k);
  barkCache?.dispose();barkCache=null;normalMaps=false;
  if(shader)gl.deleteProgram(shader.p);shader=instanced=null;field=map=key=day=null;candidates=[];rows=[];groups=new Map();desiredLods=new Map();assignments=new Map();pose=null;pending=false;loggedKey=null;
 }
 function setData(value){release();data=value;transition=null;failed=false;}
 function init(){if(shader)return;instanced=gl.getExtension('ANGLE_instanced_arrays');if(!instanced)throw Error('Tree pilot requires ANGLE_instanced_arrays');normalMaps=Boolean(gl.getExtension('OES_standard_derivatives'));shader=program(gl,vs,fragmentSource(normalMaps));barkCache=createLiveBarkCache(gl,{imageFactory:barkImageFactory});}
 function uploadModel(k,g){
  if(models.size>=MAX_MODELS){const inactive=[...models.keys()].find(id=>!groups.has(id));if(inactive!==undefined)deleteModel(inactive);}
  if(models.size>=MAX_MODELS)throw Error('Tree model limit invariant violated');
  const src=buildLiveTreeModel(g.treeId,g.sizeClass,g.lod),m={chunks:[],instances:gl.createBuffer(),texture:gl.createTexture(),count:0,triangles:0,palette:src.palette,bark:src.bark,barkId:src.barkId,barkTint:src.barkTint,barkNormalStrength:g.lod==='detailed'?src.barkNormalStrength:0};
  models.set(k,m);
  if(!m.instances||!m.texture)throw Error('Tree GPU allocation unavailable');
  for(const c of src.chunks){
   const chunk={vertices:gl.createBuffer(),indices:gl.createBuffer(),indexCount:c.indices.length};m.chunks.push(chunk);
   if(!chunk.vertices||!chunk.indices)throw Error('Tree GPU allocation unavailable');
   gl.bindBuffer(gl.ARRAY_BUFFER,chunk.vertices);gl.bufferData(gl.ARRAY_BUFFER,c.vertices,gl.STATIC_DRAW);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,chunk.indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,c.indices,gl.STATIC_DRAW);
   m.triangles+=c.indices.length/3;
  }
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,m.texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  const a=src.atlas,w=a?.width??1,h=a?.height??1,rg=new Uint8Array(w*h*2);
  if(a)for(let i=0;i<rg.length;i+=2){rg[i]=a.pixels[i*2];rg[i+1]=a.pixels[i*2+3];}else rg.set([255,255]);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE_ALPHA,w,h,0,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,rg);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.generateMipmap(gl.TEXTURE_2D);
  return m;
 }
 function uploadInstances(m,g){
  m.count=g.values.length/TREE_INSTANCE_FLOATS;
  if(m.values?.length===g.values.length&&m.values.every((v,i)=>v===g.values[i]))return;
  m.values=g.values;gl.bindBuffer(gl.ARRAY_BUFFER,m.instances);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g.values),gl.DYNAMIC_DRAW);
 }
 function prepare(s){
  const nextSettings=readSettings(),settingsChanged=nextSettings!==settings;
  settings=nextSettings;
  if(!enabled||settings.quality==='off'||!settings.densityPercent){if(shader||models.size)release();return;}
  if(!data?.treeCatalog||!data.atlas||failed||!s.ready){for(const m of models.values())m.count=0;field=map=key=day=null;pose=null;desiredLods.clear();assignments.clear();pending=false;return;}
  try{
   const w=treeGeographicWindow(s.frame,settings);
   if(!w){for(const m of models.values())m.count=0;key=null;groups=new Map();rows=[];pose=null;desiredLods.clear();assignments.clear();pending=false;return;}
   const nextDay=Math.floor(s.frame.date.getTime()/86400000),changed=settingsChanged||w.key!==key||field!==s.terrain.field||map!==s.region.map||day!==nextDay;
   if(changed){
    if(settingsChanged){loggedKey=null;desiredLods.clear();}
    if(settingsChanged||w.key!==key){
     transition??=createTreeTransition(data.atlas,data.treeCatalog);
     candidates=treeGeographicPool(data.treeCatalog,data.atlas,s.frame,settings,transition);
    }
    rows=treeInstanceRows(candidates,data.treeCatalog,s.terrain,s.region,s.frame.date);
    key=w.key;field=s.terrain.field;map=s.region.map;day=nextDay;
   }
   const nextPose=[s.terrain.x,s.terrain.y,...s.terrain.axes];
   if(!changed&&!pending&&pose?.every((v,i)=>v===nextPose[i])){
    barkCache?.prepare();return;
   }
   pose=nextPose;
   const selected=selectGroundedTrees(rows,s.terrain,inverseAxes(s.terrain.axes),settings,desiredLods,MAX_VISIBLE_TREES);
   desiredLods=new Map(selected.map(t=>[t.id,t.lod]));
   let plan=planTreeModels(selected,models,assignments);
   groups=plan.groups;
   if(plan.request){
    init();const {key:k,...g}=plan.request;
    uploadModel(k,g);
    // Atomically choose the new ready assignment before publishing counts.
    plan=planTreeModels(selected,models,assignments);groups=plan.groups;
   }
   assignments=plan.assignments;pending=Boolean(plan.request);omittedTrees=plan.omitted;
   for(const [k,m] of models){const g=groups.get(k);if(g)uploadInstances(m,g);else m.count=0;}
   if(!groups.size)return;
   init();
   const barkIds=new Map();
   for(const g of groups.values()){
    const id=getTreePreset(g.treeId).bark.family;
    if(!barkIds.has(id)&&barkIds.size>=MAX_LIVE_BARK_MATERIALS)continue;
    barkIds.set(id,Boolean(barkIds.get(id)||normalMaps&&g.lod==='detailed'));
   }
   barkCache.retain(barkIds.keys());
   for(const [id,normal] of barkIds)barkCache.ensure(id,normal);
   barkCache.prepare();
   if(gl.isContextLost?.()||gl.getError()!==gl.NO_ERROR)throw Error('Tree GPU upload unavailable');
   if(diagnostics&&!pending&&(settingsChanged||loggedKey!==key+'/'+day)){
    loggedKey=key+'/'+day;let trees=0,triangles=0,batches=0,fadingTrees=0;
    for(const m of models.values())if(m.count){
     trees+=m.count;triangles+=m.count*m.triangles;batches+=m.chunks.length;
     for(let i=TREE_INSTANCE_FLOATS-1;i<m.values.length;i+=TREE_INSTANCE_FLOATS)if(m.values[i]<1)fadingTrees++;
    }
    console.info('[Deadworld trees] Global workload (actual trunk range, per eye)',{trees,triangles,batches,fadingTrees,omittedTrees,rangeMeters:settings.distanceMeters,quality:settings.quality,densityPercent:settings.densityPercent,thinningPercent:settings.thinningPercent});
   }
  }catch(e){release();failed=true;console.warn('Tree rendering unavailable:',e);}
 }
 function draw(s,eye){
  if(!shader||![...models.values()].some(m=>m.count))return;
  const {terrain,sky,lighting}=s,patch=grassCell(terrain.field,terrain.x,terrain.y),m=eye.transform;if(!patch)return;
  gl.useProgram(shader.p);
  gl.uniform1f(shader.uRange,settings.distanceMeters);
  gl.uniform2f(shader.uAnchor,terrain.x,terrain.y);gl.uniform1f(shader.uGround,terrain.ground);
  gl.uniform2fv(shader.uPatchOrigin,patch.origin);gl.uniform2fv(shader.uPatchSize,patch.size);gl.uniform4fv(shader.uPatchHeights,patch.heights);
  gl.uniformMatrix2fv(shader.uInverseAxes,false,inverseAxes(terrain.axes));
  gl.uniform3f(shader.uEye,m[12],m[13],m[14]);gl.uniformMatrix3fv(shader.uView,false,[m[0],m[4],m[8],m[1],m[5],m[9],m[2],m[6],m[10]]);
  gl.uniformMatrix4fv(shader.uProjection,false,eye.projection);gl.uniform3fv(shader.uSun,sky.sun);
  gl.uniform1f(shader.uMoonlight,sky.moon.moonlight*lighting.moon);gl.uniform1f(shader.uIllumination,lighting.illumination);
  gl.activeTexture(gl.TEXTURE0);gl.uniform1i(shader.uAtlas,0);gl.uniform1i(shader.uBarkAlbedo,1);
  if(normalMaps)gl.uniform1i(shader.uBarkNormal,2);
  gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);
  const attrs=[[shader.aPos,3,0],[shader.aNormal,3,12],[shader.aUV,2,24],[shader.aLeaf,4,32]],inst=[[shader.aBase,3,0],[shader.aRot,2,12],[shader.aSeason,4,20]];
  try{
   for(const m of models.values()){
    if(!m.count)continue;
    gl.uniform3fv(shader.uBark,m.bark);gl.uniform3fv(shader.uYoung,m.palette[0]);gl.uniform3fv(shader.uMature,m.palette[1]);gl.uniform3fv(shader.uFall,m.palette[2]);
    const bark=barkCache.textures(m.barkId);
    gl.uniform1f(shader.uBarkReady,bark.albedo?1:0);gl.uniform3fv(shader.uBarkTint,m.barkTint);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,bark.albedo??m.texture);
    if(normalMaps){
     gl.uniform1f(shader.uBarkNormalStrength,bark.albedo&&bark.normal?m.barkNormalStrength:0);
     gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,bark.normal??m.texture);
    }
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,m.texture);
    gl.bindBuffer(gl.ARRAY_BUFFER,m.instances);
    for(const [a,n,o] of inst){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,n,gl.FLOAT,false,TREE_INSTANCE_FLOATS*4,o);instanced.vertexAttribDivisorANGLE(a,1);}
    for(const c of m.chunks){
     gl.bindBuffer(gl.ARRAY_BUFFER,c.vertices);
     for(const [a,n,o] of attrs){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,n,gl.FLOAT,false,48,o);}
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,c.indices);instanced.drawElementsInstancedANGLE(gl.TRIANGLES,c.indexCount,gl.UNSIGNED_SHORT,0,m.count);
    }
   }
  }finally{
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);
   if(normalMaps){gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,null);}
   gl.activeTexture(gl.TEXTURE0);
   for(const [a] of inst){instanced.vertexAttribDivisorANGLE(a,0);gl.disableVertexAttribArray(a);}
   for(const [a] of attrs)gl.disableVertexAttribArray(a);
   gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);gl.disable(gl.DEPTH_TEST);gl.depthMask(true);
  }
 }
 return {setData,prepare,draw,dispose:()=>setData(null)};
}
