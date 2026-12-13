import assert from 'node:assert/strict';
import { initializeGraphicsSettings } from '../src/ui/graphics-settings.js';
import { grassGraphicsOptions,grassGraphicsPresets,getGrassGraphicsSettings,DEFAULT_GRASS_GRAPHICS } from '../src/rendering/grass-graphics.js';
import { treeGraphicsOptions,treeGraphicsPresets,getTreeGraphicsSettings,DEFAULT_TREE_GRAPHICS } from '../src/rendering/tree-graphics.js';

class Element {
  constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.value='';}
  append(...children){for(const child of children){child.parent=this;this.children.push(child);}}
  after(child){this.parent.append(child);}
  querySelector(selector){return this.children.find(c=>selector.startsWith('#')?c.id===selector.slice(1):c.tag===selector)
    ||this.children.map(c=>c.querySelector(selector)).find(Boolean);}
  setAttribute(key,value){this[key]=value;}
  addEventListener(event,fn){this.listeners[event]=fn;}
  focus(){}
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
const reset=panel.children[1].children.find(c=>c.textContent==='Reset to defaults');
const checkDraft=(prefix,options,values)=>{
  for(const o of options){
    const input=byId('graphics-'+prefix+'-'+o.id);
    assert.ok(input);
    assert.equal(input.valueAsNumber,o.type==='select'?o.choices.indexOf(values[o.id]):values[o.id]);
  }
};
open();
assert.equal(panel.hidden,false);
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
console.log('Combined graphics settings checks passed');
