import { NextResponse } from "next/server";
import { withUser, jsonError } from "@/lib/api";
import { createAnalysis, finishAnalysis, runPredictions } from "@/lib/predict";

export const POST = withUser(async (req, user) => {
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) return jsonError(400, "empty", "Text is required");
  const id = await createAnalysis(user.id, "single", text.slice(0, 60), 1);
  try {
    const [p] = await runPredictions({ userId: user.id, analysisId: id, rows: [{ text }], channel: "web", endpoint: "/api/predict" });
    await finishAnalysis(id, "done");
    return NextResponse.json({ analysis_id: id, prediction: p });
  } catch (e) {
    await finishAnalysis(id, "failed");
    throw e;
  }
});
