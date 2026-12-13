// Historical Montréal placement baseline, test-only. Keep the fixed lattice
// independent of global placement so geographic regressions detect changes.
import {generateTreePatch} from '../../src/world-data/tree-ecoregions.js';
import {DEFAULT_TREE_GRAPHICS,treeGraphicsCoverage,treeLodAtDistance} from '../../src/rendering/tree-graphics.js';
import {treeTrunkDistance,MAX_VISIBLE_TREES} from '../../src/rendering/tree-geographic.js';
import {treeInstanceRows} from '../../src/rendering/tree-renderer.js';
const TREE_PILOT_ID=334;
const R=6371000,RAD=Math.PI/180,LAT=45.5017,LON=-73.5673,C=Math.cos(LAT*RAD),S=Math.sin(LAT*RAD);
const SNAP=12,PADDING=10,SEED=42;
export function treePilotLocal(lat,lon){return [(lon-LON)*RAD*R*C,-R*(Math.sin(lat*RAD)-S)/C];}
export function treePilotGeographic(x,z){return [Math.asin(S-z*C/R)/RAD,LON+x/(R*RAD*C)];}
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
export function treePilotInstances(candidates,profile,terrain,region,date){
 const groups=new Map();
 for(const t of treeInstanceRows(candidates,profile,terrain,region,date)){
  const lod=t.lod??'low',key=t.treeId+':'+t.sizeClass+':'+lod;
  if(!groups.has(key))groups.set(key,{treeId:t.treeId,sizeClass:t.sizeClass,lod,values:[]});
  groups.get(key).values.push(...t.values,t.visibilityCoverage??1);
 }
 return groups;
}
