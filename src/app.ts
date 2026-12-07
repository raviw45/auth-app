import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import cors from "cors";
import cookieParser from "cookie-parser";
import { authRouter } from "./modules/auth/auth.routes";
import { errorHandler } from "./middleware/errorHandler";
import { verifyOrigin } from "./middleware/verifyorigin";

export function buildApp(){
    const app=express();
    app.set("trust proxy",1);


    app.use(helmet());
    app.use(cors({origin:env.CLIENT_ORIGIN,credentials:true}));
    app.use(express.json({limit:"10kb"}));

    app.use(cookieParser());
    app.use(verifyOrigin);

    app.get("/health",(_req,res)=>{
        res.json({ok:true})
    })
    app.use("/auth", authRouter);

    app.use(errorHandler); // must be last

    return app;
}
