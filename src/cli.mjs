#!/usr/bin/env node
import { mkdir,readFile,stat,writeFile,realpath } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname,resolve } from "node:path";
import { addAppliance,addReading,createLedger,ledgerCsv } from "./model.mjs";
import { reportHtml,writeReport } from "./report.mjs";
import { loadLedger,saveLedger } from "./store.mjs";
const usage=`Personal Energy Monitor — local electricity estimates\n\nUsage:\n  energy-monitor create [--tariff 0.25] [--currency USD] [--out data/ledger.json]\n  energy-monitor appliance --ledger data/ledger.json --name NAME --watts 60 [--category Other]\n  energy-monitor record --ledger data/ledger.json --appliance ID --date YYYY-MM-DD [--measured-kwh 1.2 | --runtime-minutes 90] [--hour 18]\n  energy-monitor demo [--out reports/demo]\n  energy-monitor export --ledger data/ledger.json --format json|csv|html --out PATH\n  energy-monitor serve <report-directory> [--port 4055]`;
function parse(args){const values=new Map(),positional=[];for(let i=0;i<args.length;i+=1){const token=args[i];if(token==="--")continue;if(!token.startsWith("--")){positional.push(token);continue;}const[key,inline]=token.split("=",2);values.set(key,inline??args[++i]);}return{values,positional};}const get=(input,key,fallback)=>input.values.get(key)??fallback;const print=value=>process.stdout.write(`${JSON.stringify(value,null,2)}\n`);
async function serve(directory,port){
  if(!Number.isInteger(port)||port<0||port>65535)throw Error("Invalid port.");
  const root=await realpath(resolve(directory)),assets=new Map();
  for(const [name,type] of [["energy-monitor-report.html","text/html; charset=utf-8"],["energy-ledger.json","application/json; charset=utf-8"],["energy-readings.csv","text/csv; charset=utf-8"]]){
    try{const file=await realpath(resolve(root,name));if(dirname(file)!==root)throw Error("Report asset must reside inside the selected directory.");assets.set("/"+name,[type,await readFile(file)]);}
    catch(error){if(name==="energy-monitor-report.html"||error.code!=="ENOENT")throw error;}
  }
  const server=createServer((req,res)=>{
    if(!["GET","HEAD"].includes(req.method)){res.writeHead(405,{Allow:"GET, HEAD"});res.end();return;}
    const path=new URL(req.url||"/","http://localhost").pathname,asset=assets.get(path==="/"?"/energy-monitor-report.html":path);
    if(!asset){res.writeHead(404);res.end("Report not found");return;}
    const [type,body]=asset;res.writeHead(200,{"Content-Type":type,"Content-Length":body.length,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});res.end(req.method==="HEAD"?undefined:body);
  });
  server.on("error",error=>{process.stderr.write(error.message+"\n");process.exitCode=1;});
  server.listen(port,"127.0.0.1",()=>print({url:"http://127.0.0.1:"+server.address().port,scope:"localhost only"}));
}
async function assertSeparateOutput(input,output){
  const source=await stat(input);
  const existing=await stat(output).catch(error=>{if(error.code==="ENOENT")return null;throw error;});
  if(existing&&((await realpath(input))===(await realpath(output))||(source.ino!==0&&source.dev===existing.dev&&source.ino===existing.ino)))throw Error("Export must not overwrite the source ledger.");
}
async function main(){const[command,...args]=process.argv.slice(2);if(!command||command==="help"||command==="--help")return process.stdout.write(`${usage}\n`);const input=parse(args);if(command==="serve")return serve(input.positional[0]??"reports/demo",Number(get(input,"--port",process.env.PORT??"4055")));if(command==="create"){const ledger=createLedger({tariff:get(input,"--tariff","0.25"),currency:get(input,"--currency","USD")}),out=await saveLedger(get(input,"--out","data/ledger.json"),ledger,{overwrite:false});return print({ledger:out,tariff:ledger.tariff,currency:ledger.currency});}if(command==="appliance"){const file=get(input,"--ledger","");if(!file)throw new Error("--ledger is required.");const next=addAppliance(await loadLedger(file),{name:get(input,"--name",""),watts:get(input,"--watts",""),category:get(input,"--category","Other")}),out=await saveLedger(file,next);return print({ledger:out,appliance:next.appliances.at(-1)});}if(command==="record"){const file=get(input,"--ledger","");if(!file)throw new Error("--ledger is required.");const next=addReading(await loadLedger(file),{applianceId:get(input,"--appliance",""),date:get(input,"--date",""),hour:get(input,"--hour",null),measuredKwh:get(input,"--measured-kwh",null),runtimeMinutes:get(input,"--runtime-minutes",null)}),out=await saveLedger(file,next);return print({ledger:out,reading:next.readings.at(-1)});}if(command==="demo"){const ledger=JSON.parse(await readFile(new URL("../fixtures/demo-ledger.json",import.meta.url),"utf8")),outputs=await writeReport(ledger,get(input,"--out","reports/demo"),{generatedAt:ledger.createdAt,demo:true});return print({outputs,mode:"synthetic-demo",note:"All appliances, readings, and costs are simulated."});}if(command==="export"){const file=get(input,"--ledger",""),ledger=await loadLedger(file),format=get(input,"--format","json"),out=resolve(get(input,"--out",`energy-ledger.${format}`));if(!["json","csv","html"].includes(format))throw Error("--format must be json, csv, or html.");await assertSeparateOutput(file,out);await mkdir(dirname(out),{recursive:true});if(format==="json")await writeFile(out,`${JSON.stringify(ledger,null,2)}\n`);else if(format==="csv")await writeFile(out,`${ledgerCsv(ledger)}\n`);else if(format==="html")await writeFile(out,reportHtml(ledger));else throw new Error("--format must be json, csv, or html.");return print({output:out,format,readings:ledger.readings.length});}throw new Error(`Unknown command: ${command}`);}main().catch(error=>{process.stderr.write(`Error: ${error.message}\n`);process.exitCode=1;});
