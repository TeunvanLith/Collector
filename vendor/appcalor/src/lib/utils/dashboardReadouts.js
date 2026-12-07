import { parseDatasetDate, resolveDatasetDateKey } from './dashboardDataset.js';
import { getTransformedValue } from './dataResolver.js';

export function numericReading(value) {
 if(value==null||String(value).trim()===''||typeof value==='boolean')return null;
 const number=Number(String(value).replace(',','.'));
 return Number.isFinite(number)?number:null;
}
// Indoor-climate slots declare their unit. A missing unit must not hide a bound
// reading; an explicitly incompatible unit must never be silently relabelled.
// The caller supplies the already transformed value, so scaling happens once.
export function indoorClimateReading(item, unit) {
 if (!item || !['°C', '%'].includes(unit)) return null;
 const configuredUnit = String(item.unit ?? '').trim();
 if (configuredUnit && configuredUnit !== unit) return null;
 const value = numericReading(item.value);
 return unit === '%' && value !== null && (value < 0 || value > 100) ? null : value;
}
export function pumpSpeed(item) {
 const value = item?.unit === '%' ? numericReading(item.value) : null;
 return value !== null && value >= 0 && value <= 100 ? value : null;
}
export function thermostatDemand(value) {
 return [true,1,'1'].includes(value) ? true : [false,0,'0'].includes(value) ? false : null;
}
export function tapWaterStatus(item) {
 // C19 reports release/lockout, not whether the boiler is currently heating.
 if(item?.value==null || String(item.value).trim()==='' || item.value==='--') return {label:'Niet actief',detail:'Geen status ontvangen; als niet actief weergegeven.'};
 const value=numericReading(item.value);
 if(value===0)return {label:'Actief',detail:'Tapwaterfunctie vrijgegeven. Dit betekent niet dat de boiler op dit moment verwarmt.'};
 if(value===1)return {label:'Niet actief',detail:'Tapwaterfunctie uitgeschakeld.'};
 return {label:'Onbekend',detail:'De ontvangen warmwaterstatus wordt niet herkend.'};
}
export function periodStart(end,period) {
 const date=new Date(end);
 date.setHours(0,0,0,0);
 if(period==='week')date.setDate(date.getDate()-((date.getDay()+6)%7));
 if(period==='month')date.setDate(1);
 if(period==='year')date.setMonth(0,1);
 return date.getTime();
}
export function fieldHistory(rows,index,item) {
 if(!item||!rows?.length)return [];
 const dateKey=resolveDatasetDateKey(rows);
 const end=parseDatasetDate(rows[index]?.[dateKey])?.getTime();
 if(!Number.isFinite(end))return [];
 return rows.slice(0,index+1).map(row=>({time:parseDatasetDate(row[dateKey])?.getTime(),raw:row[item.key]}))
 .filter(point=>Number.isFinite(point.time)&&point.time<=end).sort((a,b)=>a.time-b.time)
 .map(point=>({...point,value:point.raw==null||point.raw===''?null:item.dataType==='number'?getTransformedValue({...item,value:numericReading(point.raw)}):point.raw}));
}
export function stateDuration(points) {
 if(!points.length||points.at(-1).raw==null||points.at(-1).raw==='')return null;
 let index=points.length-1;
 const value=String(points[index].raw);
 while(index>0&&points[index-1].raw!=null&&String(points[index-1].raw)===value)index--;
 return {milliseconds:points.at(-1).time-points[index].time,atLeast:index===0||points[index-1].raw==null||points[index-1].raw==='',since:points[index].time};
}
export function durationLabel(milliseconds) {
 const minutes=Math.floor(Math.max(0,milliseconds)/60000);
 if(minutes<1)return 'minder dan 1 min';
 if(minutes<60)return minutes+' min';
 const hours=Math.floor(minutes/60);
 return hours<24?hours+' u '+minutes%60+' min':Math.floor(hours/24)+' d '+hours%24+' u';
}
export function counterPeriod(points,period) {
 if(points.length<2)return {value:null,reason:'Onvoldoende historie'};
 const end=points.at(-1).time,start=periodStart(end,period);
 const baseline=points.findLastIndex(point=>point.time<=start);
 if(baseline<0)return {value:null,reason:'Historie vanaf periodestart ontbreekt'};
 const relevant=points.slice(baseline);
 let total=0;
 for(let i=1;i<relevant.length;i++){
  const previous=numericReading(relevant[i-1].value),current=numericReading(relevant[i].value);
  if(previous===null||current===null)return {value:null,reason:'Ontbrekende meting in periode'};
  if(current<previous)return {value:null,reason:'Tellerreset in periode'};
  total+=current-previous;
 }
 return {value:Number(total.toFixed(10)),reason:'',approximate:relevant[0].time<start,baseline:relevant[0].time};
}
export function temperatureComparison(value,target,tolerance=.5) {
 const actual=numericReading(value),goal=numericReading(target),margin=numericReading(tolerance);
 if(actual===null||goal===null||margin===null||margin<0)return null;
 const delta=Number((actual-goal).toFixed(10));
 return {delta,tone:delta < -margin?'heat':delta>margin?'cool':'good'};
}

