import { NextResponse } from "next/server";

// Consistent error format used by every API route:
// { "error": { "code": "...", "message": "...", "requestId": "...", "details": {...} } }
export function errorResponse(
  status: number,
  code: string,
  message: string,
  requestId: string,
  details?: Record<string, string[] | undefined>,
) {
  return NextResponse.json(
    { error: { code, message, requestId, ...(details ? { details } : {}) } },
    { status, headers: { "x-request-id": requestId } },
  );
}
