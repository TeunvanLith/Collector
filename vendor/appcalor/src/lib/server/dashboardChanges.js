import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { definitionFields } from '../utils/dashboardDefinitions.js';
import { parseGraphRows, resolveDatasetDateKey } from '../utils/dashboardDataset.js';
export const timelineSchema=z.array(z.object({id:z.string().min(1).max(100),sourceKey:z.string().min(1).max(300),label:z.string().trim().min(1).max(80),kind:z.enum(['running','fault','equals','notEquals','above','below']),activeValue:z.number().finite(),color:z.enum(['teal','blue','amber','purple','rose']).optional()}).strict()).max(6);
const text=value=>value===undefined?'—':JSON.stringify(value)?.slice(0,500)??'—';
const different=(a,b)=>JSON.stringify(a)!==JSON.stringify(b);
export function changeEntry(kind,key,label,before,after,actor,extra={}) {
 return {id:randomUUID(),at:new Date().toISOString(),actor:String(actor||'Onbekend').slice(0,160),kind,key:String(key).slice(0,300),label:String(label||key).slice(0,160),before:text(before),after:text(after),...extra};
}
export function configChanges(before,after,actor) {
 if(!before)return [];
 const events=[];
 for(const [key,value] of Object.entries(after.values||{}))if(Object.hasOwn(before.values||{},key)&&different(before.values[key],value))events.push(changeEntry('Voorbeeldwaarde (ruw)',key,after.catalog?.[key]?.label,before.values[key],value,actor));
 for(const [key,settings] of Object.entries(after.catalog||{}))if(before.catalog?.[key])for(const field of definitionFields)if(different(before.catalog[key][field],settings[field]))events.push(changeEntry('Dashboardinstelling',key,(settings.label||key)+' · '+field,before.catalog[key][field],settings[field],actor));
 for (const card of Array.isArray(after.cards) ? after.cards : []) {
  const previousCard = (Array.isArray(before.cards) ? before.cards : []).find(item => item?.id === card?.id);
  const previousFields = Array.isArray(previousCard?.fields) ? previousCard.fields : [];
  for (const field of Array.isArray(card?.fields) ? card.fields : []) {
   const previous = previousFields.find(item => item?.id === field?.id);
   if (previous && field && different(previous.targetValue, field.targetValue)) events.push(changeEntry('Dashboarddoel', field.id, field.label, previous.targetValue, field.targetValue, actor));
  }
 }
 return boundedChanges(events,actor);
}
export function datasetChanges(before,updates,actor) {
 if(typeof updates.outputText!=='string'||updates.outputText===before.outputText)return [];
 const oldRows=parseGraphRows(before),newRows=parseGraphRows({...before,outputText:updates.outputText});
 // Reimports, calculated columns and reordering are dataset replacements, not observed device changes.
 const dateKey=resolveDatasetDateKey(oldRows);
 if(oldRows.length!==newRows.length||oldRows.some((row,i)=>JSON.stringify(Object.keys(row).sort())!==JSON.stringify(Object.keys(newRows[i]).sort())||dateKey&&row[dateKey]!==newRows[i][dateKey]))return [changeEntry('Dataset vervangen','dataset','Meetreeks',oldRows.length+' rijen',newRows.length+' rijen',actor)];
 const events=[];let changedCount=0;
 for(let i=0;i<newRows.length;i++)for(const [key,value] of Object.entries(newRows[i]))if(key!==dateKey&&different(oldRows[i][key],value)){changedCount++;if(events.length<99)events.push(changeEntry('Meetreekswaarde (ruw)',key,before.dashboardConfig?.catalog?.[key]?.label,oldRows[i][key],value,actor,{sampleAt:String(newRows[i][dateKey]||'').slice(0,80)}));}
 if(changedCount>99)events.push(changeEntry('Overige wijzigingen','summary','Overige wijzigingen',null,(changedCount-99)+' aanvullende wijzigingen',actor));
 return events;
}
export function definitionChanges(before,after,key,installation,actor) {
 return definitionFields.filter(field=>different(before?.[field],after[field])).map(field=>changeEntry(installation?'Installatie-instelling':'Centrale definitie',key,key+' · '+field,before?.[field],after[field],actor));
}
function boundedChanges(events,actor) {
 return events.length<=100?events:[...events.slice(0,99),changeEntry('Overige wijzigingen','summary','Overige wijzigingen',null,(events.length-99)+' aanvullende wijzigingen',actor)];
}
export function historyPush(events) {return events.length?{$push:{dashboardHistory:{$each:events,$slice:-200}}}:{};}