export function temperatureRingScale(target, min = 0, max = 100) {
 const goal = numericReading(target);
 const start = numericReading(min) ?? 0;
 const end = numericReading(max) > start ? numericReading(max) : start + 100;
 if (goal === null) return {lower:start, upper:end};
 const radius = Math.max(Math.abs(goal - start), Math.abs(end - goal), 1);
 return {lower:goal-radius, upper:goal+radius};
}

export const temperatureDeviationZones = {ranges:[
 {id:'on-target',min:0,max:.5,color:'#16a34a',linkedNext:true},
 {id:'near-target',min:.5,max:1,color:'#86cc55',linkedNext:true},
 {id:'slight-deviation',min:1,max:1.5,color:'#fde68a',linkedNext:true},
 {id:'deviation',min:1.5,max:2,color:'#f59e0b',linkedNext:true},
 {id:'large-deviation',min:2,max:3,color:'#dc2626',linkedNext:false}
]};

export function temperatureDeviationColor(value, target, tolerance = .5, zones = null) {
 const comparison = temperatureComparison(value, target, tolerance);
 if (!comparison) return '#94a3b8';
 if (zones) {
  const ranges=zones.ranges;
  if (!Array.isArray(ranges)||!ranges.length||!ranges.every((range,i)=>Number.isFinite(range.min)&&Number.isFinite(range.max)&&range.min>=0&&range.max>range.min&&/^#[0-9a-f]{6}$/i.test(range.color)&&(i===0||range.min>=ranges[i-1].max))) return '#94a3b8';
  const distance=Math.abs(comparison.delta);
  return ranges.find((range,i)=>distance>=range.min&&(distance<=range.max||i===ranges.length-1))?.color??'#94a3b8';
 }
 const excess = Number((Math.abs(comparison.delta) - numericReading(tolerance)).toFixed(10));
 if (excess <= 0) return '#16a34a';
 if (excess <= .5) return '#86cc55';
 if (excess <= 1) return '#fde68a';
 if (excess <= 1.5) return '#f59e0b';
 return '#dc2626';
}

export function temperatureTolerance(field, hysteresisItem, unit = '°C') {
 const value = numericReading(field.hysteresisSourceKey ? hysteresisItem?.value : field.targetTolerance ?? .5);
 const sourceUnit = hysteresisItem?.unit;
 const compatible = !field.hysteresisSourceKey || !sourceUnit || !unit || sourceUnit === unit || ([unit, sourceUnit].every(value => ['°C', 'K'].includes(value)));
 return compatible && value !== null && value >= 0 ? value : null;
}

export function temperaturePair(input,output,direction='in-out') {
 const incoming=numericReading(input?.value),outgoing=numericReading(output?.value);
 const compatible=!input?.unit||!output?.unit||input.unit===output.unit;
 return {incoming,outgoing,compatible,delta:compatible&&incoming!==null&&outgoing!==null?Number(((direction==='out-in'?outgoing-incoming:incoming-outgoing)).toFixed(10)):null};
}

/** Indicative hydraulic power, using engineering values and a fixed medium reference.
 * 30 vol% glycol reference: DOWFROST HD at 10 °C, cp 3.756 kJ/kgK × 1.04385 kg/L ≈ 3.92 kJ/LK.
 * https://www.dow.com/content/dam/dcc/documents/en-us/productdatasheet/180/180-01315-01-dowfrost-hd-tds.pdf
 * Keep the signed delta: a reversed heat flow must not become positive heating power.
 */
export function hydronicPower(input,output,flow,direction='out-in',medium='water') {
 const profiles={water:{capacity:4.18,label:'Water'},glycol30:{capacity:3.92,label:'30% glycol (indicatief)'}};
 const profile=Object.hasOwn(profiles,medium)?profiles[medium]:null;
 const factors={'L/min':1/60,'l/min':1/60,'l/m':1/60,'m³/h':1000/3600,'m3/h':1000/3600,'L/s':1,'l/s':1};
 const rate=numericReading(flow?.value);
 const factor=Object.hasOwn(factors,flow?.unit)?factors[flow.unit]:null;
 const pair=temperaturePair(input,output,direction);
 const validTemperatures=['°C','K'].includes(input?.unit)&&input.unit===output?.unit;
 const reason=!profile?'Medium onbekend':!validTemperatures?'Temperatuureenheden ontbreken of verschillen':pair.delta===null?'Temperatuurmeting ontbreekt':rate===null||rate<0?'Flow ontbreekt of is ongeldig':!factor?'Floweenheid niet ondersteund':'';
 const calculated=reason?null:rate*factor*profile.capacity*pair.delta;
 return {value:calculated!==null&&Number.isFinite(calculated)?Number(calculated.toFixed(4)):null,label:profile?.label??'Medium onbekend',reason,capacity:profile?.capacity??null};
}

/** Compare engineering values only when their units describe the same quantity. */
export function measurementMargin(actual, reference, secondary = null, useMinimum = false) {
 const a=numericReading(actual?.value), b=numericReading(reference?.value), c=numericReading(secondary?.value);
 const compatible=Boolean(actual?.unit && reference?.unit && actual.unit===reference.unit && (!useMinimum || secondary?.unit===actual.unit));
 if(a===null || b===null || (useMinimum && c===null))return {value:null,reason:'Meting of grens ontbreekt'};
 if(!compatible)return {value:null,reason:'Controleer de meeteenheden'};
 return {value:Number(((useMinimum?Math.min(a,c):a)-b).toFixed(10)),reason:''};
}

export function flowComparison(flow, minimum, pump) {
 const factors={'L/min':1,'l/min':1,'l/m':1,'m³/h':1000/60,'m3/h':1000/60};
 const current=numericReading(flow?.value), limit=numericReading(minimum?.value);
 const factor=factors[flow?.unit], targetFactor=factors[minimum?.unit];
 const known=pump?.value===0||pump?.value===1||pump?.value===false||pump?.value===true||pump?.value==='0'||pump?.value==='1';
 const running=known && (pump.value===1||pump.value===true||pump.value==='1');
 if(current===null||limit===null||!factor||!targetFactor)return {low:null,reason:'Flow of vergelijkbare grens ontbreekt'};
 return {low:running?current*factor<limit*targetFactor:null,reason:!known?'Pompstatus onbekend':!running?'Pomp uit':''};
}

export function temperatureBand(value,target,tolerance=.5,mode='symmetric') {
 const goal=numericReading(target),margin=numericReading(tolerance);
 if(goal===null||margin===null||margin<0)return null;
 const lower=goal-margin,upper=mode==='negative'?goal:goal+margin;
 const comparison=temperatureComparison(value,(lower+upper)/2,(upper-lower)/2);
 return comparison?{...comparison,delta:Number((numericReading(value)-goal).toFixed(10)),lower,upper,center:(lower+upper)/2,radius:(upper-lower)/2}:null;
}

export function scheduledWindow(enabled,start,end,now) {
 const first=numericReading(start),last=numericReading(end);
 if(enabled===0||enabled==='0'||enabled===false)return {label:'Uitgeschakeld',window:''};
 if(![1,'1',true].includes(enabled)||!Number.isInteger(first)||!Number.isInteger(last)||first<0||first>23||last<0||last>23)return {label:'Planning onbekend',window:''};
 const window=String(first).padStart(2,'0')+':00 – '+String(last).padStart(2,'0')+':00';
 if(first===last)return {label:'Gelijke start- en eindtijd',window};
 if(!Number.isFinite(now))return {label:'Tijdstip ontbreekt',window};
 const hour=new Date(now).getHours()+new Date(now).getMinutes()/60;
 const inside=first<last?hour>=first&&hour<last:hour>=first||hour<last;
 return {label:inside?'Binnen nachtvenster':'Buiten nachtvenster',window};
}

/** The live driver limit defines 100%; never infer it from a percentage setting. */
export function compressorFrequency(actual, maximum) {
 const value=numericReading(actual?.value), limit=numericReading(maximum?.value);
 const compatible=actual?.unit==='Hz' && maximum?.unit==='Hz';
 const valid=compatible && value!==null && value>=0 && limit!==null && limit>0;
 return {value,limit,percent:valid?value/limit*100:null,fill:valid?Math.min(100,value/limit*100):0,
  reason:!compatible?'Koppel frequenties in Hz':value===null||value<0?'Frequentie ontbreekt of is ongeldig':limit===null||limit<=0?'Maximale driverfrequentie ontbreekt of is ongeldig':''};
}
