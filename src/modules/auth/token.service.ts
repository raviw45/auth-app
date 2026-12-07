import { jwtVerify, SignJWT, type JWTPayload } from "jose";
import { env } from "../../config/env";
import type { Role } from "../../types/user";

const secretkey=new TextEncoder().encode(env.JWT_ACCESS_SECRET);

export interface AccessTokenPayload extends JWTPayload {
    sub:string;
    email:string;
    role:Role;
}

export async function signAccessToken(payload:AccessTokenPayload):Promise<string>{
     return new SignJWT(payload)
     .setProtectedHeader({alg:"HS256"})
     .setIssuedAt()
     .setExpirationTime("15m")
     .setIssuer("auth-app")
     .setAudience("auth-app-client")
     .sign(secretkey);
}


export async function verifyAccessToken(token:string):Promise<AccessTokenPayload>{
    return jwtVerify(token,secretkey,{
        algorithms:["HS256"],
        issuer:"auth-app",
        audience:"auth-app-client"
    }).then((result)=>result.payload as unknown as AccessTokenPayload);
}
