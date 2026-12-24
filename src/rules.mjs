// Shared pure helpers also embedded in the offline report.
export function numericValue(value,label,min=0,max=Number.MAX_SAFE_INTEGER){
  if(!((typeof value==="number")||(typeof value==="string"&&/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim()))))throw Error(label+" must be numeric.");
  const parsed=Number(value);
  if(!Number.isFinite(parsed)||parsed<min||parsed>max)throw Error(label+" must be between "+min+" and "+max+".");
  return parsed;
}
export function calendarDate(value){
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith("0000"))throw Error("Date must be YYYY-MM-DD.");
  const parsed=new Date(value+"T00:00:00Z");
  if(!Number.isFinite(parsed.valueOf())||parsed.toISOString().slice(0,10)!==value)throw Error("Date must be a valid calendar date.");
  return value;
}
export function recordedHour(value){
  if(value==null||value==="")return null;
  const parsed=numericValue(value,"Hour",0,23);
  if(!Number.isInteger(parsed))throw Error("Hour must be a whole number.");
  return parsed;
}
export function currencyCode(value){
  if(typeof value!=="string"||!/^\s*[A-Za-z]{3}\s*$/.test(value))throw Error("Enter a three-letter currency code.");
  return value.trim().toUpperCase();
}
export function csvCell(value){
  if(value==null)return "";
  if(typeof value==="number")return String(value);
  let text=String(value);
  if(/^[\s\u0000]*[=+\-@]/.test(text)||/^[\t\r\n]/.test(text))text="'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
}
export function csvFromReadings(readings){
  const header=["date","hour","appliance","watts","runtime_minutes","kwh","source","estimated_cost","notes"];
  return [header.join(","),...readings.map(r=>[r.date,r.hour,r.appliance?.name,r.appliance?.watts,r.runtimeMinutes,r.kwh,r.source,r.cost,r.notes].map(csvCell).join(","))].join("\n");
}
