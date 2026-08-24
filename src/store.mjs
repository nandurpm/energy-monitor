import { mkdir,readFile,writeFile } from "node:fs/promises";
import { dirname,resolve } from "node:path";
import { validateLedger } from "./model.mjs";
export async function loadLedger(file){return validateLedger(JSON.parse(await readFile(resolve(file),"utf8")));}
export async function saveLedger(file,ledger){const target=resolve(file);await mkdir(dirname(target),{recursive:true});await writeFile(target,`${JSON.stringify(ledger,null,2)}\n`);return target;}
