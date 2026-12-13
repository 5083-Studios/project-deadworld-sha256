// Preview-only cache revision must cover direct and transitive tree modules.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const root=new URL("../",import.meta.url),page=new URL("tools/vegetation/tree-preview.html",root);
const html=readFileSync(page,"utf8"),map=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
const script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
const entries=new Map(Object.entries(map).map(([k,v])=>[new URL(k,page).href,new URL(v,page)]));
const visited=new Set(),revisions=new Set();
function walk(source,parent){
 for(const [,specifier] of source.matchAll(/^import .*? from "([^"]+)";$/gm)){
  const original=new URL(specifier,parent),mapped=entries.get(original.href);
  assert.ok(mapped,"Unversioned tree preview dependency: "+original.href);
  assert.equal(mapped.pathname,original.pathname);
  revisions.add(mapped.searchParams.get("tree-preview"));
  if(visited.has(original.href))continue;
  visited.add(original.href);walk(readFileSync(original,"utf8"),mapped);
 }
}
walk(script,page);
assert.equal(visited.size,entries.size);assert.equal(revisions.size,1);assert.ok([...revisions][0]);
assert.ok(script.includes('if($("family").value==="segmented-succulent"&&$("woodyPads").checked)opt.woodyPadFramework=1;'));
assert.ok(!script.includes('woodyPadFramework:$("woodyPads").checked?1:0'));
console.log(visited.size+" preview module imports share one cache revision");
