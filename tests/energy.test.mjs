/*
 * ============================================================
 * FILE: energy.test.mjs
 * PURPOSE: Exercises Personal Energy Monitor's domain behavior, validation, persistence, reporting, and safety boundaries with the Node.js test runner.
 * ============================================================
 */

import assert from "node:assert/strict";
import { mkdtemp,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { addAppliance,addReading,aggregate,createLedger,energyFromRuntime,readingCost,summaries,validateReading } from "../src/model.mjs";
import { loadLedger,saveLedger } from "../src/store.mjs";
import { reportHtml } from "../src/report.mjs";
test("calculates estimated kWh from power rating and runtime",()=>{assert.equal(energyFromRuntime(60,120),.12);assert.throws(()=>energyFromRuntime(0,20),/Power rating/);});
test("calculates configurable tariff cost",()=>{assert.equal(readingCost({kwh:2.5},.28),.7000000000000001);});
test("validates appliance references and distinguishes measured readings",()=>{let ledger=addAppliance(createLedger(),{name:"Fan",watts:40});const measured=validateReading({applianceId:ledger.appliances[0].id,date:"2026-08-20",measuredKwh:.2,runtimeMinutes:60},ledger);assert.equal(measured.source,"measured");assert.equal(measured.kwh,.2);assert.throws(()=>validateReading({applianceId:"unknown",date:"2026-08-20",runtimeMinutes:1},ledger),/reference/);});
test("aggregates daily, weekly, monthly, appliance, and hour groupings",()=>{let ledger=addAppliance(createLedger({tariff:.3}),{name:"Fan",watts:60});ledger=addReading(ledger,{applianceId:ledger.appliances[0].id,date:"2026-08-20",hour:18,runtimeMinutes:60});ledger=addReading(ledger,{applianceId:ledger.appliances[0].id,date:"2026-08-21",hour:18,measuredKwh:.2});const summary=summaries(ledger);assert.equal(summary.daily.length,2);assert.equal(summary.weekly.length,1);assert.equal(summary.monthly[0].key,"2026-08");assert.equal(summary.byAppliance[0].key,"Fan");assert.equal(summary.peak.key,"18:00");});
test("persists a local ledger and renders dashboard controls",async()=>{const root=await mkdtemp(join(tmpdir(),"energy-")),file=join(root,"nested","ledger.json");let ledger=addAppliance(createLedger(),{name:"Lamp",watts:9});ledger=addReading(ledger,{applianceId:ledger.appliances[0].id,date:"2026-08-20",runtimeMinutes:60});await saveLedger(file,ledger);const loaded=await loadLedger(file);assert.equal(loaded.readings.length,1);const html=reportHtml(loaded);assert.match(html,/consumption-chart/);assert.match(html,/cost-chart/);assert.match(html,/Measured energy/);assert.match(html,/Download ledger JSON/);await rm(root,{recursive:true,force:true});});
