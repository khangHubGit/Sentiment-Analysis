import { NextResponse } from "next/server";
import { withUser, jsonError } from "@/lib/api";
import { checkQuota, createAnalysis } from "@/lib/predict";

const MAX_ROWS = 5000;

export const POST = withUser(async (req, user) => {
  const body = await req.json().catch(() => null);
  const total = Number(body?.total);
  const name = typeof body?.name === "string" && body.name.trim() ? body.name.trim() : "CSV";
  if (!Number.isInteger(total) || total < 1) return jsonError(400, "bad_total", "total must be a positive integer");
  if (total > MAX_ROWS) return jsonError(400, "too_many_rows", `At most ${MAX_ROWS} rows per file`);
  await checkQuota(user.id, total); // fail fast before any chunk runs
  const id = await createAnalysis(user.id, "batch", name, total, typeof body?.filename === "string" ? body.filename.slice(0, 200) : undefined);
  return NextResponse.json({ id });
});
