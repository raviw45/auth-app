import "dotenv/config";
import {z} from "zod";

const schema=z.object({
    NODE_ENV:z.enum(["development","test","qa","production"]).default("development"),
    PORT:z.coerce.number().int().positive().default(8080),
    REDIS_URL:z.string().url(),
    DATABASE_URL:z.string().url(),
    JWT_ACCESS_SECRET:z.string().min(32),
    COOKIE_SECURE:z.enum(["true","false"]).transform((val)=>val==="true").default(false),
    CLIENT_ORIGIN:z.string().url()
})

const parsed=schema.safeParse(process.env);
if(!parsed.success){
    console.error("❌ Invalid environment variables",parsed.error.flatten().fieldErrors);
    process.exit(1);
}


// Production must never run with insecure cookies
if(parsed.data.NODE_ENV ==="production" && !parsed.data.COOKIE_SECURE){
    console.error("❌ In production, COOKIE_SECURE must be set to true");
    process.exit(1);
}

export const env=parsed.data;
