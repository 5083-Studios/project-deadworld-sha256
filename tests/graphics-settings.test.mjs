import assert from 'node:assert/strict';
import { initializeGraphicsSettings } from '../src/ui/graphics-settings.js';
import { grassGraphicsOptions,grassGraphicsPresets,getGrassGraphicsSettings,DEFAULT_GRASS_GRAPHICS } from '../src/rendering/grass-graphics.js';
import { treeGraphicsOptions,treeGraphicsPresets,getTreeGraphicsSettings,DEFAULT_TREE_GRAPHICS } from '../src/rendering/tree-graphics.js';

class Element {
  constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.value='';this.ownerDocument=document;this.hidden=false;}
  append(...children){for(const child of children){child.parent=this;this.children.push(child);}}
  after(child){this.parent.append(child);}
  querySelector(selector){return this.children.find(c=>selector.startsWith('#')?c.id===selector.slice(1):c.tag===selector)
    ||this.children.map(c=>c.querySelector(selector)).find(Boolean);}
  setAttribute(key,value){this[key]=value;}
  addEventListener(event,fn){this.listeners[event]=fn;}
  replaceChildren(...children){this.children=[];this.append(...children);}
  contains(node){return this===node||this.children.some(child=>child.contains(node));}
  focus(){document.activeElement=this;}
  get valueAsNumber(){return Number(this.value);}
  emit(event,target=this){this.listeners[event]?.({target});this.parent?.emit(event,target);}
}
globalThis.document={createElement:tag=>new Element(tag)};
globalThis.Option=class extends Element{constructor(label,value){super('option');this.textContent=label;this.value=value;}};
const root=new Element('div'),home=new Element('div'),start=new Element('button');
start.id='start-game';root.append(home);home.append(start);
let message='';
initializeGraphicsSettings({home,report:value=>{message=value;},canOpen:()=>true});
const byId=id=>root.querySelector('#'+id);
const open=()=>byId('open-settings').onclick();
const confirm=()=>byId('confirm-settings').onclick();
const cancel=()=>byId('cancel-settings').onclick();
const preset=byId('graphics-preset');
const choose=name=>{preset.value=name;preset.onchange();};
const panel=byId('startup-settings');
const renderingTab=byId('settings-rendering-tab'),renderingPanel=byId('settings-rendering-panel');
const purgeTab=byId('settings-purge-tab'),purgePanel=byId('settings-purge-panel');
const reset=renderingPanel.children.find(c=>c.textContent==='Reset to defaults');
const checkDraft=(prefix,options,values)=>{
  for(const o of options){
    const input=byId('graphics-'+prefix+'-'+o.id);
    assert.ok(input);
    assert.equal(input.valueAsNumber,o.type==='select'?o.choices.indexOf(values[o.id]):values[o.id]);
  }
};
open();
assert.equal(panel.hidden,false);
assert.equal(renderingTab['aria-selected'],'true');
assert.equal(renderingPanel.hidden,false);
assert.equal(purgeTab.hidden,true);
assert.equal(purgePanel.hidden,true);
for(const name of Object.keys(grassGraphicsPresets)){
  choose(name);
  checkDraft('grass',grassGraphicsOptions,grassGraphicsPresets[name]);
  checkDraft('tree',treeGraphicsOptions,treeGraphicsPresets[name]);
}
assert.deepEqual(getGrassGraphicsSettings(),DEFAULT_GRASS_GRAPHICS);
assert.deepEqual(getTreeGraphicsSettings(),DEFAULT_TREE_GRAPHICS);
cancel();open();
checkDraft('grass',grassGraphicsOptions,DEFAULT_GRASS_GRAPHICS);
checkDraft('tree',treeGraphicsOptions,DEFAULT_TREE_GRAPHICS);
choose('ultra');confirm();
assert.deepEqual(getGrassGraphicsSettings(),grassGraphicsPresets.ultra);
assert.deepEqual(getTreeGraphicsSettings(),treeGraphicsPresets.ultra);
open();choose('performance');
byId('graphics-tree-distanceMeters').value='11';
confirm();
assert.ok(message);
assert.equal(panel.hidden,false);
assert.deepEqual(getGrassGraphicsSettings(),grassGraphicsPresets.ultra);
assert.deepEqual(getTreeGraphicsSettings(),treeGraphicsPresets.ultra);
reset.onclick();
checkDraft('grass',grassGraphicsOptions,DEFAULT_GRASS_GRAPHICS);
checkDraft('tree',treeGraphicsOptions,DEFAULT_TREE_GRAPHICS);
confirm();open();
const treeDistance=byId('graphics-tree-distanceMeters');
choose('balanced');treeDistance.value='45';treeDistance.emit('input');
assert.equal(preset.value,'');confirm();
assert.deepEqual(getGrassGraphicsSettings(),DEFAULT_GRASS_GRAPHICS);
assert.deepEqual(getTreeGraphicsSettings(),{...DEFAULT_TREE_GRAPHICS,distanceMeters:45});
// Integrated tab availability and draft preservation with Runtime's public capability.
const retained={releaseId:'a'.repeat(64),historical:true,installed:true};
let records=[];
const managedRoot=new Element('div'),managedHome=new Element('div'),managedStart=new Element('button');
managedStart.id='start-game';managedRoot.append(managedHome);managedHome.append(managedStart);
initializeGraphicsSettings({home:managedHome,report:()=>{},canOpen:()=>true,
  releaseManagement:{
    hasHistoricalRetention:async()=>records.length>0,
    listRetainedReleases:async()=>records
  }});
const managed=id=>managedRoot.querySelector('#'+id);
const renderTab=managed('settings-rendering-tab'),oldTab=managed('settings-purge-tab');
const renderPanel=managed('settings-rendering-panel'),oldPanel=managed('settings-purge-panel');
await managed('open-settings').onclick();
assert.equal(oldTab.hidden,true);
managed('cancel-settings').onclick();
records=[retained];
await managed('open-settings').onclick();
assert.equal(oldTab.hidden,false);
assert.equal(renderPanel.hidden,false);
assert.equal(oldPanel.hidden,true);
const draftPreset=managed('graphics-preset');
draftPreset.value='ultra';draftPreset.onchange();
oldTab.onclick();
assert.equal(renderPanel.hidden,true);assert.equal(oldPanel.hidden,false);
assert.equal(oldTab['aria-selected'],'true');
assert.equal(oldTab.tabIndex,0);assert.equal(renderTab.tabIndex,-1);
oldTab.onkeydown({key:'ArrowLeft',preventDefault(){}});
assert.equal(renderPanel.hidden,false);assert.equal(oldPanel.hidden,true);
assert.equal(document.activeElement,renderTab);
assert.equal(draftPreset.value,'ultra');
assert.equal(managed('graphics-tree-distanceMeters').valueAsNumber,treeGraphicsPresets.ultra.distanceMeters);
oldTab.onclick();managed('cancel-settings').onclick();
records=[];
await managed('open-settings').onclick();
assert.equal(oldTab.hidden,true);assert.equal(renderPanel.hidden,false);assert.equal(oldPanel.hidden,true);
assert.equal(draftPreset.value,'');
console.log('Combined graphics settings and tab checks passed');
