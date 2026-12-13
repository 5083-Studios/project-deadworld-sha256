// Surface-owned device graphics preferences. No storage, DOM or world state.
const freeze=Object.freeze;
const range=(id,label,min,max,step,defaultValue,unit)=>freeze({id,label,type:'range',min,max,step,defaultValue,unit});
export const treeGraphicsOptions=freeze([
 range('distanceMeters','Tree rendering distance',10,80,5,40,'m'),
 range('densityPercent','Tree density',0,100,5,60,'%'),
 range('thinningPercent','Tree distance thinning',0,95,5,50,'%'),
 range('detailMeters','Tree detailed LOD distance',0,20,1,5,'m'),
 range('mediumMeters','Tree medium LOD distance',0,40,1,15,'m'),
 freeze({id:'quality',label:'Tree rendering quality',type:'select',defaultValue:'low',choices:freeze(['off','low','medium','high'])})
]);
export const treeGraphicsPresets=freeze({
 performance:freeze({distanceMeters:20,densityPercent:25,thinningPercent:80,detailMeters:0,mediumMeters:0,quality:'low'}),
 balanced:freeze({distanceMeters:40,densityPercent:60,thinningPercent:50,detailMeters:5,mediumMeters:15,quality:'low'}),
 high:freeze({distanceMeters:60,densityPercent:75,thinningPercent:50,detailMeters:5,mediumMeters:15,quality:'medium'}),
 ultra:freeze({distanceMeters:80,densityPercent:100,thinningPercent:25,detailMeters:10,mediumMeters:25,quality:'high'})
});
export const DEFAULT_TREE_GRAPHICS=treeGraphicsPresets.balanced;
let snapshot=DEFAULT_TREE_GRAPHICS;
export function getTreeGraphicsSettings(){return snapshot;}
export function validateTreeGraphicsSettings(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw TypeError('Invalid tree graphics settings');
 const keys=Object.keys(value);
 if(keys.length!==treeGraphicsOptions.length||keys.some(k=>!treeGraphicsOptions.some(o=>o.id===k)))throw TypeError('Unknown or missing tree graphics setting');
 const result={};
 for(const o of treeGraphicsOptions){
  const v=value[o.id];
  if(o.type==='range'){
   if(!Number.isInteger(v)||v<o.min||v>o.max||(v-o.min)%o.step!==0)throw RangeError('Invalid '+o.id);
  }else if(!o.choices.includes(v))throw RangeError('Invalid '+o.id);
  result[o.id]=v;
 }
 return freeze(result);
}
export function setTreeGraphicsSettings(patch){
 if(!patch||typeof patch!=='object'||Array.isArray(patch))throw TypeError('Invalid tree graphics patch');
 const next=validateTreeGraphicsSettings({...snapshot,...patch});
 if(treeGraphicsOptions.some(o=>next[o.id]!==snapshot[o.id]))snapshot=next;
 return snapshot;
}
export function applyTreeGraphicsPreset(name){
 if(!Object.hasOwn(treeGraphicsPresets,name))throw RangeError('Unknown tree graphics preset');
 return setTreeGraphicsSettings(treeGraphicsPresets[name]);
}
export function resetTreeGraphicsSettings(){return setTreeGraphicsSettings(DEFAULT_TREE_GRAPHICS);}
// Horizontal player-to-trunk distance, shared by both eyes. Retain the
// previous desired tier for a one-metre retreat band (clamped to range).
export function treeLodAtDistance(distance,settings,previous){
 if(settings.quality==='off')return null;
 const detailExit=previous==='detailed'?1:0,mediumExit=previous==='medium'||previous==='detailed'?1:0;
 if(settings.quality==='high'&&settings.detailMeters>0&&distance<=Math.min(settings.detailMeters+detailExit,settings.distanceMeters))return 'detailed';
 if((settings.quality==='high'||settings.quality==='medium')&&settings.mediumMeters>0&&distance<=Math.min(settings.mediumMeters+mediumExit,settings.distanceMeters))return 'medium';
 return 'low';
}
// One independent stable graphics rank per ecological specimen. Lowering
// density/thinning never changes the ecological placement or re-rolls identity.
export function treeGraphicsKeeps(seed,distance,settings){
 if(settings.quality==='off'||settings.densityPercent===0)return false;
 let h=Math.imul((seed^0x51ed270b)>>>0,0x7feb352d);
 h=Math.imul(h^(h>>>15),0x846ca68b);
 const rank=((h^(h>>>16))>>>0)/4294967296;
 // Interior membership is independent of movement. Apply the existing
 // thinning strength only in the outer quarter of the configured range.
 const t=Math.max(0,Math.min(1,(distance/settings.distanceMeters-.75)/.25));
 const probability=settings.densityPercent/100*(1-settings.thinningPercent/100*t*t);
 return rank<probability;
}
