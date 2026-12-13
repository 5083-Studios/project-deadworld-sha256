// Surface-owned pure selection and model handoff. No GPU or world state.
import {treeGraphicsCoverage,treeLodAtDistance} from './tree-graphics.js';
export const MAX_TREE_MODELS=54,MAX_TREE_DRAW_GROUPS=MAX_TREE_MODELS-1;
// base xyz, rotation xy, seasonal coverage/growth/senescence, dither coverage.
export const TREE_INSTANCE_FLOATS=9;
const keyFor=(t,lod)=>t.treeId+':'+t.sizeClass+':'+lod;
const nearer=(a,b)=>a.distanceMeters-b.distanceMeters||a.seed-b.seed||(a.id<b.id?-1:a.id>b.id?1:0);
export function selectGroundedTrees(rows,terrain,inv,settings,previous,maxTrees){
 const selected=[];
 for(const t of rows){
  const dx=t.values[0]-terrain.x,dy=t.values[1]-terrain.y;
  const d=Math.hypot(inv[0]*dx+inv[2]*dy,inv[1]*dx+inv[3]*dy);
  if(d>settings.distanceMeters)continue;
  const visibilityCoverage=treeGraphicsCoverage(t.seed,d,settings);
  if(!visibilityCoverage)continue;
  selected.push({...t,distanceMeters:d,visibilityCoverage,lod:treeLodAtDistance(d,settings,previous.get(t.id))});
 }
 selected.sort(nearer);
 return selected.slice(0,maxTrees);
}
// One assignment per tree, and one cold request per shared frame. A ready
// previous model is preferred over another fallback until the desired tier
// is ready. An unseen specimen starts low; visibility work precedes upgrades.
export function planTreeModels(selected,ready,previous,maxGroups=MAX_TREE_DRAW_GROUPS){
 const groups=new Map(),assignments=new Map(),upgrades=[];
 let cold=null,omitted=0;
 for(const t of selected){
  const desired=keyFor(t,t.lod),prior=previous.get(t.id);
  const options=[desired,prior,...['low','medium','detailed'].map(l=>keyFor(t,l))]
   .filter(k=>k&&ready.has(k)&&k.startsWith(t.treeId+':'+t.sizeClass+':'));
  const key=options.find(k=>groups.has(k)||groups.size<maxGroups);
  if(!key){
   omitted++;
   if(!options.length&&!cold&&groups.size<maxGroups){
    const low=keyFor(t,'low');cold={key:low,treeId:t.treeId,sizeClass:t.sizeClass,lod:'low'};
   }
   continue;
  }
  if(!groups.has(key))groups.set(key,{treeId:t.treeId,sizeClass:t.sizeClass,lod:key.slice(key.lastIndexOf(':')+1),rows:[]});
  groups.get(key).rows.push(t);assignments.set(t.id,key);
  if(key!==desired&&!ready.has(desired))upgrades.push({key:desired,treeId:t.treeId,sizeClass:t.sizeClass,lod:t.lod,fallback:key});
 }
 const upgrade=upgrades.find(u=>groups.size<maxGroups||
  groups.get(u.fallback).rows.every(t=>keyFor(t,t.lod)===u.key));
 for(const g of groups.values()){
  g.rows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  g.values=g.rows.flatMap(t=>[...t.values,t.visibilityCoverage??1]);delete g.rows;
 }
 return {groups,assignments,request:cold??upgrade??null,omitted};
}
