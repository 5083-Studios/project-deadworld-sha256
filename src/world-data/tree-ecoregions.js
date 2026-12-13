// Immutable Surface baseline recipes and bounded metric pilot placement.
// Coordinates are integer-indexed local metres, NOT a global geodetic projection.
import {getTreePreset} from "../rendering/trees/presets.js";
import {sampleFoliagePhenology} from "../rendering/trees/phenology.js";
const CELL=2, MAX_SIZE=400, MAX_SEPARATION=12;
const num=(n,a,b,name)=>{if(!Number.isFinite(n)||n<a||n>b)throw RangeError("Invalid "+name);return n;};
const freeze=o=>{if(o&&typeof o==="object"&&!Object.isFrozen(o)){Object.values(o).forEach(freeze);Object.freeze(o);}return o;};
const copy=o=>JSON.parse(JSON.stringify(o));
const uint=n=>{if(!Number.isInteger(n)||n<0||n>0xffffffff)throw RangeError("Invalid seed");return n;};
export function validateTreeEcoregion(input){
 if(!input||!Number.isInteger(input.ecoId)||input.ecoId<0||typeof input.name!=="string"||!input.name.trim())throw RangeError("Invalid ecosystem identity");
 const p=copy(input),w=p.woodland;
 if(!w||!Array.isArray(p.species)||p.species.length>128)throw RangeError("Invalid woodland/species");
 num(w.patchesPerKm2,0,100,"patch frequency");
 num(w.radiusMinMeters,5,250,"minimum patch radius");
 num(w.radiusMaxMeters,w.radiusMinMeters,250,"maximum patch radius");
 num(w.outsideDensityFraction,0,1,"outside density");
 num(p.treesPerHectare,0,2500,"local tree density");
 num(p.clumping,0,1,"clumping");
 num(p.clumpScaleMeters,4,100,"clump scale");
 num(p.minSeparationMeters,0,MAX_SEPARATION,"minimum separation");
 if((p.ecoId===0&&(p.treesPerHectare!==0||p.species.length))||(p.treesPerHectare>0&&!p.species.length))throw RangeError("Rock and Ice must be empty; positive density needs species");
 const ids=new Set();let sum=0;
 for(const s of p.species){
  getTreePreset(s.treeId);
  if(ids.has(s.treeId))throw RangeError("Duplicate tree identity");
  ids.add(s.treeId);sum+=num(s.proportion,0,1,"proportion");
  num(s.clumping,0,1,"species clumping");
  num(s.clumpScaleMeters,4,100,"species clump scale");
  num(s.minSeparationMeters,0,MAX_SEPARATION,"species separation");
  if(!Array.isArray(s.sizeWeights)||s.sizeWeights.length!==3||s.sizeWeights.some(x=>!Number.isFinite(x)||x<0||x>1)||Math.abs(s.sizeWeights.reduce((a,b)=>a+b,0)-1)>1e-6)throw RangeError("Size weights must sum to 1");
  num(s.phenologyVariationDays,0,90,"phenology variation");
  sampleFoliagePhenology(s.phenology,0);
 }
 if(p.species.length&&Math.abs(sum-1)>1e-6)throw RangeError("Species proportions must sum to 1");
 return freeze(p);
}
export function createTreeEcoregionCatalog(data){
 if(!data||data.version!==1||!Array.isArray(data.profiles)||data.profiles.length>2048)throw RangeError("Invalid tree ecosystem catalog");
 const profiles=data.profiles.map(validateTreeEcoregion),byId=new Map();
 for(const p of profiles){if(byId.has(p.ecoId))throw RangeError("Duplicate ecosystem");byId.set(p.ecoId,p);}
 return Object.freeze({profiles:Object.freeze(profiles),profileFor:id=>byId.get(id)??null});
}
function hash(seed,x,z,salt){
 let h=(seed^Math.imul(x,0x9e3779b1)^Math.imul(z,0x85ebca77)^Math.imul(salt,0xc2b2ae3d))>>>0;
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
 return (h^(h>>>16))>>>0;
}
const rand=(...a)=>hash(...a)/4294967296;
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
function field(seed,x,z,scale,salt){
 const u=x/scale,v=z/scale,i=Math.floor(u),j=Math.floor(v),a=smooth(u-i),b=smooth(v-j);
 return lerp(lerp(rand(seed,i,j,salt),rand(seed,i+1,j,salt),a),lerp(rand(seed,i,j+1,salt),rand(seed,i+1,j+1,salt),a),b);
}
// One jittered patch centre per frequency-derived grid cell. Overlaps merge.
function insideWoodland(w,seed,x,z){
 if(!w.patchesPerKm2)return false;
 const spacing=1000/Math.sqrt(w.patchesPerKm2);
 const i0=Math.floor((x-w.radiusMaxMeters)/spacing),i1=Math.floor((x+w.radiusMaxMeters)/spacing);
 const j0=Math.floor((z-w.radiusMaxMeters)/spacing),j1=Math.floor((z+w.radiusMaxMeters)/spacing);
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
  const cx=(i+rand(seed,i,j,1))*spacing,cz=(j+rand(seed,i,j,2))*spacing;
  const radius=lerp(w.radiusMinMeters,w.radiusMaxMeters,rand(seed,i,j,3));
  if((x-cx)**2+(z-cz)**2<=radius**2)return true;
 }
 return false;
}
export function woodlandAt(profile,seed,x,z){
 uint(seed);num(x,-1e8,1e8,"x");num(z,-1e8,1e8,"z");
 return insideWoodland(profile.woodland,seed,x,z);
}
// Seed + lattice coordinates identify candidates independently of view/season.
// Local priority thinning checks even outside the requested rectangle.
export function generateTreePatch(profile,seed,rect={}){
 return generatePatch(()=>profile,seed,rect,Math.max(profile.minSeparationMeters,...profile.species.map(s=>s.minSeparationMeters)),false);
}
// Surface geographic placement chooses one habitat recipe per canonical slot,
// including the halo used for separation. Empty/unknown recipes yield no tree.
export function generateMixedTreePatch(profileAt,seed,rect,maxSeparation=MAX_SEPARATION){
 if(typeof profileAt!=="function")throw TypeError("Missing tree habitat resolver");
 num(maxSeparation,0,MAX_SEPARATION,"maximum separation");
 return generatePatch(profileAt,seed,rect,maxSeparation,true);
}
function generatePatch(profileAt,seed,{x=0,z=0,width=100,depth=100}={},maxSeparation,mixed){
 uint(seed);num(x,-1e8,1e8,"x");num(z,-1e8,1e8,"z");num(width,1,MAX_SIZE,"width");num(depth,1,MAX_SIZE,"depth");
 const memo=new Map(),reach=maxSeparation?Math.ceil(maxSeparation/CELL)+1:0;
 const candidate=(i,j)=>{
  const key=i+":"+j;if(memo.has(key))return memo.get(key);
  const px=(i+rand(seed,i,j,11))*CELL,pz=(j+rand(seed,i,j,12))*CELL;
  const profile=profileAt(px,pz,i,j);
  if(!profile?.treesPerHectare){memo.set(key,null);return null;}
  const woodland=insideWoodland(profile.woodland,seed,px,pz);
  const local=lerp(1,2*field(seed,px,pz,profile.clumpScaleMeters,20),profile.clumping);
  const probability=Math.min(1,profile.treesPerHectare/2500*local*(woodland?1:profile.woodland.outsideDensityFraction));
  let c=null;
  if(rand(seed,i,j,13)<probability){
   const weights=profile.species.map((s,k)=>s.proportion*lerp(1,0.1+1.8*field(seed,px,pz,s.clumpScaleMeters,100+k),s.clumping));
   let pick=rand(seed,i,j,14)*weights.reduce((a,b)=>a+b,0),k=0;
   while(k<weights.length-1&&(pick>=weights[k]||weights[k]===0)){pick-=weights[k++];}
   const s=profile.species[k],size=rand(seed,i,j,19),sizeClass=size<s.sizeWeights[0]?0:size<s.sizeWeights[0]+s.sizeWeights[1]?1:2;
   c={id:key,x:px,z:pz,woodland,treeId:s.treeId,seed:hash(seed,i,j,15),rotation:rand(seed,i,j,16)*Math.PI*2,
    sizeClass,phenologyOffsetDays:(rand(seed,i,j,17)*2-1)*s.phenologyVariationDays,
    separation:Math.max(profile.minSeparationMeters,s.minSeparationMeters),priority:hash(seed,i,j,18)};
   if(mixed)c.ecoId=profile.ecoId;
  }
  memo.set(key,c);return c;
 };
 const out=[];
 for(let j=Math.floor(z/CELL);j<Math.ceil((z+depth)/CELL);j++)for(let i=Math.floor(x/CELL);i<Math.ceil((x+width)/CELL);i++){
  const c=candidate(i,j);
  if(!c||c.x<x||c.x>=x+width||c.z<z||c.z>=z+depth)continue;
  let keep=true;
  for(let v=j-reach;keep&&v<=j+reach;v++)for(let u=i-reach;u<=i+reach;u++){
   if(u===i&&v===j)continue;
   const b=candidate(u,v);
   if(b&&(b.priority<c.priority||(b.priority===c.priority&&b.id<c.id))&&
      (c.x-b.x)**2+(c.z-b.z)**2<Math.max(c.separation,b.separation)**2){keep=false;break;}
  }
  if(keep){const {priority,separation,...tree}=c;out.push(Object.freeze(mixed?{...tree,priority,separation}:tree));}
 }
 return Object.freeze(out);
}
export function treeSeason(profile,tree,phase){
 const s=profile.species.find(s=>s.treeId===tree.treeId);
 if(!s)throw RangeError("Tree is not part of profile");
 num(phase,0,1,"year phase");
 return sampleFoliagePhenology(s.phenology,phase,((tree.phenologyOffsetDays/365)%1+1)%1);
}
