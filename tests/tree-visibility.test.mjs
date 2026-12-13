import assert from 'node:assert/strict';
import {treeGraphicsKeeps,treeGraphicsCoverage,TREE_DITHER_LEVELS,treeLodAtDistance,DEFAULT_TREE_GRAPHICS} from '../src/rendering/tree-graphics.js';
import {selectGroundedTrees,planTreeModels,MAX_TREE_MODELS,MAX_TREE_DRAW_GROUPS,TREE_INSTANCE_FLOATS} from '../src/rendering/tree-visibility.js';
const settings={...DEFAULT_TREE_GRAPHICS,quality:'high',densityPercent:100,thinningPercent:95,detailMeters:5,mediumMeters:15};
const row=(id,x,seed=42,treeId='oak')=>({id,seed,treeId,sizeClass:0,values:[x,0,0,1,0,1,1,0]});
const rows=[row('near',12),row('far',30,43,'birch')];
const select=(x,prev=new Map(),s=settings)=>selectGroundedTrees(rows,{x,y:0},[1,0,0,1],s,prev,600);
for(const thinningPercent of [0,95])for(let seed=0;seed<2000;seed++){
 const s={...settings,thinningPercent};
 assert.equal(treeGraphicsKeeps(seed,1,s),treeGraphicsKeeps(seed,29,s));
}
for(const thinningPercent of [0,95]){
 const s={...settings,thinningPercent};
 for(const x of [0,11.9,12.1,11.9,0])assert.ok(select(x,new Map(),s).some(t=>t.id==='near'));
}
assert.equal(treeLodAtDistance(5.5,settings,'detailed'),'detailed');
assert.equal(treeLodAtDistance(6.1,settings,'detailed'),'medium');
assert.equal(treeLodAtDistance(15.5,settings,'medium'),'medium');
assert.equal(treeLodAtDistance(16.1,settings,'medium'),'low');
const ready=new Map([['birch:0:low',{}]]);
const near=select(9);
let p=planTreeModels(near,ready,new Map());
assert.equal(p.request.key,'oak:0:low');
ready.set(p.request.key,{});
p=planTreeModels(near,ready,p.assignments);
assert.equal(p.assignments.get('near'),'oak:0:low');
assert.equal(p.request.key,'oak:0:detailed');
ready.set(p.request.key,{});
p=planTreeModels(near,ready,p.assignments);
assert.equal(p.assignments.get('near'),'oak:0:detailed');
const retreat=select(-5);
p=planTreeModels(retreat,ready,p.assignments);
assert.equal(p.assignments.get('near'),'oak:0:low');
assert.equal(p.groups.get('oak:0:low').values.length,TREE_INSTANCE_FLOATS);
assert.ok(p.groups.size<=MAX_TREE_DRAW_GROUPS);
assert.equal(MAX_TREE_DRAW_GROUPS+1,MAX_TREE_MODELS);
const medium=select(2);
ready.delete('oak:0:low');
p=planTreeModels(medium,ready,new Map([['near','oak:0:detailed']]));
assert.equal(p.assignments.get('near'),'oak:0:detailed');
assert.equal(p.request.key,'oak:0:medium');
ready.set(p.request.key,{});
p=planTreeModels(medium,ready,p.assignments);
assert.equal(p.assignments.get('near'),'oak:0:medium');
const saturated=Array.from({length:60},(_,i)=>({...row('t'+i,i,i,'species'+i),distanceMeters:i,lod:'low'}));
const saturatedReady=new Map(saturated.slice(1).map(t=>[t.treeId+':0:low',{}]));
p=planTreeModels(saturated,saturatedReady,new Map());
assert.equal(p.request.key,'species0:0:low');
assert.equal(p.groups.size,MAX_TREE_DRAW_GROUPS);
saturatedReady.set(p.request.key,{});
p=planTreeModels(saturated,saturatedReady,p.assignments);
assert.equal(p.assignments.get('t0'),'species0:0:low');
assert.equal(p.groups.size,MAX_TREE_DRAW_GROUPS);
assert.equal(p.assignments.size,MAX_TREE_DRAW_GROUPS);
console.log('Tree visibility: stable interior, LOD hysteresis, cold priority, fallback and capacity checks passed');

 // Old binary reference: exact density and outer-range retention must agree.
