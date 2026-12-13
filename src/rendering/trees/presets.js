// Global, local/offline tree identity catalog. No placement, regional phenology, DOM or GL.
import {remainingRegionalTreePresets} from "./presets/remaining-regions.js";
import {northAmericanTreePresets} from "./presets/north-america.js";
import {southAmericanTreePresets} from "./presets/south-america.js";
import {subSaharanAfricanTreePresets} from "./presets/sub-saharan-africa.js";
import {northAfricanTreePresets} from "./presets/north-africa.js";
import {europeanTreePresets} from "./presets/europe.js";
import {malayArchipelagoTreePresets} from "./presets/malay-archipelago.js";
import {eastAsianTreePresets} from "./presets/east-asia.js";
import {oceanianTreePresets} from "./presets/oceania.js";
import {middleEasternTreePresets} from "./presets/middle-east.js";
import {russianCentralAsianTreePresets} from "./presets/russia-central-asia.js";
import {indianSubcontinentTreePresets} from "./presets/indian-subcontinent.js";
import {mainlandSoutheastAsianTreePresets} from "./presets/mainland-southeast-asia.js";
import {treeSkeletonFamilies,generateTreeSkeleton} from "./skeleton.js";
import {foliageFamilies,compatibleFoliage,generateTreeFoliage} from "./foliage.js";
import {barkMaterials,sampleBarkMaterial} from "./bark-material.js";
import {foliageMaterials,sampleFoliageMaterial} from "./foliage-material.js";
function freeze(o){if(o&&typeof o==="object"&&!Object.isFrozen(o)){Object.values(o).forEach(freeze);Object.freeze(o);}return o;}
export const treePresets=freeze([...northAmericanTreePresets,...southAmericanTreePresets,...subSaharanAfricanTreePresets,...northAfricanTreePresets,...europeanTreePresets,...malayArchipelagoTreePresets,...oceanianTreePresets,...eastAsianTreePresets,...middleEasternTreePresets,...russianCentralAsianTreePresets,...indianSubcontinentTreePresets,...mainlandSoutheastAsianTreePresets,...remainingRegionalTreePresets]);
const byId=new Map(),taxa=new Set();
for(const p of treePresets){
 if(byId.has(p.id))throw Error("Duplicate tree identity: "+p.id);
 byId.set(p.id,p);
 for(const s of p.species){const k=s.scientificName.toLowerCase();if(taxa.has(k))throw Error("Duplicate taxon: "+k);taxa.add(k);}
 if(!Object.hasOwn(treeSkeletonFamilies,p.skeleton.family)||!compatibleFoliage(p.skeleton.family,p.skeleton.ranges.woodyPadFramework?.[0]===1&&p.skeleton.family==="segmented-succulent"?"pad":treeSkeletonFamilies[p.skeleton.family].socket,p.foliage.family)||!Object.hasOwn(barkMaterials,p.bark.family)||!Object.hasOwn(foliageMaterials,p.material.family))throw Error("Invalid preset family: "+p.id);
 for(const group of [p.skeleton,p.foliage,p.bark,p.material])for(const [key,v] of Object.entries(group.ranges)){
  if(!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite)||v[0]>v[1])throw Error("Invalid preset range: "+p.id+" "+key);
 }
}
export function getTreePreset(id){const p=byId.get(id);if(!p)throw RangeError("Unknown tree preset: "+id);return p;}
function hash(seed,key){let h=seed>>>0;for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619);h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);return ((h^(h>>>16))>>>0)/4294967296;}
const integers=new Set(["branchCount","density","leafletCount"]);
// Four shared foliage shape variants per identity avoid unbounded shape keys.
// Dimensions of the same trunk covary; underlying skeleton size jitter is disabled.
export function sampleTreePreset(id,seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw RangeError("Invalid uint32 seed");
 const p=getTreePreset(id),prefix=id+":",size=hash(seed,prefix+"size"),variant=Math.floor(hash(seed,prefix+"foliage-shape")*4);
 const sample=(group,name)=>Object.fromEntries(Object.entries(group.ranges).map(([key,[min,max]])=>{
  const t=name==="skeleton"&&["heightMeters","diameterMeters"].includes(key)?size:name==="foliage"&&["lengthMeters","widthMeters","clusterMeters","leafletCount","curvature"].includes(key)?variant/3:hash(seed,prefix+name+":"+key);
  const v=min+(max-min)*t;return [key,integers.has(key)?Math.round(v):Number(v.toFixed(6))];
 }));
 return freeze({id,seed,foliageVariant:variant,skeletonFamily:p.skeleton.family,skeletonOptions:sample(p.skeleton,"skeleton"),foliageFamily:p.foliage.family,foliageOptions:sample(p.foliage,"foliage"),barkMaterial:p.bark.family,barkOptions:sample(p.bark,"bark"),foliageMaterial:p.material.family,materialOptions:sample(p.material,"material")});
}
// Caller supplies optional regional phenology; default is a fully grown visual preview.
export function generatePresetTree(id,seed,phenology={coverage:1,growth:1,senescence:0}){
 const config=sampleTreePreset(id,seed);
 const skeleton=generateTreeSkeleton(config.skeletonFamily,seed,config.skeletonOptions);
 const foliage=generateTreeFoliage(skeleton,config.foliageFamily,config.foliageFamily==="none"?{}:{...config.foliageOptions,coverage:phenology.coverage,growth:phenology.growth});
 return {config,skeleton,foliage,bark:sampleBarkMaterial(config.barkMaterial,seed,config.barkOptions),material:sampleFoliageMaterial(config.foliageMaterial,phenology,config.materialOptions)};
}
