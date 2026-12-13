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
  const tabs=document.createElement('div');tabs.className='settings-tabs';
  tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Settings categories');
  panel.append(tabs);
  const categories=[];
  let selected;
  const selectCategory=category=>{
    if(category.button.hidden)return;
    selected=category;
    for(const item of categories){
      const active=item===category;
      item.button.setAttribute('aria-selected',String(active));
      item.button.tabIndex=active?0:-1;
      item.content.hidden=!active;
    }
  };
  const addCategory=(id,label,content,available=true)=>{
    const tab=makeButton(label);tab.id='settings-'+id+'-tab';tab.hidden=!available;
    content.id='settings-'+id+'-panel';content.hidden=true;
    tab.setAttribute('role','tab');tab.setAttribute('aria-controls',content.id);
    tab.setAttribute('aria-selected','false');tab.tabIndex=-1;
    content.setAttribute('role','tabpanel');content.setAttribute('aria-labelledby',tab.id);
    const category={button:tab,content};categories.push(category);
    tab.onclick=()=>selectCategory(category);
    tab.onkeydown=event=>{
      const visible=categories.filter(item=>!item.button.hidden);
      const index=visible.indexOf(category);
      let next;
      if(event.key==='ArrowRight')next=visible[(index+1)%visible.length];
      else if(event.key==='ArrowLeft')next=visible[(index+visible.length-1)%visible.length];
      else if(event.key==='Home')next=visible[0];
      else if(event.key==='End')next=visible[visible.length-1];
      else return;
      event.preventDefault();selectCategory(next);next.button.focus();
    };
    tabs.append(tab);panel.append(content);return category;
  };
  const group=document.createElement('div');group.className='character-properties settings-rendering';
  const rendering=addCategory('rendering','Rendering',group);
  selectCategory(rendering);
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
  group.append(presetLabel,preset,reset);
  const purgePanel=document.createElement('div');
  const purgeCategory=addCategory('purge','Purge old versions',purgePanel,false);
  const purge=initializePurgeSettings({panel:purgePanel,releaseManagement,
    onBusy:busy=>{cancel.disabled=confirm.disabled=busy;},
    onVisibility:visible=>{
      purgeCategory.button.hidden=!visible;
      if(!visible&&selected===purgeCategory){selectCategory(rendering);rendering.button.focus();}
    },
    focusFallback:()=>selected.button.focus()
  });
  const close=()=>{if(purge.busy())return;purge.close();panel.hidden=true;home.hidden=false;report('');button.focus();};
  button.onclick=()=>{
    if(!canOpen())return;
    sections.forEach(section=>section.load(section.get()));preset.value='';home.hidden=true;panel.hidden=false;report('');
    selectCategory(rendering);rendering.button.focus();
    return purge.refresh();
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
