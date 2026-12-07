import { getDataByKey } from './dataResolver.js';
import { numericReading, fieldHistory } from './dashboardReadouts.js';
import { proghFaults } from '../data/proghFaults.js';
import { parseDatasetDate, resolveDatasetDateKey } from './dashboardDataset.js';
import { parameterCode, sourceScope } from '../data/dashboardPresets.js';

const contexts={
 E01:['C01','C27','C09','C10','C11'], E02:['C02'], E03:['C00'], E04:['C03'], E07:['C06'], E08:['C69','C70'], E09:['C05'], E10:['X01'], E11:['C41'], E12:['C07'], E13:['C08'],
 P1:['C10','C22','C13','C27'],P2:['C11','C23','C27'],P3:['C01','C09','C27'],P4:['C09','C56','C57'],
 P5:['C13','P65','C25','C34','C48'],P6:['C12','P67','C26','C36','C49'],P10:['C07','C08','P70','C12','C36'],P11:['C07','C08','C12','P67'],
 P14:['C69','C70','C71','C13','P95'],P15:['C76','C77'],P16:['C69','C70','C73','C74','C75'],P17:['C65','C66','C68'],
 F6:['C60'],F8:['C58'],F9:['C58'],F10:['C55'],F11:['C56'],F14:['C45','C59'],F15:['C46','C59']
};
const operators={'>':(a,b)=>a>b,'>=':(a,b)=>a>=b,'<':(a,b)=>a<b,'<=':(a,b)=>a<=b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b};

export function decodeFaultRegister(value,register) {
 const number=numericReading(value);
 if(!Number.isInteger(number)||number<0||number>65535)return null;
 const messages=[];
 for(let bit=0;bit<16;bit++){
  if(!(number & (1<<bit)))continue;
  const matches=proghFaults.filter(fault=>fault.register===register&&fault.bit===bit);
  messages.push({
   bit,codes:matches.map(item=>item.code).join(' / '),
   label:matches.length===1?matches[0].label:matches.length>1?'Mapping niet eenduidig: '+matches.map(item=>item.label).join(' / '):'Onbekende registerbit '+bit,
   ambiguous:matches.length!==1,
   parameters:matches.length===1?contexts[matches[0].code]||[]:[]
  });
 }
 return messages;
}

export function evaluateDashboardRule(rule,data) {
 const item=getDataByKey(data,rule.sourceKey);
 const unavailable={rule,item,available:false,active:false,messages:[]};
 if(!item||item.value==null||item.value===''||typeof item.value==='string'&&!item.value.trim())return unavailable;
 if(rule.decodeRegister){
  if(Number(item.scale??1)!==1)return unavailable;
  const messages=decodeFaultRegister(item.value,Number(rule.register));
  return messages?{rule,item,available:true,active:messages.length>0,messages}:unavailable;
 }
 if(rule.enabledSourceKey){
  const enabled=getDataByKey(data,rule.enabledSourceKey);
  if(!enabled||![0,1,'0','1',false,true].includes(enabled.value))return unavailable;
  if([0,'0',false].includes(enabled.value))return {...unavailable,available:true,paused:true};
 }
 const target=rule.thresholdSourceKey?getDataByKey(data,rule.thresholdSourceKey)?.value:rule.threshold;
 const left=item.dataType==='number'?numericReading(item.value):item.value;
 const right=item.dataType==='number'?numericReading(target):target;
 if(left==null||right==null||!operators[rule.operator])return unavailable;
 return {rule,item,available:true,active:operators[rule.operator](left,right),messages:[]};
}

// Only the card's bound register readings can establish an inactive fault.
// A shared active bit cannot identify which of its possible codes is active.
export function faultCatalogStates(states) {
 return proghFaults.map(fault=>{
  const sources=states.filter(state=>state.rule.decodeRegister&&Number(state.rule.register)===fault.register);
  const signal=sources.flatMap(state=>state.available?state.messages:[]).find(message=>message.bit===fault.bit);
  const status=signal?(signal.ambiguous?'ambiguous':'active')
   :sources.length&&sources.every(state=>state.available)?'inactive':'unknown';
  return {...fault,group:fault.code.match(/^[A-Z]+/)[0],status};
 }).sort((a,b)=>a.code.localeCompare(b.code,'nl',{numeric:true}));
}

export function faultContext(message,rule,data) {
 const allowed=new Set(rule.contextKeys||[]);
 const source=data.find(item=>item.key===rule.sourceKey);
 return data.filter(item=>source&&sourceScope(item)===sourceScope(source)&&allowed.has(item.key)&&message.parameters.includes(parameterCode(item))).map(item=>getDataByKey(data,item.key));
}

// Historical playback never persists browser-time occurrences. It only reports observed data.
export function faultHistory(rule,data,rows,index) {
 const item=data.find(item=>item.key===rule.sourceKey);
 const points=fieldHistory(rows,index,item);
 if(!points.length)return null;
 const dateKey=resolveDatasetDateKey(rows);
 const byTime=new Map(rows.slice(0,index+1).map(row=>[parseDatasetDate(row[dateKey])?.getTime(),row]));
 const active=point=>evaluateDashboardRule(rule,data.map(entry=>({...entry,value:byTime.get(point.time)?.[entry.key]??null})));
 if(!active(points.at(-1)).active)return null;
 let first=points.length-1;
 while(first>0 && active(points[first-1]).available && active(points[first-1]).active)first--;
 return {since:points[first].time,atLeast:first===0||!active(points[first-1]).available};
}
