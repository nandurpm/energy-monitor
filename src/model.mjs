/*
 * ============================================================
 * FILE: model.mjs
 * PURPOSE: Defines Personal Energy Monitor's domain model, validation rules, calculations, and aggregation helpers.
 * ============================================================
 */

import { randomUUID } from "node:crypto";

const datePattern=/^\d{4}-\d{2}-\d{2}$/;
export const DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
export function number(value,label,{min=0,max=Number.MAX_SAFE_INTEGER}={}){const parsed=Number(value);if(!Number.isFinite(parsed)||parsed<min||parsed>max)throw new Error(`${label} must be between ${min} and ${max}.`);return parsed;}
export function validDate(value){if(!datePattern.test(String(value))||Number.isNaN(Date.parse(`${value}T00:00:00Z`)))throw new Error("Date must be YYYY-MM-DD.");return String(value);}
export function createLedger({tariff=0.25,currency="USD",createdAt=new Date().toISOString()}={}){return{version:1,id:randomUUID(),tariff:validateTariff(tariff),currency:String(currency||"USD").toUpperCase().slice(0,8),createdAt,appliances:[],readings:[]};}
export function validateTariff(value){return number(value,"Tariff",{min:0,max:100});}
export function validateAppliance(input){const name=String(input.name??"").trim(),watts=number(input.watts,"Power rating",{min:.1,max:100000});if(!name)throw new Error("Appliance name is required.");return{id:input.id??randomUUID(),name,watts,category:String(input.category??"Other").trim()||"Other",notes:String(input.notes??"").trim()||null};}
export function addAppliance(ledger,input){const appliance=validateAppliance(input);if(ledger.appliances.some(item=>item.name.toLowerCase()===appliance.name.toLowerCase()))throw new Error("An appliance with this name already exists.");return{...ledger,appliances:[...ledger.appliances,appliance]};}
export function energyFromRuntime(watts,minutes){return number(watts,"Power rating",{min:.1,max:100000})*number(minutes,"Runtime",{min:0,max:525600})/60000;}
export function validateReading(input,ledger){const appliance=ledger.appliances.find(item=>item.id===input.applianceId);if(!appliance)throw new Error("Reading must reference an appliance in this ledger.");const date=validDate(input.date),hour=input.hour==null||input.hour===""?null:number(input.hour,"Hour",{min:0,max:23});const measured=input.measuredKwh==null||input.measuredKwh===""?null:number(input.measuredKwh,"Measured energy",{min:0,max:100000});const runtimeMinutes=input.runtimeMinutes==null||input.runtimeMinutes===""?null:number(input.runtimeMinutes,"Runtime",{min:0,max:525600});if(measured===null&&runtimeMinutes===null)throw new Error("Enter measured kWh or runtime minutes for an estimate.");const kwh=measured??energyFromRuntime(appliance.watts,runtimeMinutes),source=measured===null?"estimated-from-power-runtime":"measured";return{id:input.id??randomUUID(),applianceId:appliance.id,date,hour,runtimeMinutes,measuredKwh:measured,kwh,source,notes:String(input.notes??"").trim()||null};}
export function addReading(ledger,input){return{...ledger,readings:[...ledger.readings,validateReading(input,ledger)]};}
export function readingCost(reading,tariff){return reading.kwh*validateTariff(tariff);}
export function decorateReadings(ledger){const appliances=new Map(ledger.appliances.map(item=>[item.id,item]));return ledger.readings.map(reading=>({...reading,appliance:appliances.get(reading.applianceId),cost:readingCost(reading,ledger.tariff)}));}
export function aggregate(readings,group){const totals=new Map();for(const reading of readings){const key=group(reading);const prior=totals.get(key)??{key,kwh:0,cost:0,measuredKwh:0,estimatedKwh:0,count:0};prior.kwh+=reading.kwh;prior.cost+=reading.cost;prior[reading.source==="measured"?"measuredKwh":"estimatedKwh"]+=reading.kwh;prior.count+=1;totals.set(key,prior);}return[...totals.values()].sort((a,b)=>a.key.localeCompare(b.key));}
export function weekKey(date){const point=new Date(`${date}T00:00:00Z`),day=(point.getUTCDay()+6)%7;point.setUTCDate(point.getUTCDate()-day);return point.toISOString().slice(0,10);}
export function summaries(ledger){const readings=decorateReadings(ledger),daily=aggregate(readings,item=>item.date),weekly=aggregate(readings,item=>weekKey(item.date)),monthly=aggregate(readings,item=>item.date.slice(0,7)),byAppliance=aggregate(readings,item=>item.appliance?.name??"Removed appliance"),byHour=aggregate(readings,item=>item.hour===null?"Unspecified":String(item.hour).padStart(2,"0")+":00");const peak=[...byHour].sort((a,b)=>b.kwh-a.kwh)[0]??null;return{readings,daily,weekly,monthly,byAppliance,byHour,peak};}
export function ledgerCsv(ledger){const header=["date","hour","appliance","watts","runtime_minutes","kwh","source","estimated_cost","notes"];const cell=value=>JSON.stringify(value??"");return[header.join(","),...decorateReadings(ledger).map(reading=>[reading.date,reading.hour,reading.appliance?.name,reading.appliance?.watts,reading.runtimeMinutes,reading.kwh,reading.source,reading.cost,reading.notes].map(cell).join(","))].join("\n");}
export function validateLedger(value){let ledger=createLedger(value);ledger={...ledger,id:String(value.id??ledger.id),createdAt:value.createdAt??ledger.createdAt,appliances:(value.appliances??[]).map(validateAppliance)};return{...ledger,readings:(value.readings??[]).map(reading=>validateReading(reading,ledger))};}
