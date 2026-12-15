import type { NextFunction, Request, Response } from "express";

export function errorHandler(err: Error & { status?: number }, _req: Request, res: Response, next: NextFunction): void {
    void next;
    const status = typeof err.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 400;
    console.error("[API Error]", err.message || err);
    res.status(status).json({ error: err.message || "Unexpected server error" });
}
