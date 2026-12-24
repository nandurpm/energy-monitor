import { mkdir,readFile,writeFile,rename,rm,link,realpath } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname,resolve } from "node:path";
import { validateLedger } from "./model.mjs";
export async function loadLedger(file){return validateLedger(JSON.parse(await readFile(resolve(file),"utf8")));}
export async function saveLedger(file,ledger,{overwrite=true}={}){
  const requested=resolve(file),validated=validateLedger(ledger);
  const target=overwrite?await realpath(requested).catch(error=>{if(error.code==="ENOENT")return requested;throw error;}):requested;
  await mkdir(dirname(target),{recursive:true});
  const temporary=target+".tmp-"+randomUUID();
  try{
    await writeFile(temporary,JSON.stringify(validated,null,2)+"\n",{flag:"wx",mode:0o600});
    if(overwrite)await rename(temporary,target);
    else await link(temporary,target); // Never overwrite with create.
  }finally{await rm(temporary,{force:true});}
  return target;
}
