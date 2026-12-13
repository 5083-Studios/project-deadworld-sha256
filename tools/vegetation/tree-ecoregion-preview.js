import {createTreeEcoregionCatalog,validateTreeEcoregion,generateTreePatch,woodlandAt,treeSeason} from "../../src/world-data/tree-ecoregions.js";
import {getTreePreset,generatePresetTree,sampleTreePreset,treePresets} from "../../src/rendering/trees/presets.js";
import {buildTreeSkeletonLod} from "../../src/rendering/trees/skeleton.js";
import {buildOptimizedTreeFoliageLod,bakeFoliageCluster} from "../../src/rendering/trees/foliage-clusters.js";
import {sampleFoliageMaterial} from "../../src/rendering/trees/foliage-material.js";
const $=id=>document.getElementById(id),clone=o=>JSON.parse(JSON.stringify(o));
const colors=["#c6d266","#77a762","#d9bb71","#3b8367","#b4b965","#598f9f","#d19b66","#a996c7"];
const map=$("map"),ctx=map.getContext("2d"),canvas=$("scene"),gl=canvas.getContext("webgl2",{antialias:true});
const MAX_3D=600,VIEW=100;
let catalog,profile,trees=[],extent=200,seed=42,center=[0,0],eye=[0,0],yaw=0,pitch=0,orbit=false,zoom=1,program,uniforms,batches=[],drag=null,stats="",fallbackTexture=null;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const error=e=>{$("error").textContent=e?.message??String(e);};
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(msg);}return s;}
function initGL(){
 if(!gl)return;
 program=gl.createProgram();
 const vs=shader(gl.VERTEX_SHADER,`#version 300 es
 layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 uv;
 layout(location=3) in mat4 model;layout(location=7) in vec3 tint;
 uniform mat4 vp;out vec2 tex;out vec3 color;out float shade;
 void main(){vec4 world=model*vec4(p,1.);gl_Position=vp*world;tex=uv;color=tint;vec3 normal=normalize(mat3(model)*n);shade=.53+.47*abs(dot(normal,normalize(vec3(.4,.8,.3))));}`);
 const fs=shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;in vec2 tex;in vec3 color;in float shade;uniform bool cards;uniform sampler2D atlas;out vec4 outColor;
 void main(){float s=shade;if(cards){vec2 a=texture(atlas,tex).rg;if(a.g<.35)discard;s=.65+.35*a.r;}outColor=vec4(color*s,1.);}`);
 gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 uniforms=Object.fromEntries(["vp","cards","atlas"].map(k=>[k,gl.getUniformLocation(program,k)]));
 fallbackTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,fallbackTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,1,1,0,gl.RG,gl.UNSIGNED_BYTE,new Uint8Array([255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.enable(gl.DEPTH_TEST);gl.clearColor(.68,.79,.87,1);
}
function release(){if(!gl)return;for(const b of batches){for(const buffer of b.buffers)gl.deleteBuffer(buffer);gl.deleteVertexArray(b.vao);if(b.texture)gl.deleteTexture(b.texture);}batches=[];}
function matrix(t){const c=Math.cos(t.rotation),s=Math.sin(t.rotation);return [c,0,-s,0,0,1,0,0,s,0,c,0,t.x,0,t.z,1];}
function mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;}
function upload(g,instances,atlas=null){
 if(!instances.length)return;
 const b={vao:gl.createVertexArray(),buffers:[],texture:null,count:g.indices.length,instances:instances.length/19};
 batches.push(b);gl.bindVertexArray(b.vao);
 const buffer=(target,data)=>{const x=gl.createBuffer();b.buffers.push(x);gl.bindBuffer(target,x);gl.bufferData(target,data,gl.STATIC_DRAW);};
 const attr=(loc,size,data)=>{buffer(gl.ARRAY_BUFFER,data);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0);};
 attr(0,3,g.positions);attr(1,3,g.normals);attr(2,2,g.uvs);buffer(gl.ELEMENT_ARRAY_BUFFER,g.indices);
 buffer(gl.ARRAY_BUFFER,new Float32Array(instances));
 for(let k=0;k<4;k++){gl.enableVertexAttribArray(3+k);gl.vertexAttribPointer(3+k,4,gl.FLOAT,false,76,16*k);gl.vertexAttribDivisor(3+k,1);}
 gl.enableVertexAttribArray(7);gl.vertexAttribPointer(7,3,gl.FLOAT,false,76,64);gl.vertexAttribDivisor(7,1);
 if(atlas){
  const a=bakeFoliageCluster(atlas),rg=new Uint8Array(a.width*a.height*2);
  for(let i=0;i<rg.length;i+=2){rg[i]=a.pixels[i*2];rg[i+1]=a.pixels[i*2+3];}
  b.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,b.texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,a.width,a.height,0,gl.RG,gl.UNSIGNED_BYTE,rg);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,4);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.generateMipmap(gl.TEXTURE_2D);
 }
 gl.bindVertexArray(null);
}
function drawMap(){
 const w=map.width,s=w/extent,origin=-extent/2,phase=Number($("phase").value);
 for(let y=0;y<w;y+=8)for(let x=0;x<w;x+=8){ctx.fillStyle=woodlandAt(profile,seed,origin+(x+4)/s,origin+(y+4)/s)?"#607a4d":"#b7b58b";ctx.fillRect(x,y,8,8);}
 for(const t of trees){const i=profile.species.findIndex(s=>s.treeId===t.treeId),season=treeSeason(profile,t,phase);
  ctx.fillStyle=season.coverage<.15?"#746357":season.senescence>.5?"#cb8b48":colors[i%colors.length];ctx.beginPath();ctx.arc((t.x-origin)*s,(t.z-origin)*s,clamp(s*.8,1.1,4),0,2*Math.PI);ctx.fill();}
 ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.strokeRect((center[0]-VIEW/2-origin)*s,(center[1]-VIEW/2-origin)*s,VIEW*s,VIEW*s);
 ctx.fillStyle="#fff";ctx.beginPath();ctx.arc((eye[0]-origin)*s,(eye[1]-origin)*s,4,0,Math.PI*2);ctx.fill();
}
// Choose representative small/medium/large forms from existing preset ranges.
// These are morphology classes, not biological age.
const variantSeeds=new Map();
function variantSeed(id,sizeClass){
 if(!variantSeeds.has(id)){
  const range=getTreePreset(id).skeleton.ranges.heightMeters,targets=[.15,.5,.85].map(q=>range[0]+q*(range[1]-range[0]));
  const best=targets.map(()=>({error:Infinity,seed:0}));
  for(let i=0;i<64;i++){const seed=(314159+i*9973)>>>0,h=sampleTreePreset(id,seed).skeletonOptions.heightMeters;
   targets.forEach((target,k)=>{const error=Math.abs(h-target);if(error<best[k].error)best[k]={error,seed};});
  }
  variantSeeds.set(id,best.map(x=>x.seed));
 }
 return variantSeeds.get(id)[sizeClass];
}
function rebuild3D(){
 if(!gl||!program){$("status").textContent=stats+"\nWebGL 2 unavailable — overhead remains usable.";return;}
 release();const phase=Number($("phase").value);
 const local=generateTreePatch(profile,seed,{x:center[0]-VIEW/2,z:center[1]-VIEW/2,width:VIEW,depth:VIEW});
 const visible=[...local].sort((a,b)=>a.seed-b.seed).slice(0,MAX_3D),groups=new Map();
 for(const t of visible){const k=t.treeId+":"+t.sizeClass;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t);}
 const identity=matrix({rotation:0,x:0,z:0}),r=VIEW*.75,x=center[0],z=center[1];
 upload({positions:new Float32Array([x-r,0,z-r,x+r,0,z-r,x+r,0,z+r,x-r,0,z+r]),normals:new Float32Array([0,1,0,0,1,0,0,1,0,0,1,0]),uvs:new Float32Array(8),indices:new Uint32Array([0,2,1,0,3,2])},[...identity,.43,.49,.30]);
 for(const [key,items] of groups){
  const variant=items[0].sizeClass,model=generatePresetTree(items[0].treeId,variantSeed(items[0].treeId,variant));
  const sk=buildTreeSkeletonLod(model.skeleton,"low"),fol=buildOptimizedTreeFoliageLod(model.foliage,"low"),trunks=[];
  for(const t of items)trunks.push(...matrix(t),...model.bark.fallback.map((v,i)=>v*model.bark.tint[i]));
  upload(sk,trunks);
  for(const b of fol.batches){
   const instances=[];
   for(const t of items){
    const season=treeSeason(profile,t,phase);if(season.growth<=0||season.coverage<=0)continue;
    const color=sampleFoliageMaterial(model.config.foliageMaterial,season,model.config.materialOptions).color,m=matrix(t);
    for(let i=0;i<b.instanceCount;i++){
     const h=(Math.imul((t.seed^b.instanceIds[i])>>>0,0x9e3779b1)>>>0)/4294967296;
     if(h>=season.coverage)continue;
     const shoot=b.matrices.slice(i*16,i*16+16);for(let j=0;j<12;j++)shoot[j]*=season.growth;
     instances.push(...mul(m,shoot),...color);
    }
   }
   upload(b.geometry,instances,b.textured?fol.clusterSource:null);
  }
 }
 const triangles=batches.reduce((n,b)=>n+b.count/3*b.instances,0);
 $("status").textContent=stats+"\n3D window: "+visible.length+" / "+local.length+" trees • "+triangles.toLocaleString()+" submitted triangles • "+batches.length+" draw batches"+(local.length>MAX_3D?"\n3D preview capped at 600 trees (overhead is uncapped).":"");
 drawScene();
}
const norm=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
function view(eye,target){const f=norm(target.map((v,i)=>v-eye[i])),s=norm(cross(f,[0,1,0])),u=cross(s,f);return [s[0],u[0],-f[0],0,s[1],u[1],-f[1],0,s[2],u[2],-f[2],0,-dot(s,eye),-dot(u,eye),dot(f,eye),1];}
function drawScene(){
 if(!gl||!program)return;
 const w=Math.max(1,Math.min(1600,Math.round(canvas.clientWidth*devicePixelRatio))),h=Math.max(1,Math.min(1000,Math.round(canvas.clientHeight*devicePixelRatio)));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
 let pos,target;
 if(orbit){const d=80*zoom,a=clamp(.65+pitch,.2,1.4);pos=[center[0]+Math.sin(yaw)*d*Math.cos(a),d*Math.sin(a)+10,center[1]+Math.cos(yaw)*d*Math.cos(a)];target=[center[0],8,center[1]];}
 else{pos=[eye[0],1.75,eye[1]];target=[eye[0]+Math.sin(yaw)*Math.cos(pitch),1.75+Math.sin(pitch),eye[1]-Math.cos(yaw)*Math.cos(pitch)];}
 const f=1/Math.tan(Math.PI/6),n=.1,far=350,proj=[f/(w/h),0,0,0,0,f,0,0,0,0,(far+n)/(n-far),-1,0,0,2*far*n/(n-far),0];
 gl.uniformMatrix4fv(uniforms.vp,false,mul(proj,view(pos,target)));gl.uniform1i(uniforms.atlas,0);
 for(const b of batches){gl.bindVertexArray(b.vao);gl.uniform1i(uniforms.cards,b.texture?1:0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,b.texture||fallbackTexture);gl.drawElementsInstanced(gl.TRIANGLES,b.count,gl.UNSIGNED_INT,0,b.instances);}
 gl.bindVertexArray(null);
}
const fields=[["wood","patchesPerKm2","Patch centres / km²",0,100,1],["wood","radiusMinMeters","Minimum patch radius (m)",5,250,5],["wood","radiusMaxMeters","Maximum patch radius (m)",5,250,5],["wood","outsideDensityFraction","Outside-patch density fraction",0,1,.01],["stand","treesPerHectare","Candidate trees / ha inside patches",0,2500,25],["stand","clumping","Regional clumping",0,1,.05],["stand","clumpScaleMeters","Regional clump scale (m)",4,100,1],["stand","minSeparationMeters","Minimum trunk separation (m)",0,12,.25]];
function controls(){
 for(const id of ["wood","stand","species","legend"])$(id).replaceChildren();
 for(const [group,key,label,min,max,step] of fields){
  const target=group==="wood"?profile.woodland:profile,el=document.createElement("label"),input=document.createElement("input"),out=document.createElement("output");
  input.type="range";input.min=min;input.max=max;input.step=step;input.value=target[key];out.textContent=input.value;el.append(label+" — ",out,input);
  input.oninput=()=>{out.textContent=input.value;};input.onchange=()=>{const p=clone(profile),t=group==="wood"?p.woodland:p;t[key]=Number(input.value);
   if(group==="wood"&&key==="radiusMinMeters")t.radiusMaxMeters=Math.max(t.radiusMaxMeters,t.radiusMinMeters);
   if(group==="wood"&&key==="radiusMaxMeters")t.radiusMinMeters=Math.min(t.radiusMinMeters,t.radiusMaxMeters);
   applyProfile(p);};$(group).append(el);
 }
 profile.species.forEach((s,i)=>{
  const name=getTreePreset(s.treeId).species[0].commonNames[0],row=document.createElement("details"),summary=document.createElement("summary");summary.textContent=name+" · "+(s.proportion*100).toFixed(1)+"%";row.append(summary);
  for(const [k,label,min,max,step] of [["proportion","Relative weight",0,1,.01],["clumping","Clumping",0,1,.05],["clumpScaleMeters","Clump scale (m)",4,100,1],["minSeparationMeters","Separation (m)",0,12,.25],["phenologyVariationDays","Timing variability ± days",0,90,1]]){
   const l=document.createElement("label"),input=document.createElement("input");input.type="number";input.min=min;input.max=max;input.step=step;input.value=s[k];l.append(label,input);row.append(l);
   input.onchange=()=>{const p=clone(profile);p.species[i][k]=Number(input.value);if(k==="proportion"){const sum=p.species.reduce((n,x)=>n+x.proportion,0);if(sum>0)p.species.forEach(x=>x.proportion/=sum);}applyProfile(p);};
  }
  for(let k=0;k<3;k++){
   const l=document.createElement("label"),input=document.createElement("input");input.type="number";input.min=0;input.max=1;input.step=.05;input.value=s.sizeWeights[k];l.append(["Small","Medium","Large"][k]+" size weight",input);row.append(l);
   input.onchange=()=>{const p=clone(profile),w=p.species[i].sizeWeights;w[k]=Number(input.value);const sum=w.reduce((a,b)=>a+b,0);if(sum>0)p.species[i].sizeWeights=w.map(x=>x/sum);applyProfile(p);};
  }
  const remove=document.createElement("button");remove.textContent="Remove species";remove.onclick=()=>{const p=clone(profile);p.species.splice(i,1);const sum=p.species.reduce((a,x)=>a+x.proportion,0);if(sum>0)p.species.forEach(x=>x.proportion/=sum);else if(p.species.length)p.species.forEach(x=>x.proportion=1/p.species.length);else p.treesPerHectare=0;applyProfile(p);};row.append(remove);
  const textarea=document.createElement("textarea");textarea.setAttribute("aria-label",name+" phenology keyframes");textarea.value=JSON.stringify(s.phenology,null,2);row.append(textarea);
  const button=document.createElement("button");button.textContent="Apply phenology";button.onclick=()=>{try{const p=clone(profile);p.species[i].phenology=JSON.parse(textarea.value);applyProfile(p);}catch(e){error(e);}};row.append(button);$("species").append(row);
  const legend=document.createElement("span"),swatch=document.createElement("i");swatch.style.background=colors[i%colors.length];legend.append(swatch,name);$("legend").append(legend);
 });
 if(profile.ecoId!==0){
  const sel=document.createElement("select");sel.setAttribute("aria-label","Add tree identity");sel.append(new Option("Choose tree to add",""));
  for(const p of treePresets)if(!profile.species.some(s=>s.treeId===p.id))sel.append(new Option(p.species[0].commonNames[0],p.id));
  const add=document.createElement("button");add.textContent="Add species";add.onclick=()=>{if(!sel.value)return;const p=clone(profile);
   const weight=p.species.length?.1:1;p.species.forEach(s=>s.proportion*=1-weight);
   p.species.push({treeId:sel.value,proportion:weight,clumping:0,clumpScaleMeters:25,minSeparationMeters:2,sizeWeights:[.25,.55,.2],phenologyVariationDays:0,phenology:[{phase:0,coverage:1,growth:1,senescence:0}]});applyProfile(p);};
  $("species").append(sel,add);
 }
 $("json").value=JSON.stringify(profile,null,2);
}
function applyProfile(p){try{profile=validateTreeEcoregion(p);controls();regenerate();}catch(e){error(e);controls();}}
function regenerate(){
 try{$("error").textContent="";seed=Number($("seed").value);extent=Number($("extent").value);
 center=center.map(v=>clamp(v,-extent/2+VIEW/2,extent/2-VIEW/2));eye=[...center];
 trees=generateTreePatch(profile,seed,{x:-extent/2,z:-extent/2,width:extent,depth:extent});
 let cover=0,total=0;for(let z=-extent/2+2.5;z<extent/2;z+=5)for(let x=-extent/2+2.5;x<extent/2;x+=5){cover+=Number(woodlandAt(profile,seed,x,z));total++;}
 const ha=extent*extent/10000,inside=trees.filter(t=>t.woodland).length;
 stats=trees.length+" trees in "+ha+" ha • "+(trees.length/ha).toFixed(1)+" realized trees/ha • "+(100*cover/total).toFixed(1)+"% sampled woodland coverage"+(cover?" • "+(inside/(ha*cover/total)).toFixed(1)+" realized trees/wooded ha":"");
 const counts=new Map();for(const t of trees)counts.set(t.treeId,(counts.get(t.treeId)||0)+1);
 for(let i=0;i<profile.species.length;i++){const p=profile.species[i],n=counts.get(p.treeId)||0,legend=$("legend").children[i];if(legend){const swatch=legend.firstChild;legend.replaceChildren(swatch,getTreePreset(p.treeId).species[0].commonNames[0]+" — "+n+" ("+(trees.length?100*n/trees.length:0).toFixed(1)+"%)");}}
 dateLabel();drawMap();rebuild3D();}catch(e){error(e);}
}
function dateLabel(){const date=new Date(Date.UTC(2025,0,1)+Math.min(364,Math.round(Number($("phase").value)*365))*86400000);$("date").textContent=date.toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"});}
function seasonChanged(){dateLabel();drawMap();}
function commitSeason(){try{rebuild3D();}catch(e){error(e);}}
function walk(step){eye=[clamp(eye[0]+Math.sin(yaw)*step,center[0]-VIEW/2,center[0]+VIEW/2),clamp(eye[1]-Math.cos(yaw)*step,center[1]-VIEW/2,center[1]+VIEW/2)];drawMap();drawScene();}
map.onclick=e=>{const b=map.getBoundingClientRect();const size=Math.min(b.width,b.height);center=[(e.clientX-b.left-(b.width-size)/2)/size*extent-extent/2,(e.clientY-b.top-(b.height-size)/2)/size*extent-extent/2];regenerate();};
$("mode").onclick=()=>{orbit=!orbit;pitch=0;$("mode").textContent=orbit?"Switch to ground level":"Switch to overhead orbit";drawScene();};
$("left").onclick=()=>{yaw-=.25;drawScene();};$("right").onclick=()=>{yaw+=.25;drawScene();};$("forward").onclick=()=>walk(3);$("back").onclick=()=>walk(-3);
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);};canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;};canvas.onpointermove=e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.007;pitch=clamp(pitch+(drag[1]-e.clientY)*.005,-1.1,1.1);drag=[e.clientX,e.clientY];drawScene();};
canvas.addEventListener("wheel",e=>{e.preventDefault();if(orbit){zoom=clamp(zoom*Math.exp(e.deltaY*.001),.4,3);drawScene();}else walk(-Math.sign(e.deltaY)*3);},{passive:false});
$("phase").oninput=seasonChanged;$("phase").onchange=commitSeason;$("regen").onclick=regenerate;$("seed").onchange=regenerate;$("extent").onchange=regenerate;
$("reset").onclick=$("eco").onchange=()=>{profile=catalog.profileFor(Number($("eco").value));center=[0,0];controls();regenerate();};
$("apply").onclick=()=>{try{applyProfile(JSON.parse($("json").value));}catch(e){error(e);}};
$("export").onclick=()=>{const a=document.createElement("a"),url=URL.createObjectURL(new Blob([JSON.stringify(profile,null,2)+"\n"],{type:"application/json"}));a.href=url;a.download="tree-ecoregion-"+profile.ecoId+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener("resize",drawScene);window.addEventListener("pagehide",e=>{if(!e.persisted){release();if(program)gl.deleteProgram(program);if(fallbackTexture)gl.deleteTexture(fallbackTexture);}});
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();program=null;error("WebGL context lost; reload to restore 3D.");});
try{
 try{initGL();}catch(e){program=null;error(e);}
 const response=await fetch("../../assets/vegetation/tree-ecoregions.json");if(!response.ok)throw Error("Tree ecosystem catalog unavailable");
 const data=await response.text();if(data.length>4*1024*1024)throw Error("Tree ecosystem catalog exceeds preview limit");catalog=createTreeEcoregionCatalog(JSON.parse(data));
 for(const p of catalog.profiles)$("eco").append(new Option(p.name,p.ecoId));$("eco").value="334";$("reset").onclick();
}catch(e){error(e);}
