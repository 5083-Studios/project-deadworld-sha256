// Live WebGL1 bark cache: one texture per material/kind, not per tree or LOD.
// Image callbacks only publish decoded images; GPU uploads happen in shared prepare.
import {barkMaterials,barkTextureDimensions} from './bark-material.js';
export const MAX_LIVE_BARK_MATERIALS=6; // Retain the pilot's texture memory budget.
export function liveBarkUV(angular,meters,repeats,bark){
 return [angular*Math.max(1,Math.floor(repeats*bark.horizontalScale+.5))+bark.offset[0],meters*2*bark.verticalScale+bark.offset[1]];
}
export function createLiveBarkCache(gl,{imageFactory=typeof Image==='undefined'?null:()=>new Image(),warn=message=>console.warn(message)}={}){
 const materials=new Map();let disposed=false;
 function request(id,kind,entry){
  if(entry[kind]||!imageFactory)return;
  const slot={image:null,decoded:false,texture:null};entry[kind]=slot;
  try{
   const image=imageFactory();slot.image=image;
   image.onload=()=>{
    if(disposed||slot.cancelled)return;
    const [w,h]=barkTextureDimensions[kind];
    if(image.naturalWidth!==w||image.naturalHeight!==h){fail('unexpected dimensions');return;}
    image.onload=image.onerror=null;slot.decoded=true;
   };
   image.onerror=()=>fail('missing or unreadable image');
   function fail(reason){
    image.onload=image.onerror=null;slot.image=null;slot.decoded=false;
    if(!disposed&&!slot.cancelled)warn('Tree bark '+id+'/'+kind+': '+reason+'; using fallback');
   }
   image.src=new URL('../../../assets/trees/bark/'+id+'/'+kind+'.png',import.meta.url).href;
  }catch(e){slot.image=null;warn('Tree bark '+id+'/'+kind+': '+e.message+'; using fallback');}
 }
 function ensure(id,normal=false){
  if(disposed||!Object.hasOwn(barkMaterials,id))return;
  let entry=materials.get(id);
  if(!entry){if(materials.size>=MAX_LIVE_BARK_MATERIALS)return;entry={};materials.set(id,entry);}
  request(id,'albedo',entry);if(normal)request(id,'normal',entry);
 }
 function prepare(){
  if(disposed)return;
  for(const [id,entry] of materials)for(const kind of ['albedo','normal']){
   const slot=entry[kind];if(!slot?.decoded)continue;
   // At most one upload per shared frame, even if all images decode together.
   const image=slot.image;slot.image=null;slot.decoded=false;
   let texture=null;
   const active=gl.getParameter(gl.ACTIVE_TEXTURE),flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL),conversion=gl.getParameter(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL);
   gl.activeTexture(gl.TEXTURE0);const binding=gl.getParameter(gl.TEXTURE_BINDING_2D);
   try{
    texture=gl.createTexture();if(!texture)throw Error('GPU allocation unavailable');
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.generateMipmap(gl.TEXTURE_2D);
    if(gl.isContextLost?.()||gl.getError()!==gl.NO_ERROR)throw Error('GPU upload unavailable');
    slot.texture=texture;
   }catch(e){if(texture)gl.deleteTexture(texture);warn('Tree bark '+id+'/'+kind+': '+e.message+'; using fallback');}
   finally{
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,conversion);
    gl.bindTexture(gl.TEXTURE_2D,binding);gl.activeTexture(active);
   }
   return;
  }
 }
 function textures(id){const e=materials.get(id);return {albedo:e?.albedo?.texture??null,normal:e?.normal?.texture??null};}
 function evict(id){
  const entry=materials.get(id);if(!entry)return;
  for(const slot of Object.values(entry)){
   slot.cancelled=true;
   if(slot.image){slot.image.onload=slot.image.onerror=null;if(!slot.decoded)slot.image.removeAttribute?.('src');slot.image=null;}
   if(slot.texture)gl.deleteTexture(slot.texture);
  }
  materials.delete(id);
 }
 // Only retain materials used by the current nearest-priority model groups.
 // Late image callbacks cannot revive an evicted entry.
 function retain(ids){const keep=new Set(ids);for(const id of materials.keys())if(!keep.has(id))evict(id);}
 function dispose(){disposed=true;retain([]);}
 return {ensure,prepare,textures,retain,dispose};
}
