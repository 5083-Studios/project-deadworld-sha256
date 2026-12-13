import assert from 'node:assert/strict';
import { createDayNightCycle, timeOptionGroup } from '../src/simulation/clock-cycle.js';
import { createEarthTime } from '../src/simulation/clock.js';
import { sandboxSchema } from '../src/ui/sandbox-options.js';
import { skyAt } from '../src/simulation/sky.js';

const minute=60000,hour=60*minute,day=24*hour;
const midnight=Date.UTC(1991,7,17), noon=midnight+12*hour;
const sunrise=midnight+6*hour, sunset=midnight+18*hour;
const reference={latitudeDegrees:0,longitudeDegrees:0};
let snapshot=sandboxSchema.finalize(sandboxSchema.defaults());
assert.equal(snapshot['time.day_duration'],60);
assert.equal(snapshot['time.night_duration'],30);
assert.equal(timeOptionGroup.label,'Time');
for(const key of ['time.day_duration','time.night_duration'])
  for(const invalid of [0,-1,1441,1.5,Infinity,NaN,'60'])
    assert.throws(()=>sandboxSchema.finalize({...snapshot,[key]:invalid}));

// Exact synthetic sunrise/sunset, with an unambiguous horizon sign.
let samples=0;
const advance=createDayNightCycle(reference,()=>snapshot,(_lat,_lon,date)=>{
  samples++;
  const t=((date.getTime()%day)+day)%day;
  return t>=6*hour&&t<18*hour?1:-1;
});
assert.equal(advance(sunrise,60*minute),sunset);
assert.equal(advance(sunset,30*minute),sunrise+day);
assert.equal(advance(sunrise,90*minute),sunrise+day);
assert.equal(advance(sunrise,180*minute),sunrise+2*day);
assert.equal(advance(sunrise+6*hour,30*minute),sunset);
assert.equal(advance(sunset-12*minute,2*minute),sunset+24*minute);
advance(sunrise,minute);
const cachedSamples=samples;
advance(sunrise+hour,minute);
assert.equal(samples,cachedSamples);
snapshot=sandboxSchema.finalize({...snapshot,'time.day_duration':120,'time.night_duration':15});
assert.equal(advance(sunrise,60*minute),sunrise+6*hour);
assert.equal(advance(sunset,15*minute),sunrise+day);
assert.equal(advance(sunrise,135*minute),sunrise+day);

// Actual Montréal solar phases: independently locate horizon crossings.
const montreal={latitudeDegrees:45.5017,longitudeDegrees:-73.5673};
const lit=t=>skyAt(montreal.latitudeDegrees,montreal.longitudeDegrees,new Date(t)).sun[1]>=0;
function nextCrossing(start,rising) {
  let lo=start,hi=start+minute;
  while(lit(hi)!==rising){lo=hi;hi+=minute;if(hi-start>day)throw Error('Missing crossing');}
  while(hi-lo>1){const m=Math.floor((lo+hi)/2);if(lit(m)===rising)hi=m;else lo=m;}
  return hi;
}
snapshot=sandboxSchema.finalize(sandboxSchema.defaults());
const realAdvance=createDayNightCycle(montreal,()=>snapshot);
for(const date of [Date.UTC(1991,0,15),Date.UTC(1991,5,21),Date.UTC(1991,11,21)]) {
  // UTC midnight can still be daylight at Montréal in summer; start at local midnight.
  const dawn=nextCrossing(date+5*hour,true), dusk=nextCrossing(dawn,false), nextDawn=nextCrossing(dusk,true);
  assert.ok(Math.abs(realAdvance(dawn,60*minute)-dusk)<=2);
  assert.ok(Math.abs(realAdvance(dusk,30*minute)-nextDawn)<=2);
}
const elements=new Map();
globalThis.document={getElementById(id){
  if(!elements.has(id)) elements.set(id,{addEventListener(){},textContent:'',value:'',hidden:false});
  return elements.get(id);
}};
const clock=createEarthTime(noon,()=>false,()=>snapshot,reference);
assert.equal(clock.now(1000).getTime(),noon);
assert.equal(clock.begin(1000),true);
const first=clock.now(2000).getTime();
snapshot=sandboxSchema.finalize({...snapshot,'time.day_duration':120});
const second=clock.now(3000).getTime();
assert.ok(first>noon&&second>first);
assert.ok(Math.abs((first-noon)-2*(second-first))<=2);
assert.equal(clock.now(3000).getTime(),second);
assert.equal(clock.now(2500).getTime(),second);
clock.suspend(3000);
assert.equal(clock.now(9000).getTime(),second);
clock.resume(9000);
assert.ok(clock.now(10000).getTime()>second);
delete globalThis.document;
console.log('Day/night clock configuration checks passed');
