import argon2   from "argon2";
export async function hashPassword(plain:string):Promise<string>{
    return argon2.hash(plain,{
        type:argon2.argon2id,
        hashLength:32,
        timeCost:3,
        memoryCost:4096,
        parallelism:1
    });
}

export async function verifyPassword(hash:string,plain:string):Promise<boolean>{
   try{
    return await argon2.verify(hash,plain);
   }catch(err){
    return false;
   }
}

