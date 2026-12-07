import { Response } from "express";
import { env } from "../../config/env";

export const ACCESS_TOKEN_COOKIE="access_token";
export function setAccessTokenCookie(res:Response,token:string){
    res.cookie(ACCESS_TOKEN_COOKIE,token,{
        httpOnly:true,
        secure:env.COOKIE_SECURE,
        sameSite:"strict",
        path:"/",
        maxAge:15*60*1000
    });
}


export function clearAccessTokenCookie(res:Response){
    res.clearCookie(ACCESS_TOKEN_COOKIE,{
        httpOnly:true,
        secure:env.COOKIE_SECURE,
        sameSite:"strict",
        path:"/"
    });
}
