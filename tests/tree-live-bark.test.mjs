import assert from 'node:assert/strict';
import {createLiveBarkCache,liveBarkUV,MAX_LIVE_BARK_MATERIALS} from '../src/rendering/trees/live-bark-cache.js';
import {barkMaterials,barkTextureDimensions} from '../src/rendering/trees/bark-material.js';
import {buildLiveTreeModel} from '../src/rendering/tree-renderer.js';
const images=[],deleted=[],uploads=[],state=new Map();let objects=0,error=0;
const gl=new Proxy({}, {get(_,k){
 if(k==='getParameter')return p=>state.get(p)??0;
 if(k==='activeTexture')return v=>state.set('ACTIVE_TEXTURE',v);
 if(k==='pixelStorei')return (p,v)=>state.set(p,v);
 if(k==='bindTexture')return (_,v)=>state.set('TEXTURE_BINDING_2D',v);
 if(k==='createTexture')return ()=>++objects;
 if(k==='deleteTexture')return t=>deleted.push(t);
 if(k==='texImage2D')return (...args)=>uploads.push(args);
 if(k==='getError')return ()=>{const e=error;error=0;return e;};
 if(k==='NO_ERROR')return 0;
 if(k.toUpperCase()===k)return k;
 return ()=>{};
}});
const cache=createLiveBarkCache(gl,{imageFactory:()=>{const image={removeAttribute(){this.cancelled=true;}};images.push(image);return image;},warn:()=>{}});
cache.ensure('fine-scaly');cache.ensure('fine-scaly');cache.ensure('fine-scaly',true);cache.ensure('fine-scaly',true);
assert.equal(images.length,2);
assert.ok(images[0].src.endsWith('/assets/trees/bark/fine-scaly/albedo.png'));
assert.ok(images[1].src.endsWith('/assets/trees/bark/fine-scaly/normal.png'));
for(let i=0;i<2;i++){[images[i].naturalWidth,images[i].naturalHeight]=barkTextureDimensions[i?'normal':'albedo'];images[i].onload();}
assert.equal(uploads.length,0);cache.prepare();assert.equal(uploads.length,1);assert.ok(cache.textures('fine-scaly').albedo);assert.equal(cache.textures('fine-scaly').normal,null);
cache.prepare();assert.equal(uploads.length,2);assert.ok(cache.textures('fine-scaly').normal);
cache.prepare();assert.equal(uploads.length,2);
cache.ensure('white-papery');images[2].onerror();cache.prepare();assert.equal(cache.textures('white-papery').albedo,null);
cache.ensure('white-papery');assert.equal(images.length,3);
cache.ensure('smooth-grey');[images[3].naturalWidth,images[3].naturalHeight]=barkTextureDimensions.albedo;images[3].onload();error=1;cache.prepare();assert.equal(cache.textures('smooth-grey').albedo,null);assert.equal(deleted.length,1);
for(const id of Object.keys(barkMaterials))cache.ensure(id,true);
assert.ok(images.length<=MAX_LIVE_BARK_MATERIALS*2);
const pending=images.find(i=>i.onload),late=pending.onload;cache.dispose();assert.equal(deleted.length,3);assert.equal(pending.onload,null);assert.equal(pending.cancelled,true);late();cache.prepare();assert.equal(uploads.length,3);
const bark={horizontalScale:1.7,verticalScale:2,offset:[.2,.3]};
const a=liveBarkUV(0,0,3,bark),b=liveBarkUV(1,1,3,bark);
assert.ok(Math.abs(b[0]-a[0]-5)<1e-9);assert.ok(Math.abs(b[1]-a[1]-4)<1e-9);
for(const lod of ['low','medium','detailed']){
 const m=buildLiveTreeModel('acer-saccharum',1,lod);assert.ok(Object.hasOwn(barkMaterials,m.barkId));assert.equal(m.barkTint.length,3);
 let wood=0,repeat=0;
 for(const c of m.chunks)for(let i=0;i<c.vertices.length;i+=12)if(c.vertices[i+11]<0){wood++;if(c.vertices[i+7]>1)repeat++;}
 assert.ok(wood>0&&repeat>0);
}
console.log('Live bark cache, texture upload staging, cleanup, fallback and metric UV regression passed');

// Travelling to another region must reclaim textures and cancel late decodes.
const travel=createLiveBarkCache(gl,{imageFactory:()=>{const image={removeAttribute(){this.cancelled=true;}};images.push(image);return image;},warn:()=>{}});
travel.ensure('fine-scaly');const oldImage=images.at(-1),callback=oldImage.onload;
travel.retain(['smooth-grey']);assert.equal(oldImage.cancelled,true);callback();
travel.ensure('smooth-grey');const replacement=images.at(-1);[replacement.naturalWidth,replacement.naturalHeight]=barkTextureDimensions.albedo;replacement.onload();travel.prepare();assert.ok(travel.textures('smooth-grey').albedo);assert.equal(travel.textures('fine-scaly').albedo,null);travel.dispose();
