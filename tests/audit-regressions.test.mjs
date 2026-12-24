import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp,writeFile,readFile,rm,link,readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn,spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { Script,runInNewContext } from 'node:vm';
import { addAppliance,addReading,createLedger,validDate,validateTariff,validateReading,validateLedger,summaries,ledgerCsv } from '../src/model.mjs';
import { csvCell,currencyCode,numericValue,calendarDate,recordedHour,csvFromReadings } from '../src/rules.mjs';
import { saveLedger } from '../src/store.mjs';
import { reportHtml,writeReport } from '../src/report.mjs';

const fixture=()=>addAppliance(createLedger({tariff:.28,currency:'INR'}),{id:'test-appliance',name:'Synthetic fan',watts:60});
test('reject invalid calendar dates, blank or nondecimal numbers and fractional hours',()=>{
  assert.throws(()=>validDate('2026-02-30'),/calendar/);
  assert.equal(validDate('2024-02-29'),'2024-02-29');
  assert.throws(()=>validDate('2025-02-29'),/calendar/);
  assert.throws(()=>validateTariff(''),/numeric/);
  assert.throws(()=>validateTariff(null),/numeric/);
  assert.throws(()=>validateTariff('0x10'),/numeric/);
  assert.throws(()=>currencyCode('unsafe-code'),/currency/);
  assert.throws(()=>validateReading({applianceId:'test-appliance',date:'2026-08-24',hour:1.5,measuredKwh:1},fixture()),/whole number/);
  assert.equal(validateTariff(0),0);
});
test('ledger rejects unsupported version, duplicate identities and altered stored observation basis',()=>{
  const ledger=addReading(fixture(),{id:'test-reading',applianceId:'test-appliance',date:'2026-08-24',runtimeMinutes:60});
  assert.deepEqual(validateLedger(ledger),ledger);
  assert.throws(()=>validateLedger({...ledger,version:2}),/version/);
  assert.throws(()=>validateLedger({...ledger,appliances:[...ledger.appliances,{...ledger.appliances[0],name:'Another'}]}),/Duplicate/);
  assert.throws(()=>validateLedger({...ledger,readings:[...ledger.readings,...ledger.readings]}),/Duplicate/);
  assert.throws(()=>validateLedger({...ledger,readings:[{...ledger.readings[0],kwh:2}]}),/inconsistent/);
  assert.throws(()=>addReading(ledger,ledger.readings[0]),/already exists/);
});
test('missing hour does not win hourly peak but still contributes to daily energy',()=>{
  let ledger=addReading(fixture(),{applianceId:'test-appliance',date:'2026-08-24',measuredKwh:8});
  assert.equal(summaries(ledger).peak,null);
  ledger=addReading(ledger,{applianceId:'test-appliance',date:'2026-08-24',hour:6,measuredKwh:.2});
  assert.equal(summaries(ledger).peak.key,'06:00');
  assert.equal(summaries(ledger).daily[0].kwh,8.2);
});
test('CSV preserves quoted field text and neutralizes spreadsheet formula prefixes',()=>{
  assert.equal(csvCell('A "quoted" value'),'"A ""quoted"" value"');
  assert.equal(csvCell('=1+1'),'"\'=1+1"');
  assert.equal(csvCell(0),'0');
  let ledger=addReading(fixture(),{applianceId:'test-appliance',date:'2026-08-24',measuredKwh:.1,notes:'=1+1'});
  assert.match(ledgerCsv(ledger),/notes\n/);assert.match(ledgerCsv(ledger),/"'=1\+1"/);
});
test('atomic validated save and create/export protect existing source data',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'energy-audit-'));try{
    const path=join(folder,'ledger.json'),ledger=fixture();
    await saveLedger(path,ledger,{overwrite:false});const original=await readFile(path,'utf8');
    await assert.rejects(saveLedger(path,{...ledger,version:99}),/version/);
    await assert.rejects(saveLedger(path,ledger,{overwrite:false}),/EEXIST/);
    const alias=join(folder,'alias.json');await link(path,alias);
    for(const output of [path,alias]){
      const result=spawnSync(process.execPath,['src/cli.mjs','export','--ledger',path,'--format','csv','--out',output],{encoding:'utf8'});
      assert.notEqual(result.status,0);assert.match(result.stderr,/must not overwrite/);
    }
    assert.equal(await readFile(path,'utf8'),original);
    assert.deepEqual((await readdir(folder)).sort(),['alias.json','ledger.json']);
  }finally{await rm(folder,{recursive:true,force:true});}
});
test('report embeds shared number/date/hour/currency/CSV rules and safely renders selected text',()=>{
  const ledger=addReading(fixture(),{applianceId:'test-appliance',date:'2026-08-24',measuredKwh:0});
  ledger.appliances[0].name='<img src=x>';
  const html=reportHtml(ledger,{generatedAt:'2026-08-24T00:00:00Z',demo:true});
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  new Script(script);
  for(const rule of [numericValue,calendarDate,recordedHour,currencyCode,csvCell,csvFromReadings])assert.ok(html.includes(rule.toString()));
  assert.doesNotMatch(html,/<img src=x>/);
  assert.match(script,/dd.textContent=value/);
  assert.match(html,/Initial demonstration values are simulated/);
});
test('local preview rejects unrelated synthetic files and mutations',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'energy-preview-'));let child;
  try{
    await writeFile(join(folder,'energy-monitor-report.html'),'<h1>Synthetic</h1>');await writeFile(join(folder,'other.txt'),'synthetic neighbor');
    child=spawn(process.execPath,['src/cli.mjs','serve',folder,'--port','0'],{stdio:['ignore','pipe','pipe']});
    const [ready]=await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Server exited before ready');})]);
    const {url}=JSON.parse(ready.toString());assert.match(url,/^http:\/\/127\.0\.0\.1:\d+$/);
    const response=await fetch(url);assert.equal(await response.text(),'<h1>Synthetic</h1>');assert.equal(response.headers.get('x-content-type-options'),'nosniff');
    assert.equal((await fetch(url+'/other.txt')).status,404);assert.equal((await fetch(url,{method:'POST'})).status,405);
  }finally{if(child&&child.exitCode===null){child.kill();await once(child,'exit');}await rm(folder,{recursive:true,force:true});}
});
test('start serves deterministic synthetic report without reading user folders',async()=>{
  const child=spawn(process.execPath,['src/render.mjs'],{env:{...process.env,RENDER:'false',PORT:'0'},stdio:['ignore','pipe','pipe']});
  try{
    const [ready]=await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Server exited before ready');})]);
    const {host,port}=JSON.parse(ready.toString());assert.equal(host,'127.0.0.1');
    const base='http://127.0.0.1:'+port;
    const first=await fetch(base),body=await first.text();
    assert.equal(first.status,200);assert.match(body,/Initial demonstration values are simulated/);
    assert.equal(body,await (await fetch(base)).text());
    const demo=await (await fetch(base+'/energy-ledger.json')).json();assert.equal(demo.id,'demo-energy-ledger');
    assert.equal((await fetch(base+'/missing.txt')).status,404);
  }finally{if(child.exitCode===null){child.kill();await once(child,'exit');}}
});
test('report generation refuses an output folder holding a different existing ledger',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'energy-report-conflict-'));try{
    const original=fixture(),target=join(folder,'energy-ledger.json');
    await saveLedger(target,original);const contents=await readFile(target,'utf8');
    await assert.rejects(writeReport(createLedger(),folder),/another ledger/);
    assert.equal(await readFile(target,'utf8'),contents);
    assert.deepEqual(await readdir(folder),['energy-ledger.json']);
  }finally{await rm(folder,{recursive:true,force:true});}
});
test('embedded dashboard controller shows real text and ignores missing-hour peak',()=>{
  class Element{
    constructor(tag){this.tag=tag;this.children=[];this.handlers={};this.value='';this.hidden=false;this.textContent='';this.width=900;this.height=260;}
    set innerHTML(value){this.children=Array.from(value.matchAll(/<td>/g),()=>new Element('td'));}
    get options(){return this.children;}
    append(...children){this.children.push(...children);}
    replaceChildren(...children){this.children=children;}
    addEventListener(name,handler){this.handlers[name]=handler;}
    getContext(){return {clearRect(){},fillRect(){},fillText(){}};}
    click(){this.handlers.click?.();}
  }
  const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);};
  let ledger=addReading(fixture(),{applianceId:'test-appliance',date:'2026-08-24',measuredKwh:8});
  ledger=addReading(ledger,{applianceId:'test-appliance',date:'2026-08-24',hour:6,measuredKwh:.2});
  ledger.appliances[0].name='<img src=x>';
  const html=reportHtml(ledger,{demo:true});
  get('energy-data').textContent=html.match(/<script id="energy-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
  get('basis-filter').value='all';
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  runInNewContext(script,{document:{getElementById:get,createElement:tag=>new Element(tag)},Option:class{constructor(text,value){this.text=text;this.value=value;}},Intl,JSON,Date,Error,Set,Map,Object});
  assert.equal(get('demo-notice').hidden,false);
  assert.match(get('peak-period').textContent,/06:00/);
  assert.equal(get('reading-rows').children.length,2);
  get('reading-rows').children[0].click();
  assert.equal(get('reading-detail').children[0].children[1].textContent,'<img src=x>');
});
