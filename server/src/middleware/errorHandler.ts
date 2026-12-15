import type { NextFunction, Request, Response } from "express";

export function errorHandler(err: Error, _req: Request, res: Response, next: NextFunction): void {
    void next;
    console.error("[API Error]", err);
    res.status(400).json({ error: err.message || "Unexpected server error" });
}
