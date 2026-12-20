import "server-only";
import { NextResponse } from "next/server";
import { getProfile, type Profile } from "./auth";
import { PredictError } from "./predict";

export function jsonError(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

/** Wraps a route handler: signed-in, active user required; PredictErrors become JSON. */
export function withUser<C>(handler: (req: Request, user: Profile, ctx: C) => Promise<Response>, opts: { admin?: boolean } = {}) {
  return async (req: Request, ctx: C) => {
    const user = await getProfile();
    if (!user) return jsonError(401, "unauthenticated", "Sign in first");
    if (user.status !== "active") return jsonError(403, "suspended", "Account is suspended");
    if (opts.admin && user.role !== "admin") return jsonError(403, "forbidden", "Admins only");
    try {
      return await handler(req, user, ctx);
    } catch (e) {
      if (e instanceof PredictError) return jsonError(e.status, e.code, e.message);
      console.error(e);
      return jsonError(500, "internal", "Unexpected error");
    }
  };
}

export function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  // Quote everything and neutralise spreadsheet formulas (CSV injection).
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function csvResponse(filename: string, header: string[], rows: unknown[][]) {
  const body = "\uFEFF" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename.replace(/[^\w.-]+/g, "_")}"`,
    },
  });
}
