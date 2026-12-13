// Explicit game-start loading; runtime owns cancellation and lifetime.
import {loadLocalEcosystemAtlas} from './ecosystem-local.js';
import {createGrassCatalog} from '../rendering/grass-generator.js';
import {createTreeEcoregionCatalog} from './tree-ecoregions.js';
const TREES=new URL('../../assets/vegetation/tree-ecoregions.json',import.meta.url);
const ROOT=new URL('../../assets/vegetation/grass-ecoregions.json',import.meta.url);
// Bounded local catalog read; accommodates all ECO1 recipes and future expansion.
const LIMIT=4*1024*1024;
async function readCatalog(url,label,signal,fetcher){
  const response=await fetcher(url,{signal});
  if(!response.ok||!response.body)throw Error(label+' catalog unavailable');
  const reader=response.body.getReader(),bytes=new Uint8Array(LIMIT);let n=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;
      if(n+value.length>LIMIT)throw Error(label+' catalog too large');
      bytes.set(value,n);n+=value.length;}
  }finally{await reader.cancel();reader.releaseLock();}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));
}
export async function loadLocalVegetation({signal,fetcher=globalThis.fetch,subtle=globalThis.crypto?.subtle}={}){
  const atlas=await loadLocalEcosystemAtlas({signal,fetcher,subtle});
  const catalog=createGrassCatalog(await readCatalog(ROOT,'Grass',signal,fetcher));
  let treeCatalog=null;
  try{treeCatalog=createTreeEcoregionCatalog(await readCatalog(TREES,'Tree',signal,fetcher));}
  catch(error){if(!signal?.aborted)console.warn('Tree catalog unavailable; grass retained:',error);}
  if(signal?.aborted)throw Error('Vegetation loading aborted');
  return Object.freeze({atlas,catalog,treeCatalog});
}
