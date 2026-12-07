import { NextFunction, Request, Response } from "express";
import { AppError } from "../errors/AppError";
import { logger } from "../lib/logger";

export function errorHandler(
    err:unknown,
    _req:Request,
    res:Response,
    _next:NextFunction
){
        if (err instanceof AppError) {
            return res.status(err.statusCode).json({ message: err.message });
        }

    logger.error({err},"unhandled error");
    res.status(500).json({message:"Something went wrong"})
}
