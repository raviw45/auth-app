import { buildApp } from "./app";
import { env } from "./config/env";
import { logger } from "./lib/logger";
import { redis } from "./lib/redis";

const app= buildApp();
const server=app.listen(env.PORT,()=>{
    logger.info(`🚀 Server running in ${env.NODE_ENV} mode on port ${env.PORT}`)
});


async function shutdown(signal:string){
    logger.info(`⚡️ ${signal} received. Shutting down...`);
    server.close(async()=>{
        await redis.quit();
        process.exit(0);
    });

   setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGINT",()=>void shutdown("SIGINT"));
process.on("SIGTERM",()=>void shutdown("SIGTERM"));