function binary(seed,d,s){
 if(s.quality==='off'||!s.densityPercent)return false;
 let h=Math.imul((seed^0x51ed270b)>>>0,0x7feb352d);
 h=Math.imul(h^(h>>>15),0x846ca68b);
 const rank=((h^(h>>>16))>>>0)/4294967296;
 const t=Math.max(0,Math.min(1,(d/s.distanceMeters-.75)/.25));
 return rank<s.densityPercent/100*(1-s.thinningPercent/100*t*t);
}
let fades=0,extra=0,oldCount=0,newCount=0;
for(const distanceMeters of [10,20,40,80])for(const thinningPercent of [0,5,50,95])for(const densityPercent of [0,25,60,100]){
 const s={...settings,distanceMeters,thinningPercent,densityPercent};
 for(let seed=0;seed<250;seed++){
  let prev=1;
  for(let i=0;i<=80;i++){
   const d=distanceMeters*i/80,c=treeGraphicsCoverage(seed,d,s);
   assert.ok(c>=0&&c<=prev&&Number.isInteger(c*TREE_DITHER_LEVELS));
   assert.equal(c,treeGraphicsCoverage(seed,d,s)); // approach/retreat deterministic
   if(!thinningPercent||i<=60||i===80)assert.equal(c,Number(binary(seed,d,s)));
   if(c>0&&c<1){fades++;assert.ok(i>60&&i<80);}
   prev=c;
   if(distanceMeters===40&&thinningPercent===50&&densityPercent===60){
    const old=binary(seed,d,s);oldCount+=Number(old);newCount+=Number(c>0);extra+=Number(c>0&&!old);
   }
  }
 }
}
assert.ok(fades>0&&extra>0);
// Verify the exact dither permutation used by the shader has 64 unique ranks.
const ranks=new Set();
for(let z=0;z<4;z++)for(let y=0;y<4;y++)for(let x=0;x<4;x++)ranks.add(((x+4*y+16*z)*13)%TREE_DITHER_LEVELS);
assert.equal(ranks.size,TREE_DITHER_LEVELS);
for(let n=0;n<=TREE_DITHER_LEVELS;n++)assert.equal([...ranks].filter(k=>(k+.5)/TREE_DITHER_LEVELS<n/TREE_DITHER_LEVELS).length,n);
// One actual instance follows its own fade monotonically and drops out
// of the draw list at zero. Previous assignment never changes coverage.
const fadeSeed=Array.from({length:1000},(_,i)=>i).find(i=>treeGraphicsCoverage(i,35,settings)>0&&treeGraphicsCoverage(i,35,settings)<1);
assert.ok(Number.isInteger(fadeSeed));
const fadeRows=[row('fade',0,fadeSeed)];
const fadeReady=new Map([['oak:0:low',{}]]);
let last=1,forward=[];
for(let d=30;d<=40;d+=.125){
 const sel=selectGroundedTrees(fadeRows,{x:d,y:0},[1,0,0,1],settings,new Map(),600);
 const plan=planTreeModels(sel,fadeReady,new Map());
 const c=plan.groups.get('oak:0:low')?.values.at(-1)??0;
 assert.ok(c<=last);assert.equal(c,treeGraphicsCoverage(fadeSeed,d,settings));last=c;forward.push(c);
}
assert.equal(last,0);
for(let d=40,i=forward.length-1;d>=30;d-=.125,i--){
 const sel=selectGroundedTrees(fadeRows,{x:d,y:0},[1,0,0,1],settings,new Map(),600);
 assert.equal(sel[0]?.visibilityCoverage??0,forward[i]);
}
console.log('Progressive thinning: monotonic, reversible, zero-thinning and endpoint parity, 64-cell mask, zero-coverage exclusion',{fades,oldCount,newCount,extra});
