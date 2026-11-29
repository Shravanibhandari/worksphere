import type { ErrorRequestHandler, RequestHandler } from "express";

export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({
    error: { code: "NOT_FOUND", message: "Route not found", requestId: res.locals.requestId },
  });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const requestId = res.locals.requestId;
  if (err?.code === "23503") {
    res.status(400).json({ error: { code: "INVALID_REFERENCE", message: "A referenced record is not valid", requestId } });
    return;
  }
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, requestId } });
    return;
  }
  console.error(JSON.stringify({ level: "error", requestId, message: String(err?.message ?? err) }));
  res.status(500).json({
    error: { code: "INTERNAL", message: "Something went wrong", requestId },
  });
};