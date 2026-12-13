import { grassGraphicsOptions, grassGraphicsPresets, getGrassGraphicsSettings,
  validateGrassGraphicsSettings, setGrassGraphicsSettings } from '../rendering/grass-graphics.js';

import { treeGraphicsOptions, treeGraphicsPresets, getTreeGraphicsSettings,
  validateTreeGraphicsSettings, setTreeGraphicsSettings } from '../rendering/tree-graphics.js';

import { initializePurgeSettings } from './purge-settings.js';

const capitalize=value=>value[0].toUpperCase()+value.slice(1);

export function initializeGraphicsSettings({home,report,canOpen,releaseManagement}) {
  const button=document.createElement('button');
  button.type='button';button.id='open-settings';button.textContent='Settings';
  home.querySelector('#start-game').after(button);
  const panel=document.createElement('div');
  panel.id='startup-settings';panel.hidden=true;
  home.after(panel);
  const heading=document.createElement('div');
  heading.className='character-heading';
  const title=document.createElement('h2');title.textContent='Settings';
  const actions=document.createElement('div');actions.className='startup-actions';
  const makeButton=label=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;return b;
  };
  const cancel=makeButton('Cancel'), confirm=makeButton('Confirm');
  cancel.id='cancel-settings';confirm.id='confirm-settings';
  actions.append(cancel,confirm);heading.append(title,actions);panel.append(heading);
  const group=document.createElement('fieldset');group.className='character-properties';
  const legend=document.createElement('legend');legend.textContent='Rendering';group.append(legend);
  const sections=[
    {id:'grass',label:'Grass Rendering',options:grassGraphicsOptions,presets:grassGraphicsPresets,
      get:getGrassGraphicsSettings,validate:validateGrassGraphicsSettings,set:setGrassGraphicsSettings},
    {id:'tree',label:'Tree Rendering',options:treeGraphicsOptions,presets:treeGraphicsPresets,
      get:getTreeGraphicsSettings,validate:validateTreeGraphicsSettings,set:setTreeGraphicsSettings}
  ];
  for(const section of sections) {
    const subgroup=document.createElement('fieldset');subgroup.className='character-properties';
    const sublegend=document.createElement('legend');sublegend.textContent=section.label;
    subgroup.append(sublegend);group.append(subgroup);
    const controls=[];
    if(section.id==='tree') {
      const note=document.createElement('p');
      note.textContent='Low uses low LOD throughout; Medium enables medium LOD; High enables detailed and medium LOD. Zero disables the corresponding LOD tier; detailed takes precedence. Off or zero density disables trees. The pilot limits rendering to 600 padded candidates.';
      subgroup.append(note);
    }
    for(const option of section.options) {
      const label=document.createElement('label'), input=document.createElement('input');
      const output=document.createElement('output');
      input.type='range';input.id='graphics-'+section.id+'-'+option.id;label.htmlFor=input.id;label.textContent=option.label;
      output.setAttribute('for',input.id);
      const discrete=option.type==='select';
      input.min=String(discrete?0:option.min);
      input.max=String(discrete?option.choices.length-1:option.max);
      input.step=String(discrete?1:option.step);
      const read=()=>discrete?option.choices[input.valueAsNumber]:input.valueAsNumber;
      const update=()=>{
        const value=read(), text=discrete?capitalize(value):String(value)+option.unit;
        output.textContent=text;input.setAttribute('aria-valuetext',text);
      };
      const write=value=>{input.value=String(discrete?option.choices.indexOf(value):value);update();};
      input.addEventListener('input',update);
      const row=document.createElement('div');row.className='height-fields';
      row.append(input,output);subgroup.append(label,row);
      controls.push({id:option.id,read,write});
    }
    section.load=snapshot=>controls.forEach(control=>control.write(snapshot[control.id]));
    section.read=()=>Object.fromEntries(controls.map(control=>[control.id,control.read()]));
  }
  const presetLabel=document.createElement('label');presetLabel.htmlFor='graphics-preset';presetLabel.textContent='Graphics preset';
  const preset=document.createElement('select');preset.id='graphics-preset';
  preset.append(new Option('Select preset',''));
  for(const name of Object.keys(grassGraphicsPresets).filter(name=>sections.every(section=>Object.hasOwn(section.presets,name))))preset.append(new Option(capitalize(name),name));
  preset.onchange=()=>{if(sections.every(section=>Object.hasOwn(section.presets,preset.value)))
    sections.forEach(section=>section.load(section.presets[preset.value]));};
  group.addEventListener('input',event=>{if(event.target!==preset)preset.value='';});
  const reset=makeButton('Reset to defaults');
  reset.onclick=()=>{sections.forEach(section=>section.load(Object.fromEntries(section.options.map(o=>[o.id,o.defaultValue]))));preset.value='';};
  group.append(presetLabel,preset,reset);panel.append(group);
  const purge=initializePurgeSettings({panel,releaseManagement,onBusy:busy=>{cancel.disabled=confirm.disabled=busy;}});
  const close=()=>{if(purge.busy())return;purge.close();panel.hidden=true;home.hidden=false;report('');button.focus();};
  button.onclick=()=>{
    if(!canOpen())return;
    sections.forEach(section=>section.load(section.get()));preset.value='';home.hidden=true;panel.hidden=false;report('');group.querySelector('input')?.focus();
    void purge.refresh();
  };
  cancel.onclick=close;
  confirm.onclick=()=>{
    if(purge.busy())return;
    try {
      // Validate both complete drafts before either Surface snapshot is changed.
      const drafts=sections.map(section=>section.validate(section.read()));
      const accepted=sections.map((section,index)=>section.set(drafts[index]));
      sections.forEach((section,index)=>section.load(accepted[index]));close();
    } catch(error){report(error.message||'Invalid graphics settings.');}
  };
}
