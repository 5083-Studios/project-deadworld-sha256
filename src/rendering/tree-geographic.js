// Surface-owned global visual placement; no world state or GPU resources.
// Fixed equal-area latitude bands keep metre distortion modest. The 40–50 N
// band retains the Montréal pilot origin, seed and canonical candidate lattice.
import {generateMixedTreePatch} from '../world-data/tree-ecoregions.js';
import {createGrassTransition} from './grass-renderer.js';
import {DEFAULT_TREE_GRAPHICS,treeGraphicsCoverage,treeLodAtDistance} from './tree-graphics.js';
const R=6371000,RAD=Math.PI/180,M=R*RAD,SNAP=12,PADDING=10,HALO=18,SEED=42;
export const TREE_TRANSITION_HALF_WIDTH_METERS=500,MAX_VISIBLE_TREES=600;
const wrap=x=>x>=-180&&x<180?x:((x%360+540)%360)-180;
const bandEdges=[-89,-88,-87,-86,-85,-80,-70,-60,-50,-40,-30,-20,-10,0,10,20,30,40,50,60,70,80,85,86,87,88,89];
const bands=bandEdges.slice(0,-1).map((south,i)=>{
 const north=bandEdges[i+1],montreal=south===40,lat0=montreal?45.5017:(south+north)/2,lon0=montreal?-73.5673:0;
 const c=Math.cos(lat0*RAD),s=Math.sin(lat0*RAD);
 return {id:i,south,north,c,local:(lat,lon)=>[(lon-lon0)*M*c,-R*(Math.sin(lat*RAD)-s)/c],
  geographic:(x,z)=>[Math.asin(s-z*c/R)/RAD,lon0+x/(M*c)]};
});
const bandAt=lat=>bands.find(b=>lat>=b.south&&lat<b.north);
function random(i,j){
 let h=Math.imul(i^0x3a1fdd91,0x9e3779b1)^Math.imul(j,0x85ebca77);
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
 return ((h^(h>>>16))>>>0)/4294967296;
}
// Exact atlas windows cannot wrap or exceed one degree. Split both the date
// line and high-latitude longitude spans, including transition/spacing halos.
function boundsAt(lat,lon,radius){
 const south=Math.max(-89,lat-radius/M),north=Math.min(89,lat+radius/M);
 if(south>=north)return [];
 const scale=Math.cos(Math.max(Math.abs(south),Math.abs(north))*RAD);
 const delta=radius/(M*scale),west=wrap(lon-delta),east=west+2*delta;
 const pieces=east<=180?[[west,east]]:[[west,180],[-180,east-360]];
 return pieces.flatMap(([a,b])=>{
  const n=Math.ceil((b-a)/.9);return Array.from({length:n},(_,i)=>[a+(b-a)*i/n,south,i===n-1?b:a+(b-a)*(i+1)/n,north]);
 });
}
export function treeGeographicWindow(frame,settings=DEFAULT_TREE_GRAPHICS){
 if(!Number.isFinite(frame.lat)||!Number.isFinite(frame.lon)||Math.abs(frame.lat)>=89)return null;
 const band=bandAt(frame.lat),lon=wrap(frame.lon),[x,z]=band.local(frame.lat,lon),i=Math.floor(x/SNAP),j=Math.floor(z/SNAP);
 const center=[(i+.5)*SNAP,(j+.5)*SNAP],raw=band.geographic(...center),lat=Math.max(-89+1e-9,Math.min(89-1e-9,raw[0])),clon=wrap(raw[1]);
 return {key:band.id+':'+i+':'+j,band,center,lat,lon:clon,rawLon:raw[1],radius:settings.distanceMeters+PADDING,scale:Math.cos(frame.lat*RAD)/band.c};
}
export function createTreeTransition(atlas,catalog){
 // Reuse the existing bounded geographic ecotone interpolation, adapting
 // only the profile key. Empty profiles participate in the probability mix.
 return createGrassTransition(atlas,{profileFor:id=>catalog.profileFor(id)?{ecosystemId:id}:null},TREE_TRANSITION_HALF_WIDTH_METERS);
}
function discover(atlas,bounds){return [...new Set(bounds.flatMap(b=>atlas.regionIdsInWindow(...b)))].sort((a,b)=>a-b);}
export function treeTrunkDistance(a,b,lat=b.lat){
 return Math.hypot(wrap(a.lon-b.lon)*M*Math.cos(lat*RAD),(a.lat-b.lat)*M);
}
// Broad phase only: no graphics density, LOD, or nearest-first cap here.
// The halo covers every player location inside the snapped cell.
export function treeGeographicPool(catalog,atlas,frame,settings=DEFAULT_TREE_GRAPHICS,transition){
 const w=treeGeographicWindow(frame,settings);
 if(!w||!catalog||!atlas||settings.quality==='off'||!settings.densityPercent)return [];
 const area=boundsAt(w.lat,w.lon,w.radius+HALO+4),padded=boundsAt(w.lat,w.lon,w.radius+HALO+TREE_TRANSITION_HALF_WIDTH_METERS+150);
 const ids=discover(atlas,padded).filter(id=>catalog.profileFor(id)),localIds=discover(atlas,area).filter(id=>catalog.profileFor(id));
 if(!ids.some(id=>catalog.profileFor(id).treesPerHectare)||!localIds.length)return [];
 const masks=localIds.map(id=>[id,area.map(b=>atlas.regionMask(id,...b)).filter(Boolean)]).filter(([,m])=>m.length);
 if(!masks.length)return [];
 const mix=ids.length>1?(transition??createTreeTransition(atlas,catalog)):null,allowed=new Set(ids);
 const raw=[];
 // Generate every intersecting band/date-line part in a bounded halo, then
 // deduplicate overlapping windows. Selection takes place once per slot.
 const seen=new Set();
 for(const b of area)for(const band of bands){
  const south=Math.max(b[1],band.south),north=Math.min(b[3],band.north);
  if(south>=north)continue;
  const [x,z]=band.local(north,b[0]),[east,bottom]=band.local(south,b[2]);
  const width=east-x,depth=bottom-z;
  if(width<=0||depth<=0)continue;
  // Maximum configured range and band scale keep each rectangle below 400 m;
  // split defensively for future range changes without altering the lattice.
  const nx=Math.ceil(width/390),nz=Math.ceil(depth/390);
  const resolve=(px,pz,i,j)=>{
   const [lat,lon]=band.geographic(px,pz);
   if(lat<band.south||lat>=band.north||lon< -180||lon>=180)return null;
   let exact=null;
   for(const [id,ms] of masks)if(ms.some(m=>m(lat,lon))){if(exact!==null&&exact!==id)return null;exact=id;}
   if(exact===null)return null;
   if(!mix)return catalog.profileFor(exact);
   const weights=[...mix.weightsAt(lat,lon)].filter(([id,v])=>allowed.has(id)&&v>0).sort((a,b)=>a[0]-b[0]);
   const total=weights.reduce((n,[,v])=>n+v,0);if(!total)return catalog.profileFor(exact);
   let pick=random(i,j)*total;
   for(const [id,v] of weights){pick-=v;if(pick<0)return catalog.profileFor(id);}
   return catalog.profileFor(weights.at(-1)[0]);
  };
  for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
   const rect={x:x+ix*width/nx,z:z+iz*depth/nz,width:Math.max(1,width/nx),depth:Math.max(1,depth/nz)};
   // Ignore sub-metre slivers only when the entire clipped window is smaller
   // than one metre; expand instead and filter by the resolver/domain.
   for(const t of generateMixedTreePatch(resolve,SEED,rect)){
    const id=band.id+':'+t.id;if(seen.has(id))continue;seen.add(id);
    const [lat,lon]=band.geographic(t.x,t.z);
    raw.push({...t,id,lat,lon,bandId:band.id});
   }
  }
 }
 const selected=[];
 for(const t of raw){
  if(treeTrunkDistance(t,w)>w.radius+HALO)continue;
  // Across independent projection seams, compare retained ecological
  // neighbours before graphics filtering. Interior thinning is in the
  // placement generator; only seam candidates need this extra comparison.
  const seam=Math.min(Math.abs(t.lat-bandEdges[t.bandId])*M,Math.abs(t.lat-bandEdges[t.bandId+1])*M,(180-Math.abs(t.lon))*M*Math.cos(t.lat*RAD));
  if(seam<14&&raw.some(b=>b!==t&&(b.bandId!==t.bandId||Math.abs(b.lon-t.lon)>180)&&
    (b.priority<t.priority||(b.priority===t.priority&&b.id<t.id))&&treeTrunkDistance(t,b,t.lat)<Math.max(t.separation,b.separation)))continue;
  const {priority,separation,bandId,...tree}=t;
  selected.push(tree);
 }
 return selected;
}
// Stateless geographic helper for tests/consumers. Live renderer measures
// the same trunk in the terrain tangent frame used by its shader.
export function treeGeographicCandidates(catalog,atlas,frame,settings=DEFAULT_TREE_GRAPHICS,transition){
 const selected=treeGeographicPool(catalog,atlas,frame,settings,transition).flatMap(t=>{
  const d=treeTrunkDistance(t,frame),visibilityCoverage=treeGraphicsCoverage(t.seed,d,settings);
  return d<=settings.distanceMeters&&visibilityCoverage>0?
   [{...t,distanceMeters:d,visibilityCoverage,lod:treeLodAtDistance(d,settings)}]:[];
 });
 selected.sort((a,b)=>a.distanceMeters-b.distanceMeters||a.seed-b.seed||(a.id<b.id?-1:a.id>b.id?1:0));
 return selected.slice(0,MAX_VISIBLE_TREES);
}
