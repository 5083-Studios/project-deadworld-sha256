// Offline-only bark archive processing. No runtime imports or network requests.
// Codecs are injected by the caller (pako 2.1.0, UPNG.js, jpeg-js).
// The Python importer is the standard local CLI; this helper permits byte-based
// imports in environments with a GitHub blob API but no filesystem access.
const names = {
 "smooth-grey":"Bark004_1K-PNG.zip","smooth-tropical":"fever_tree_bark_1k.zip",
 "smooth-lenticellate":"sakura_bark_1k.zip","fine-vertical-fissures":"bark_willow_02_1k.zip",
 "deep-vertical-fissures":"tree_bark_03_1k.zip","interlocking-ridges":"bark_brown_02_1k.zip",
 "fine-scaly":"Bark014_1K-PNG.zip","large-scaly-plates":"pine_bark_1k.zip",
 "reddish-fibrous":"metasequoia_bark_1k.zip","grey-fibrous":"bark_willow_1k.zip",
 "white-papery":"birch_bark_1k_png.zip","reddish-papery":"eucalyptus_bark_1k.zip",
 "mottled-exfoliating":"bark_platanus_1k.zip","thick-corky":"cork_bark_1k_png.zip",
 "dark-irregular-cracked":"Bark006_1K-PNG.zip","ringed-palm":"palm_tree_bark_1k.zip",
 "rough-fibrous-palm":"palm_bark_1k.zip","green-succulent-epidermis":"cactus.zip"
};
export const barkArchives=Object.freeze(names);
const limit=80*1024*1024;
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i;});
function crc32(b){let c=0xffffffff;for(const v of b)c=(c>>>8)^crcTable[(c^v)&255];return (c^0xffffffff)>>>0;}
function sha256(bytes){
 const K=Uint32Array.from([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
 const H=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
 const data=new Uint8Array(Math.ceil((bytes.length+9)/64)*64);data.set(bytes);data[bytes.length]=128;
 const view=new DataView(data.buffer);view.setUint32(data.length-8,Math.floor(bytes.length/0x20000000));view.setUint32(data.length-4,(bytes.length*8)>>>0);
 const w=new Uint32Array(64),rr=(x,n)=>(x>>>n)|(x<<(32-n));
 for(let off=0;off<data.length;off+=64){
  for(let i=0;i<16;i++)w[i]=view.getUint32(off+i*4);
  for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2];w[i]=w[i-16]+(rr(a,7)^rr(a,18)^(a>>>3))+w[i-7]+(rr(b,17)^rr(b,19)^(b>>>10));}
  let [a,b,c,d,e,f,g,h]=H;
  for(let i=0;i<64;i++){const t1=(h+(rr(e,6)^rr(e,11)^rr(e,25))+((e&f)^(~e&g))+K[i]+w[i])|0,t2=((rr(a,2)^rr(a,13)^rr(a,22))+((a&b)^(a&c)^(b&c)))|0;h=g;g=f;f=e;e=(d+t1)|0;d=c;c=b;b=a;a=(t1+t2)|0;}
  const q=[a,b,c,d,e,f,g,h];for(let i=0;i<8;i++)H[i]+=q[i];
 }
 return Array.from(H,x=>x.toString(16).padStart(8,"0")).join("");
}
function zipEntries(b,pako){
 if(b.length>limit)throw Error("archive exceeds limit");
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 let end=b.length-22;
 for(;end>=Math.max(0,b.length-65557);end--)if(v.getUint32(end,true)===0x06054b50&&end+22+v.getUint16(end+20,true)===b.length)break;
 if(end<0||v.getUint32(end,true)!==0x06054b50)throw Error("ZIP end missing");
 if(v.getUint16(end+4,true)||v.getUint16(end+6,true))throw Error("multi-disk ZIP unsupported");
 const n=v.getUint16(end+10,true);if(n>128)throw Error("too many members");
 let p=v.getUint32(end+16,true);const entries=[];
 for(let k=0;k<n;k++){
  if(v.getUint32(p,true)!==0x02014b50)throw Error("invalid ZIP directory");
  const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),crc=v.getUint32(p+16,true),packed=v.getUint32(p+20,true),size=v.getUint32(p+24,true),len=v.getUint16(p+28,true),local=v.getUint32(p+42,true);
  const name=String.fromCharCode(...b.subarray(p+46,p+46+len));
  p+=46+len+v.getUint16(p+30,true)+v.getUint16(p+32,true);
  entries.push({name,size,read(){
   if(flags&1||size>limit||packed>limit||v.getUint32(local,true)!==0x04034b50)throw Error("invalid member "+name);
   const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true);
   const raw=b.subarray(start,start+packed);
   const data=method===0?raw.slice():method===8?pako.inflateRaw(raw):null;
   if(!data||data.length!==size||crc32(data)!==crc)throw Error("member CRC/size mismatch: "+name);
   return data;
  }});
 }
 return entries;
}
function readImage(data,codecs){
 if(data[0]===137&&data[1]===80){
  const v=new DataView(data.buffer,data.byteOffset,data.byteLength),w=v.getUint32(16),h=v.getUint32(20);
  if(w<1||h<1||w*h>32*1024*1024)throw Error("PNG dimensions");
  const img=codecs.png.decode(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
  return {width:img.width,height:img.height,data:new Uint8Array(codecs.png.toRGBA8(img)[0])};
 }
 if(data[0]===255&&data[1]===216)return codecs.jpeg(data,{useTArray:true,formatAsRGBA:true,maxResolutionInMP:32,maxMemoryUsageInMB:128});
 throw Error("unsupported image");
}
const clamp=x=>Math.max(0,Math.min(255,Math.round(x)));
function prepare(bytes,kind,codecs){
 const img=readImage(bytes,codecs),w=kind==="albedo"?512:256,h=512;
 const out=new Uint8Array(w*h*3);
 // Weighted area downsampling, linear light for albedo and vector averaging for normals.
 const sw=img.width,sh=img.height,stepX=sw/w,stepY=sh/h;
 if(sw<w||sh<h)throw Error("source below output resolution");
 const lut=Float64Array.from({length:256},(_,i)=>{let x=i/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const x0=x*stepX,x1=(x+1)*stepX,y0=y*stepY,y1=(y+1)*stepY;
  let r=0,g=0,b=0,sum=0;
  for(let sy=Math.floor(y0);sy<Math.min(sh,Math.ceil(y1));sy++)for(let sx=Math.floor(x0);sx<Math.min(sw,Math.ceil(x1));sx++){
   const weight=(Math.min(x1,sx+1)-Math.max(x0,sx))*(Math.min(y1,sy+1)-Math.max(y0,sy));
   const i=(sy*sw+sx)*4,d=img.data;
   if(kind==="albedo"){r+=lut[d[i]]*weight;g+=lut[d[i+1]]*weight;b+=lut[d[i+2]]*weight;}
   else {r+=(d[i]/127.5-1)*weight;g+=(d[i+1]/127.5-1)*weight;b+=(d[i+2]/127.5-1)*weight;}
   sum+=weight;
  }
  const i=(y*w+x)*3;
  if(kind==="albedo"){
   const enc=v=>{v/=sum;return clamp(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));};
   out[i]=enc(r);out[i+1]=enc(g);out[i+2]=enc(b);
  }else{
   b=Math.max(0,b);const l=Math.hypot(r,g,b);
   out[i]=l<1e-8?128:clamp((r/l+1)*127.5);out[i+1]=l<1e-8?128:clamp((g/l+1)*127.5);out[i+2]=l<1e-8?255:clamp((b/l+1)*127.5);
  }
 }
 const encoded=new Uint8Array(codecs.png.encodeLL([out.buffer],w,h,3,0,8,[],kind==="albedo"?{sRGB:0}:{}));
 const check=readImage(encoded,codecs);
 if(check.width!==w||check.height!==h)throw Error("output dimensions");
 for(let i=0,j=0;i<out.length;i+=3,j+=4)if(out[i]!==check.data[j]||out[i+1]!==check.data[j+1]||out[i+2]!==check.data[j+2])throw Error("lossless round-trip mismatch");
 return {bytes:encoded,sourceDimensions:[sw,sh]};
}
export function processBarkArchive(id,archive,source,codecs){
 if(!Object.hasOwn(names,id)||source.license!=="CC0-1.0")throw Error("source not approved");
 const entries=zipEntries(archive,codecs.pako);
 const base=n=>n.split("/").pop().toLowerCase();
 const candidates=entries.filter(e=>/\.(png|jpe?g)$/i.test(e.name)&&!e.name.includes("__MACOSX"));
 const choose=(kind)=>{
  const a=candidates.filter(e=>kind==="albedo"?/(?:_color|_diff|_diffuse)(?:_1k)?\.(png|jpe?g)$/.test(base(e.name)):/(?:_normalgl|_nor_gl|_normal_opengl|_normal)(?:_1k)?\.(png|jpe?g)$/.test(base(e.name)));
  if(a.length!==1)throw Error("expected one "+kind+" map, got "+a.map(e=>e.name));
  if(id==="green-succulent-epidermis"&&!a[0].name.includes("/body/"))throw Error("not cactus body");
  return a[0];
 };
 const ae=choose("albedo"),ne=choose("normal"),a=ae.read(),n=ne.read();
 const albedo=prepare(a,"albedo",codecs),normal=prepare(n,"normal",codecs);
 const readme=entries.find(e=>base(e.name)==="readme.txt");
 const metadata={source,downloadUrls:[source.source],archive:names[id],archiveSha256:sha256(archive),archiveMembers:{albedo:ae.name,normal:ne.name},sourceNormal:"GL",originalSha256:{albedo:sha256(a),normal:sha256(n)},sourceDimensions:{albedo:albedo.sourceDimensions,normal:normal.sourceDimensions},processedSha256:{albedo:sha256(albedo.bytes),normal:sha256(normal.bytes)},dimensions:{albedo:[512,512],normal:[256,512]},processing:"RGB PNG area resize in linear light; averaged and normalized GL normal vectors; lossless RGB8 output; no synthesized bark",...(readme?{archiveReadme:String.fromCharCode(...readme.read())}:{})};
 return {albedo:albedo.bytes,normal:normal.bytes,metadata};
}
export function barkArchiveSha256(bytes){return sha256(bytes);}
