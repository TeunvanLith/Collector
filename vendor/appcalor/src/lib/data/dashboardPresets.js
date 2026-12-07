import { proghParameters } from './proghParameters.js';

const ref = (code, aliases = [], required = true) => ({ code, aliases, required });
const field = (label, code, display = 'value', extra = {}, aliases = []) => ({ label, icon: 'activity', display, refs: { sourceKey: ref(code, aliases) }, ...extra });
const pump = (label, code, speed, aliases = [], speedAliases = []) => field(label, code, 'equipment', { icon: 'waves', refs: { sourceKey: ref(code, aliases), commandSourceKey: ref(speed, speedAliases, false) } });
const preset = (id, title, icon, color, description, fields, extra = {}) => ({ id, title, icon, color, description, fields, type: 'metrics', span: 3, ...extra });

export const dashboardPresets = [
 preset('heatpump-flow', 'Warmtepompschema', 'thermometer', 'slate', 'Binnenklimaat boven het CV-circuit, compressor in het midden en bron onder, met temperaturen, ΔT en flowrichting.', [
  {label:'CV',circuitRole:'cv',icon:'radiator',display:'temperaturePair',inputLabel:'Retour',outputLabel:'Aanvoer',deltaDirection:'out-in',notice:'Controleer de meetlocaties van T1/T2. C04 is een buffertemperatuur.',refs:{sourceKey:ref('C70',['cv_in']),returnSourceKey:ref('C69',['cv_out']),flowSourceKey:ref('C13',['cv_flow']),pumpSourceKey:ref('C34',['pump_c4_status'],false),commandSourceKey:ref('C48',['cv_pump_speed'],false),modeSourceKey:ref('P141',['system_mode']),indoorHeatingSourceKey:ref('C17',['thermostat_heating'],false),indoorCoolingSourceKey:ref('C18',['thermostat_cooling'],false),indoorTemperatureSourceKey:ref('C80',['room_temperature'],false),relativeHumiditySourceKey:ref('C81',['room_humidity'],false),dewPointSourceKey:ref('C82',[],false),indoorTargetTemperatureSourceKey:ref('P14',['room_target'],false)}},
  {label:'Compressor',circuitRole:'compressor',icon:'gauge',display:'temperaturePair',inputLabel:'Aanzuig',outputLabel:'Uitlaat',deltaDirection:'out-in',refs:{sourceKey:ref('C03',['compressor_in']),returnSourceKey:ref('C01',['compressor_out']),frequencySourceKey:ref('C27',['compressor_frequency']),frequencyMaximumSourceKey:ref('C53')}},
  {label:'Bron',circuitRole:'source',icon:'waves',display:'temperaturePair',inputLabel:'Bron in',outputLabel:'Bron uit',deltaDirection:'in-out',refs:{sourceKey:ref('C07',['bron_in']),returnSourceKey:ref('C08',['bron_out']),flowSourceKey:ref('C12',['bron_flow']),pumpSourceKey:ref('C36',['bron_pump'],false),commandSourceKey:ref('C49',['bron_pump_speed'],false)}}
 ],{type:'heatpump-flow',span:2}),
 preset('source', 'Bronbewaking', 'waves', 'green', 'Brontemperaturen, flow, pomp en marge tot de antivriesgrens.', [
  { label: 'Broncircuit', icon: 'waves', display: 'temperaturePair', progressZones: { ranges: [] }, inputLabel: 'Bron in', outputLabel: 'Bron uit', deltaDirection: 'in-out', refs: { sourceKey: ref('C07',['bron_in']), returnSourceKey: ref('C08',['bron_out']), flowSourceKey: ref('C12',['bron_flow']), flowMinimumSourceKey: ref('P67',['bron_min_flow']), pumpSourceKey: ref('C36',['bron_pump']), deltaTargetSourceKey: ref('P32',[],false) } },
  field('Marge tot antivriesgrens','C07','margin',{ icon:'shield-check', marginKind:'minimum', notice:'Afstand tot de ingestelde grens; geen gemeten vriespunt.', refs:{ sourceKey:ref('C07',['bron_in']), secondarySourceKey:ref('C08',['bron_out']), referenceSourceKey:ref('P70',['bron_min_temp']) } }),
  pump('Bronpomp','C36','C49',['bron_pump'],['bron_pump_speed']),
  field('Flowswitch bron','C26','status',{options:{0:'Geen contact',1:'Contact'}})
 ]),
 preset('cv', 'CV-circuit', 'radiator', 'red', 'Aanvoer, retour, doel-ΔT en flow ten opzichte van de instelling.', [
  { label:'Aanvoer / retour', icon:'thermometer', display:'temperaturePair', progressZones:{ranges:[]}, inputLabel:'Aanvoer', outputLabel:'Retour', deltaDirection:'in-out', notice:'Controleer de meetlocaties van T1/T2. C04 is een buffertemperatuur.', refs:{sourceKey:ref('C69',['cv_out']),returnSourceKey:ref('C70',['cv_in']),flowSourceKey:ref('C13',['cv_flow']),flowMinimumSourceKey:ref('P65',['cv_min_flow']),pumpSourceKey:ref('C34',['pump_c4_status']),deltaTargetSourceKey:ref('P95')} },
  pump('CV-pomp','C34','C48',['pump_c4_status'],['cv_pump_speed']),
  field('Flowswitch CV','C25','status',{options:{0:'Geen contact',1:'Contact'}}),
  field('Pompmodus','P52','mode',{showSince:false},['pump_mode'])
 ]),
 preset('dhw', 'Tapwater', 'droplets', 'blue', 'Vattemperatuur, doel en eenzijdige hysterese in één overzicht.', [
  {label:'Tapwater / doel',icon:'thermometer',display:'temperature',hysteresisMode:'negative',targetValue:null,refs:{sourceKey:ref('X01',['tapwater_temperature']),targetSourceKey:ref('P144',['tapwater_target']),hysteresisSourceKey:ref('P11',['tapwater_hysteresis'])}},
  field('Tapwater vrijgave','P08','status',{},[]),
  field('Tweede vatsensor','C41','temperature',{targetValue:null,optional:true,refs:{sourceKey:ref('C41',[],false),targetSourceKey:ref('P144',['tapwater_target'])}}),
  field('Maximale instelling','P73'),
  field('Automatisch tapwater','P146','status')
 ]),
 preset('boiler', 'Boiler', 'droplets', 'orange', 'Actuele boilertemperatuur, warmwatervraag en instellingen voor de boiler.', [
  {label:'Boilertemperatuur',icon:'thermometer',display:'temperature',hysteresisMode:'negative',targetValue:null,refs:{sourceKey:ref('X01',['tapwater_temperature']),targetSourceKey:ref('P144',['tapwater_target']),hysteresisSourceKey:ref('P11',['tapwater_hysteresis'])}},
  field('Warmwaterstatus','C19','status',{boilerRole:'status',options:{0:'Actief',1:'Niet actief'}}),
  field('Tweede vatsensor','C41','temperature',{icon:'thermometer',targetValue:null,optional:true,refs:{sourceKey:ref('C41',[],false),targetSourceKey:ref('P144',['tapwater_target'],false)}}),
  field('Hysterese','P11','value',{section:'settings',icon:'activity'},['tapwater_hysteresis'])
 ]),
 preset('legionella', 'Legionella', 'shield-check', 'blue', 'Vrijgave, interval, laatste cyclus en ingestelde vasthoudtijd.', [
  {label:'Legionella',icon:'shield-check',display:'legionella',legionellaScheduleMode:'interval',refs:{legionellaEnabledSourceKey:ref('P100'),legionellaElapsedSourceKey:ref('C37'),legionellaStartHourSourceKey:ref('P61'),legionellaIntervalSourceKey:ref('P60',['legionella_days']),legionellaTemperatureSourceKey:ref('P63',['legionella_target']),legionellaDurationSourceKey:ref('P62',['legionella_duration'])}},
  field('Actuele vattemperatuur','X01','value',{icon:'thermometer'},['tapwater_temperature'])
 ]),
 preset('dewpoint', 'Koeling en dauwpunt', 'snowflake', 'cyan', 'Vloertemperatuur, dauwpunt en de gemeten temperatuurmarge.', [
  field('Marge vloer / dauwpunt','C15','margin',{icon:'shield-check',notice:'Gebruik sensoren uit dezelfde ruimte. Een positieve marge is geen garantie tegen condensatie.',refs:{sourceKey:ref('C15'),referenceSourceKey:ref('C82')}}),
  field('Dauwpunt','C82','value',{icon:'droplets'}),
  field('Ruimte / doel','C80','temperature',{icon:'house',targetValue:null,refs:{sourceKey:ref('C80',['room_temperature']),targetSourceKey:ref('P14')} }),
  field('Luchtvochtigheid','C81','value',{icon:'droplets'},['room_humidity']),
  field('Koelwater uit','C05'), field('Doel koelen','P142','value',{},['target_cooling'])
 ]),
 preset('operation', 'Bedrijfsoverzicht', 'circle-power', 'purple', 'Ingestelde modus, thermostaatsignalen en gemeten activiteit.', [
  field('Ingestelde modus','P141','mode',{},['system_mode']),
  field('Aan/uit-instelling','P140','value',{notice:'Codering eerst bij de regelaar bevestigen.'}),
  field('Thermostaat verwarmen','C17','equipment',{},['thermostat_heating']),
  field('Thermostaat koelen','C18','equipment',{},['thermostat_cooling']),
  field('Compressorfrequentie','C27','value',{icon:'gauge'},['compressor_frequency']),
  pump('CV-pomp','C34','C48',['pump_c4_status'],['cv_pump_speed']),
  pump('Bronpomp','C36','C49',['bron_pump'],['bron_pump_speed'])
 ]),
 preset('energy', 'Energie en rendement', 'chart-no-axes-column-increasing', 'amber', 'Actuele temperaturen, stroom en rendement; energie en draaiuren apart per periode.', [
  field('T1','C69','value',{icon:'thermometer',energyGroup:'heat'},['heat_in']),
  field('T2','C70','value',{icon:'thermometer',energyGroup:'heat'},['heat_out']),
  field('ΔT','C71','value',{icon:'thermometer',energyGroup:'heat'},['heat_delta']),
  field('Stroom compressor','C09','value',{icon:'zap',energyGroup:'electric'},['compressor_current']),
  field('Stroom totaal','C66','value',{icon:'zap',energyGroup:'electric'}),
  field('Spanning','C65','value',{icon:'zap',energyGroup:'electric'}),
  field('Actief vermogen','C68','power',{icon:'zap',energyGroup:'electric',notice:'Alleen als actueel vermogen getoond wanneer de gekoppelde eenheid W of kW is. C68 kan ook een energieteller zijn.'}),
  field('COP / EER regelaar','C42','value',{icon:'gauge',notice:'Gerapporteerde momentwaarde; geen perioderendement.'}),
  field('Geleverde warmte','C73','counter',{icon:'flame',notice:'Totaalstand van de warmtemeter. Periodewaarden zijn verschillen tussen beschikbare meetmomenten.'},['delivered_heat']),
  field('Geleverde koeling','C74','counter',{icon:'snowflake',notice:'Totaalstand van de koeltemeter. Periodewaarden zijn verschillen tussen beschikbare meetmomenten.'},['delivered_cooling']),
  field('Watervolume','C77','counter',{icon:'droplets',notice:'Totaalstand van de watermeter. Periodewaarden zijn verschillen tussen beschikbare meetmomenten.'},['delivered_water']),
  field('Warmtemeteralarm','C75','value',{icon:'triangle-alert'}),
  field('Compressoruren','C61','counter',{icon:'clock',energyGroup:'cumulative'},['compressor_hours']),
 ]),
 preset('compressor', 'Compressor', 'gauge', 'amber', 'Actuele frequentie ten opzichte van de driverlimiet, met metingen boven en instellingen onder.', [
  field('Frequentie','C27','value',{icon:'gauge',compressorRole:'frequency'},['compressor_frequency']),
  field('Maximale driverfrequentie','C53','value',{icon:'gauge',compressorRole:'maximum'}),
  field('Compressorstroom','C09','value',{icon:'zap'},['compressor_current']),
  field('Uitlaattemperatuur','C01','value',{icon:'thermometer'},['compressor_out']),
  field('Aanzuigtemperatuur','C03','value',{icon:'thermometer'},['compressor_in']),
  field('IPM-temperatuur','C60','value',{icon:'thermometer'}),
  field('Looptijdteller (ruw)','C61','value',{icon:'clock',notice:'Controleer de urencodering van de regelaar.'},['compressor_hours']),
  field('Uitschakelcode','C52','value',{icon:'triangle-alert'}),
  field('Olieretour','C43','status',{options:{0:'Uit',1:'Aan'}}),
  field('Maximaal toerental','P27','value',{section:'settings',notice:'Bereik: 55–100%.'}),
  field('Begrenzing tapwater','P47','value',{section:'settings',notice:'Ruwe instelling 2–10 komt overeen met 20–100% van de maximale frequentie.'}),
  field('Frequentieregeling','P75','status',{section:'settings',options:{0:'Handmatig',1:'Automatisch'}}),
  field('Vaste werkfrequentie','P74','value',{section:'settings',notice:'Debug-instelling: 10–100 Hz. Alleen bedoeld voor handmatige frequentieregeling.'}),
  field('Minimale verwarmingsfrequentie','P110','value',{section:'settings',notice:'Bereik: 30–50 Hz.'}),
  field('Frequentieregelmethode','P07','status',{section:'settings',options:{0:'Methode 1',1:'Methode 2'}})
 ],{type:'compressor'}),
 preset('compressor-v2', 'Compressor v2', 'gauge', 'amber', 'Gedetailleerd compressorschema met zuig- en perszijde, frequentie en bedrijfsmetingen.', [
  field('Frequentie','C27','value',{icon:'gauge',compressorRole:'frequency'},['compressor_frequency']),
  field('Maximale driverfrequentie','C53','value',{icon:'gauge',compressorRole:'maximum'}),
  field('Compressorstroom','C09','value',{icon:'zap'},['compressor_current']),
  field('Uitlaattemperatuur','C01','value',{icon:'thermometer'},['compressor_out']),
  field('Aanzuigtemperatuur','C03','value',{icon:'thermometer'},['compressor_in']),
  field('IPM-temperatuur','C60','value',{icon:'thermometer'}),
  field('Looptijdteller (ruw)','C61','value',{icon:'clock',notice:'Controleer de urencodering van de regelaar.'},['compressor_hours']),
  field('Uitschakelcode','C52','value',{icon:'triangle-alert'}),
  field('Olieretour','C43','status',{options:{0:'Uit',1:'Aan'}}),
  field('Maximaal toerental','P27','value',{section:'settings',notice:'Bereik: 55–100%.'}),
  field('Begrenzing tapwater','P47','value',{section:'settings',notice:'Ruwe instelling 2–10 komt overeen met 20–100% van de maximale frequentie.'}),
  field('Frequentieregeling','P75','status',{section:'settings',options:{0:'Handmatig',1:'Automatisch'}}),
  field('Vaste werkfrequentie','P74','value',{section:'settings',notice:'Debug-instelling: 10–100 Hz. Alleen bedoeld voor handmatige frequentieregeling.'}),
  field('Minimale verwarmingsfrequentie','P110','value',{section:'settings',notice:'Bereik: 30–50 Hz.'}),
  field('Frequentieregelmethode','P07','status',{section:'settings',options:{0:'Methode 1',1:'Methode 2'}})
 ],{type:'compressor-v2',span:2}),
 preset('auxiliary', 'Bijverwarming', 'zap', 'orange', 'Bijdrage van de heater naast functie, grens en nominale instelling.', [
  field('Functie bijverwarming','P56','mode',{showSince:false}),field('Heatercompensatie','C62'),field('Ondersteunende heater','C72'),
  field('Nominaal AC-element','P103'),field('Startvertraging','P40'),field('SSR-opbouwtijd','P41'),
  field('Buitengrens CV-heater','P57'),field('Buitengrens DHW-heater','P55'),field('Buitengrens tweede bron','P58')
 ],{technical:true}),
 preset('night', 'Nachtmodus', 'clock', 'purple', 'Inschakeling en tijdvenster, ook over middernacht.', [
  {label:'Nachtvenster',icon:'clock',display:'schedule',refs:{sourceKey:ref('P81'),startHourSourceKey:ref('P82'),endHourSourceKey:ref('P83')}},field('Compressorfrequentie','C27','value',{},['compressor_frequency'])
 ]),
 preset('curve', 'Automatische verwarming', 'sun', 'red', 'Buitentemperatuur, automatische regeling en ingestelde begrenzing.', [
  field('Buitentemperatuur','C02','value',{},['ambient_temperature']),field('Automatische regeling','P145','status'),field('Ingesteld verwarmingsdoel','P143','value',{},['target_heating']),field('AU-maximum','P48'),field('AU-offset','P49')
 ],{technical:true}),
 preset('defrost', 'Luchtbron en ontdooien', 'wind', 'cyan', 'Ventilator en ontdooi-instellingen voor luchtbroninstallaties.', [
  field('Buitentemperatuur','C02','value',{},['ambient_temperature']),field('Ventilator','C29','equipment'),field('Ventilator 1','C45'),field('Ventilator 2','C46'),field('Starttemperatuur ontdooien','P35'),field('Eindtemperatuur ontdooien','P38'),field('Eerste interval','P37'),field('Intervalfactor','P36')
 ],{technical:true,note:'Alleen voor luchtbroninstallaties. Deze instellingen bewijzen geen actieve ontdooicyclus.'}),
 preset('refrigerant', 'Koudemiddelcircuit', 'activity', 'slate', 'Temperaturen, drukschakelaars en expansieventielen voor service.', [
  field('Uitlaat','C01'),field('Aanzuig','C03'),field('Hogedrukmeting','C10'),field('Lagedrukmeting','C11'),field('Hogedrukschakelaar','C22','status'),field('Lagedrukschakelaar','C23','status'),field('Expansieventiel 1','C39'),field('Expansieventiel 2','C40'),field('Druktransmitters ingesteld','P94','status',{options:{0:'Niet gebruikt',1:'Gebruikt'}})
 ],{technical:true,note:'Drukmetingen alleen interpreteren wanneer passende transmitters aanwezig zijn.'}),
 preset('solar', 'Solar en warmteterugwinning', 'sun', 'orange', 'Temperatuur en functie-instellingen voor aanwezige opties.', [field('Solartemperatuur','C06'),field('Warmteterugwinning','P105','status'),field('G4-functie','P06'),field('G3-functie','P50')],{technical:true,note:'Controleer eerst de hydraulische uitvoering en kleptoewijzing.'}),
 preset('sg', 'SG Ready instellingen', 'plug', 'green', 'Ruwe SG Ready-configuratie en advies- en commandotemperaturen.', [field('SG Ready-configuratie','P112'),field('Koelen advies','P113'),field('Koelen commando','P114'),field('Verwarmen advies','P115'),field('Verwarmen commando','P116'),field('Tapwater advies','P117'),field('Tapwater commando','P118')],{technical:true,note:'De actieve SG Ready-toestand is zonder bitdefinitie onbekend.'}),
 preset('faults', 'Storingen', 'triangle-alert', 'slate', 'Foutregisters met bitstatussen en omschrijvingen.', [],{type:'faults'})
];

