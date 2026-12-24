import { randomUUID } from "node:crypto";
import { numericValue,calendarDate,recordedHour,currencyCode,csvFromReadings } from "./rules.mjs";

export const DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
export function number(value,label,{min=0,max=Number.MAX_SAFE_INTEGER}={}){return numericValue(value,label,min,max);}
export const validDate=calendarDate;
function id(value,label){if(typeof value!=="string"||!value.trim())throw Error(label+" must have an id.");return value;}
export function createLedger({tariff=0.25,currency="USD",createdAt=new Date().toISOString()}={}){return{version:1,id:randomUUID(),tariff:validateTariff(tariff),currency:currencyCode(currency),createdAt,appliances:[],readings:[]};}
export function validateTariff(value){return number(value,"Tariff",{min:0,max:100});}
export function validateAppliance(input){if(!input||typeof input.name!=="string"||[input.category,input.notes].some(v=>v!=null&&typeof v!=="string"))throw Error("Appliance text fields must be text.");const name=input.name.trim(),watts=number(input.watts,"Power rating",{min:.1,max:100000});if(!name)throw new Error("Appliance name is required.");return{id:id(input.id??randomUUID(),"Appliance"),name,watts,category:String(input.category??"Other").trim()||"Other",notes:String(input.notes??"").trim()||null};}
export function addAppliance(ledger,input){const appliance=validateAppliance(input);if(ledger.appliances.some(item=>item.id===appliance.id||item.name.toLowerCase()===appliance.name.toLowerCase()))throw new Error("An appliance with this name already exists.");return{...ledger,appliances:[...ledger.appliances,appliance]};}
export function energyFromRuntime(watts,minutes){return number(watts,"Power rating",{min:.1,max:100000})*number(minutes,"Runtime",{min:0,max:525600})/60000;}
export function validateReading(input,ledger){if(!input||(input.notes!=null&&typeof input.notes!=="string"))throw Error("Reading notes must be text.");const appliance=ledger.appliances.find(item=>item.id===input.applianceId);if(!appliance)throw new Error("Reading must reference an appliance in this ledger.");const date=validDate(input.date),hour=recordedHour(input.hour);const measured=input.measuredKwh==null||input.measuredKwh===""?null:number(input.measuredKwh,"Measured energy",{min:0,max:100000});const runtimeMinutes=input.runtimeMinutes==null||input.runtimeMinutes===""?null:number(input.runtimeMinutes,"Runtime",{min:0,max:525600});if(measured===null&&runtimeMinutes===null)throw new Error("Enter measured kWh or runtime minutes for an estimate.");const kwh=measured??energyFromRuntime(appliance.watts,runtimeMinutes),source=measured===null?"estimated-from-power-runtime":"measured";return{id:id(input.id??randomUUID(),"Reading"),applianceId:appliance.id,date,hour,runtimeMinutes,measuredKwh:measured,kwh,source,notes:String(input.notes??"").trim()||null};}
export function addReading(ledger,input){const reading=validateReading(input,ledger);if(ledger.readings.some(r=>r.id===reading.id))throw Error("Reading id already exists.");return{...ledger,readings:[...ledger.readings,reading]};}
export function readingCost(reading,tariff){return number(reading.kwh,"Energy")*validateTariff(tariff);}
export function decorateReadings(ledger){const appliances=new Map(ledger.appliances.map(item=>[item.id,item]));return ledger.readings.map(reading=>({...reading,appliance:appliances.get(reading.applianceId),cost:readingCost(reading,ledger.tariff)}));}
export function aggregate(readings,group){const totals=new Map();for(const reading of readings){const key=group(reading);const prior=totals.get(key)??{key,kwh:0,cost:0,measuredKwh:0,estimatedKwh:0,count:0};prior.kwh+=reading.kwh;prior.cost+=reading.cost;prior[reading.source==="measured"?"measuredKwh":"estimatedKwh"]+=reading.kwh;prior.count+=1;totals.set(key,prior);}return[...totals.values()].sort((a,b)=>a.key.localeCompare(b.key));}
export function weekKey(date){const point=new Date(`${validDate(date)}T00:00:00Z`),day=(point.getUTCDay()+6)%7;point.setUTCDate(point.getUTCDate()-day);return point.toISOString().slice(0,10);}
export function summaries(ledger){const readings=decorateReadings(ledger),daily=aggregate(readings,item=>item.date),weekly=aggregate(readings,item=>weekKey(item.date)),monthly=aggregate(readings,item=>item.date.slice(0,7)),byAppliance=aggregate(readings,item=>item.appliance?.name??"Removed appliance"),byHour=aggregate(readings,item=>item.hour===null?"Unspecified":String(item.hour).padStart(2,"0")+":00");const peak=byHour.filter(item=>item.key!=="Unspecified").sort((a,b)=>b.kwh-a.kwh)[0]??null;return{readings,daily,weekly,monthly,byAppliance,byHour,peak};}
export function ledgerCsv(ledger){return csvFromReadings(decorateReadings(ledger));}
export function validateLedger(value){
  if(!value||typeof value!=="object"||value.version!==1)throw Error("Unsupported ledger version.");
  if(!Array.isArray(value.appliances)||!Array.isArray(value.readings))throw Error("Ledger appliances and readings must be arrays.");
  if(typeof value.createdAt!=="string"||!Number.isFinite(Date.parse(value.createdAt)))throw Error("Invalid ledger creation timestamp.");
  const ledger={version:1,id:id(value.id,"Ledger"),tariff:validateTariff(value.tariff),currency:currencyCode(value.currency),createdAt:value.createdAt,appliances:[],readings:[]};
  const applianceIds=new Set(),applianceNames=new Set(),readingIds=new Set();
  for(const input of value.appliances){
    id(input?.id,"Appliance");const appliance=validateAppliance(input);
    if(applianceIds.has(appliance.id)||applianceNames.has(appliance.name.toLowerCase()))throw Error("Duplicate appliance id or name.");
    applianceIds.add(appliance.id);applianceNames.add(appliance.name.toLowerCase());ledger.appliances.push(appliance);
  }
  for(const input of value.readings){
    id(input?.id,"Reading");const reading=validateReading(input,ledger);
    if(readingIds.has(reading.id))throw Error("Duplicate reading id.");
    readingIds.add(reading.id);
    // Do not silently replace persisted observations with changed derived values.
    if(Object.hasOwn(input,"kwh")&&(typeof input.kwh!=="number"||!Number.isFinite(input.kwh)||Math.abs(input.kwh-reading.kwh)>1e-10)||Object.hasOwn(input,"source")&&input.source!==reading.source)throw Error("Reading energy or source is inconsistent with its stated basis.");
    ledger.readings.push(reading);
  }
  return ledger;
}
