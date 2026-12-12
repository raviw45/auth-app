import crypto from "crypto";
import { redis } from "../../lib/redis";
import { AppError } from "../../errors/AppError";

const HANDOFF_TTL_SECONDS=60;

interface HandoffRecord{
   userId:string;
   orgId:string;
   targetHost:string
}


function hashcode(code:string){
    return crypto.createHash("sha256").update(code).digest("hex");
}


export async function createHandoffCode(record:HandoffRecord):Promise<string>{
    const code= crypto.randomBytes(32).toString("base64url");
    await redis.set(`handoff:${hashcode(code)}`,JSON.stringify(record),"EX",HANDOFF_TTL_SECONDS);
    return code;
}


export async function exchangeHandoffCode(code:string,requestHost:string):Promise<HandoffRecord>{
   const raw=await redis.getdel(`handoff:${hashcode(code)}`);
   if(!raw){
      throw new AppError(401,"Invalid or Expired login");
   }

   const record=JSON.parse(raw) as HandoffRecord;
   if(record.targetHost !== requestHost){
      throw new AppError(401,"Login not valid for this host");
   }

   return record;
}