export function parameterCode(item) {
 const raw = String(item?.parameter || item?.key || '');
 return raw.replace(/^[A-D]-/i,'').match(/(?:^|:)([CPX]\d+)$/i)?.[1].toUpperCase() || '';
}
export function sourceScope(item) {
 if (item?.labels && Object.keys(item.labels).length) return JSON.stringify(Object.fromEntries(Object.entries(item.labels).sort(([a],[b])=>a.localeCompare(b))));
 return String(item?.key || '').match(/^([A-D])-/i)?.[1].toUpperCase() || 'main';
}
export function presetScopes(data) {
 return [...new Set(data.map(sourceScope))].map(id=>({id,label:id==='main'?'Huidige meetbron':id.length===1?'Dataset '+id:id}));
}
function resolveRef(binding,data,scope) {
 const candidates=data.filter(item=>sourceScope(item)===scope);
 for (const alias of binding.aliases) { const matches=candidates.filter(item=>item.key===alias); if(matches.length===1)return matches[0].key; }
 const matches=candidates.filter(item=>parameterCode(item)===binding.code);
 return matches.length===1?matches[0].key:'';
}
export function createPresetCard(id,data,scope='main',makeId=()=>crypto.randomUUID()) {
 const template=dashboardPresets.find(item=>item.id===id);
 if(!template)throw new Error('Onbekend dashboardblok');
 const card={id:makeId(),type:template.type,title:template.title,icon:template.icon,color:template.color,span:template.span,kpiStyle:'calm',presetId:id,parameterProfile:'progh',note:template.note||'',fields:[],rules:[]};
 card.fields=template.fields.map(({refs,...config})=>({...config,id:makeId(),bindingHints:refs,...Object.fromEntries(Object.entries(refs).map(([key,binding])=>[key,resolveRef(binding,data,scope)]))}));
 if(id==='faults')card.rules=Array.from({length:4},(_,i)=>({id:makeId(),sourceKey:resolveRef(ref('X0'+(i+4),['error_'+(i+1)]),data,scope),label:'Foutregister '+(283+i),operator:'!=',threshold:0,severity:'error',register:283+i,decodeRegister:true,bindingHints:{sourceKey:ref('X0'+(i+4),['error_'+(i+1)])},contextKeys:[]}));
 return normalizePresetLayout(card,data);
}
// Update preset defaults once, preserving bindings and unrelated/custom fields.
export function normalizePresetLayout(card,data) {
 if(card.presetId==='faults' && card.type==='faults') {
  // The ProGH fault catalog covers 283–286. Keep this correction local to
  // the preset, including old saved cards, without changing stored readings.
  const removed=(card.rules??[]).filter(rule=>rule.decodeRegister&&[287,288].includes(Number(rule.register)));
  const rules=(card.rules??[]).filter(rule=>!removed.includes(rule)).map(rule=>{
   if(!rule.decodeRegister||![283,284,285,286].includes(Number(rule.register))||!rule.contextKeys)return rule;
   // Older presets bound the entire catalog as context. Bit decoding only needs
   // the register itself; do not turn those implicit bindings into read requests.
   return {...rule,contextKeys:[]};
  });
  return {...card,rules};
 }
 if(card.presetId==='boiler' && card.type==='metrics' && card.boilerLayoutVersion!==1) {
  const fields=(card.fields??[]).filter(field=>!['P73','P146'].includes(field.bindingHints?.sourceKey?.code)).map(field=>field.bindingHints?.sourceKey?.code==='C19'?{...field,boilerRole:'status',options:{0:'Actief',1:'Niet actief'}}:field);
  const temperature=fields.find(field=>field.bindingHints?.hysteresisSourceKey?.code==='P11');
  if(temperature && !fields.some(field=>field.bindingHints?.sourceKey?.code==='P11')) {
   fields.push({id:card.id+'-hysteresis',label:'Hysterese',icon:'activity',display:'value',section:'settings',sourceKey:temperature.hysteresisSourceKey??'',bindingHints:{sourceKey:{...temperature.bindingHints.hysteresisSourceKey}}});
  }
  return {...card,boilerLayoutVersion:1,showSecondTankSensor:card.showSecondTankSensor===true,fields};
 }
 if(card.presetId==='energy' && card.type==='metrics' && card.energyLayoutVersion!==1 && data) {
  const template=dashboardPresets.find(item=>item.id==='energy');
  const fields=[...(card.fields??[])];
  const scopes=[...new Set(fields.map(field=>data.find(item=>item.key===field.sourceKey)).filter(Boolean).map(sourceScope))];
  for(const {refs,...config} of template.fields.filter(field=>['C69','C70','C71','C09','C66','C65','C61'].includes(field.refs.sourceKey.code))) {
   if(fields.some(field=>field.bindingHints?.sourceKey?.code===refs.sourceKey.code))continue;
   fields.push({...config,id:card.id+'-'+refs.sourceKey.code,bindingHints:refs,sourceKey:scopes.length===1?resolveRef(refs.sourceKey,data,scopes[0]):''});
  }
  return {...card,energyLayoutVersion:1,fields};
 }
 const original=['C42','C73','C74','C68','C75','C77'];
 if(card.presetId!=='energy'||card.type!=='metrics'||card.fields?.length!==original.length||!original.every((code,index)=>card.fields[index].bindingHints?.sourceKey?.code===code))return card;
 const [cop,heat,cooling,...rest]=card.fields;
 return {...card,fields:[heat,cooling,cop,...rest]};
}
// Units determine whether C68 is instantaneous power or an accumulated energy reading.
// Never subtract an unverified, potentially compound days/hours runtime encoding.
export function energyReadout(field,item) {
 const code=field.bindingHints?.sourceKey?.code;
 const unit=String(item?.unit??'').trim().toLowerCase();
 if(code==='C68' && ['wh','kwh'].includes(unit))return {...field,label:'Elektrische energie',display:'counter',energyGroup:'cumulative',notice:'Totaalstand van de elektriciteitsmeter.'};
 if(code==='C61' && !['h','uur','uren','hour','hours'].includes(unit))return {...field,label:'Compressorlooptijd (ruw)',display:'value',energyGroup:'cumulative',notice:'Urencodering nog niet bevestigd; deze ruwe totaalstand verandert niet met de periodekeuze.'};
 return {...field,energyGroup:field.energyGroup??(field.display==='counter'?'cumulative':['C69','C70','C71'].includes(code)?'heat':['C09','C66','C65','C68'].includes(code)?'electric':'other')};
}
export function missingPresetBindings(card,data) {
 const keys=new Set(data.map(item=>item.key));
 return [...(card.fields||[]),...(card.rules||[])].flatMap(item=>Object.entries(item.bindingHints||{}).filter(([property,hint])=>hint.required&&!keys.has(item[property])).map(([property,hint])=>({id:item.id+property,label:hint.code,property})));
}
// Complete only new bindings on older flow cards; explicit choices (including empty) win.
// This is a presentation copy, never a mutation of saved dashboard data.
export function heatPumpBindings(card,data) {
 if(card.type!=='heatpump-flow'||card.presetId!=='heatpump-flow')return card;
 const template=dashboardPresets.find(item=>item.id==='heatpump-flow');
 return {...card,fields:(card.fields||[]).map(field=>{
  const properties=field.circuitRole==='compressor'?['frequencySourceKey','frequencyMaximumSourceKey']:field.circuitRole==='cv'?['pumpSourceKey','commandSourceKey','modeSourceKey','indoorHeatingSourceKey','indoorCoolingSourceKey','indoorTemperatureSourceKey','relativeHumiditySourceKey','indoorTargetTemperatureSourceKey','dewPointSourceKey']:['pumpSourceKey','commandSourceKey'];
  const refs=template.fields.find(item=>item.circuitRole===field.circuitRole)?.refs;
  if(!refs)return field;
  const anchors=[field.sourceKey,field.returnSourceKey].map(key=>data.find(item=>item.key===key)).filter(Boolean);
  const scopes=[...new Set(anchors.map(sourceScope))];
  const completed={...field,bindingHints:{...field.bindingHints}};
  for(const property of properties){
   const hint=refs[property];
   completed.bindingHints[property]=property==='pumpSourceKey'?{...(field.bindingHints?.[property]??hint),required:false}:field.bindingHints?.[property]??hint;
   completed[property]=Object.hasOwn(field,property)?field[property]:scopes.length===1?resolveRef(hint,data,scopes[0]):'';
  }
  return completed;
 })};
}
// Presentation-only defaults. Stored data and central definitions are never overwritten.
export function presetCatalog(card,data) {
 card=heatPumpBindings(normalizePresetLayout(card,data),data);
 if(card.parameterProfile!=='progh')return data;
 const used=new Set([...(card.fields||[]),...(card.rules||[])].flatMap(item=>[...Object.entries(item).filter(([key])=>key==='sourceKey'||key.endsWith('SourceKey')).map(([,value])=>value),...(item.contextKeys||[])]));
 return data.map(item=>{
  if(!used.has(item.key))return item;
  const definition=proghParameters[parameterCode(item)];
  if(!definition)return item;
  if(item.definitionKey)return definition.access==='read'?{...item,access:'read'}:item;
  const useDefaults=!item.unit && (!item.scale || item.scale===1);
  return {...item,unit:item.unit||definition.unit||'',scale:useDefaults?(definition.scale||item.scale||1):item.scale,label:item.label===item.parameter||item.label===item.key?definition.label:item.label,valueLabels:Object.keys(item.valueLabels||{}).length?item.valueLabels:definition.valueLabels||{},parameterWarning:definition.warning||'',access:definition.access==='read'?'read':item.access};
 });
}

export function presetNotices(card,data) {
 if(!card.presetId)return [];
 const notices=[];
 const missing=missingPresetBindings(card,data);
 if(missing.length)notices.push({tone:'neutral',text:'Nog te koppelen: '+[...new Set(missing.map(item=>item.label))].join(', ')});
 if(card.note)notices.push({tone:'neutral',text:card.note});
 if(card.presetId==='energy'){
  const fieldKeys=new Set((card.fields||[]).map(item=>item.sourceKey).filter(Boolean));
  const scopes=new Set(data.filter(item=>fieldKeys.has(item.key)).map(sourceScope));
  const suspect=data.some(item=>scopes.has(sourceScope(item))&&((parameterCode(item)==='C75'&&item.value!=null&&item.value!==''&&Number.isFinite(Number(item.value))&&Number(item.value)!==0)||(parameterCode(item)==='X07'&&Number.isInteger(Number(item.value))&&(Number(item.value)&(4|8|16|64|128|256)))));
  if(suspect)notices.push({tone:'warning',text:'Meterstoring gemeld. Getoonde meterwaarden en periodeverschillen zijn mogelijk onbetrouwbaar.'});
 }
 return notices;
}
