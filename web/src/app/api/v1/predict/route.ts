import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api";
import { userFromKey } from "@/lib/apikeys";
import { createAnalysis, finishAnalysis, logRequest, PredictError, runPredictions } from "@/lib/predict";

/**
 * Public API. POST /api/v1/predict
 * Authorization: Bearer tks_...
 * { "texts": ["...", ...] }   up to 100
 */
export async function POST(req: Request) {
  const t0 = performance.now();
  const who = await userFromKey(req.headers.get("authorization"));
  if (!who) {
    await logRequest({ user_id: null, endpoint: "/api/v1/predict", channel: "api", status_code: 401, n_items: 0, latency_ms: Math.round(performance.now() - t0), error: "invalid api key" }).catch(() => {});
    return jsonError(401, "invalid_key", "Missing or invalid API key");
  }
  const body = await req.json().catch(() => null);
  const texts: unknown[] = Array.isArray(body?.texts) ? body.texts : typeof body?.text === "string" ? [body.text] : [];
  if (texts.length === 0 || texts.length > 100 || texts.some((t) => typeof t !== "string")) {
    return jsonError(400, "bad_input", "Send { texts: string[] } with 1 to 100 items");
  }
  const id = await createAnalysis(who.userId, "api", `API · ${texts.length}`, texts.length);
  try {
    const preds = await runPredictions({ userId: who.userId, analysisId: id, rows: (texts as string[]).map((text) => ({ text })), channel: "api", endpoint: "/api/v1/predict" });
    await finishAnalysis(id, "done");
    return NextResponse.json({
      model: preds[0]?.model_version,
      results: preds.map((p) => ({ text: p.text, label: p.label, confidence: p.confidence, probabilities: { neg: p.p_neg, neu: p.p_neu, pos: p.p_pos }, low_confidence: p.low_confidence })),
    });
  } catch (e) {
    await finishAnalysis(id, "failed");
    if (e instanceof PredictError) return jsonError(e.status, e.code, e.message);
    return jsonError(500, "internal", "Unexpected error");
  }
}
