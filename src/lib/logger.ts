import pino from "pino";
import { env } from "../config/env";
export const logger=pino({
   level: env.NODE_ENV==="production"?"info":"debug",
   redact:{
        paths:[
            "req.headers.cookie",
            "req.headers.authorization",
            "*.password",
            "*.token",
            "*.accessToken",
            "*.refreshToken",
        ],
        censor:"[redacted]"
   },
   transport:
     env.NODE_ENV==="production"?undefined:{
        target:"pino-pretty",
        options:{
            colorize:true,
            translateTime:"SYS:standard",
            ignore:"pid,hostname"
        }
     }
})
