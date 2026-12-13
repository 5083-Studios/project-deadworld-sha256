import { skyAt } from './sky.js';

const dayMs = 86400000, minuteMs = 60000;
const duration = (id,label,minutes,description) => Object.freeze({
  id,label,type:'number',default:minutes,min:1,max:1440,step:1,units:'minutes',description
});
const daylight = duration('time.day_duration','Day duration',60,
  'Real-world minutes from sunrise to sunset at the scenario spawn.');
const darkness = duration('time.night_duration','Night duration',30,
  'Real-world minutes from sunset to the next sunrise at the scenario spawn.');
export const timeOptionGroup = Object.freeze({
  id:'time',label:'Time',options:Object.freeze([daylight,darkness])
});

// One fixed calendar reference, independent of the moving observer.
// Geometric solar-center crossings use the same sun direction as skyAt.
// Cache at most three local solar dates; no ephemeris work on ordinary frames.
export function createDayNightCycle({latitudeDegrees=0,longitudeDegrees=0} = {},
  getConfiguration=()=>null, solarUp=(lat,lon,date)=>skyAt(lat,lon,date).sun[1]) {
  const offset = Math.round(longitudeDegrees * 4 * minuteMs);
  const altitude = instant => solarUp(latitudeDegrees,longitudeDegrees,new Date(instant));
  const days = new Map();
  let window = null;
  function crossing(lo,hi,rising) {
    while(hi-lo>1) {
      const mid = Math.floor((lo+hi)/2);
      if((altitude(mid)>=0)===rising) hi=mid;
      else lo=mid;
    }
    return hi;
  }
  function solarDay(midnight) {
    if(days.has(midnight)) return days.get(midnight);
    const noon=midnight+dayMs/2, end=midnight+dayMs;
    const a=altitude(midnight), b=altitude(noon), c=altitude(end);
    const result={
      sunrise:a<0&&b>=0?crossing(midnight,noon,true):null,
      sunset:b>=0&&c<0?crossing(noon,end,false):null,
      lit:b>=0
    };
    days.set(midnight,result);
    if(days.size>3) days.delete(days.keys().next().value);
    return result;
  }
  function phaseAt(instant) {
    if(window && instant>=window.start && instant<window.end) return window;
    const midnight=Math.floor((instant+offset)/dayMs)*dayMs-offset;
    const today=solarDay(midnight);
    if(today.sunrise!==null && today.sunset!==null) {
      if(instant>=today.sunrise && instant<today.sunset)
        return window={start:today.sunrise,end:today.sunset,lit:true};
      if(instant<today.sunrise) {
        const previous=solarDay(midnight-dayMs);
        if(previous.sunset!==null)
          return window={start:previous.sunset,end:today.sunrise,lit:false};
      } else {
        const next=solarDay(midnight+dayMs);
        if(next.sunrise!==null)
          return window={start:today.sunset,end:next.sunrise,lit:false};
      }
    }
    // Current spawn is Montréal, with both crossings year-round.
    // Provisional polar fallback: use the noon phase for a local solar date
    // without inventing sunrise or sunset.
    return window={start:midnight,end:midnight+dayMs,lit:today.lit};
  }
  function minutes(configuration,option) {
    const value=configuration?.[option.id];
    return Number.isInteger(value)&&value>=option.min&&value<=option.max?value:option.default;
  }
  return function advance(instant,elapsedRealMs) {
    const configuration=getConfiguration();
    const dayReal=minutes(configuration,daylight)*minuteMs;
    const nightReal=minutes(configuration,darkness)*minuteMs;
    let remaining=Math.max(0,elapsedRealMs);
    while(remaining>0) {
      const phase=phaseAt(instant);
      const rate=(phase.end-phase.start)/(phase.lit?dayReal:nightReal);
      const toBoundary=(phase.end-instant)/rate;
      if(remaining<toBoundary) return instant+remaining*rate;
      instant=phase.end;
      remaining-=toBoundary;
    }
    return instant;
  };
}
