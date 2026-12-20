import "server-only";
import { supabaseAdmin } from "./supabase/server";

export type Label = "neg" | "neu" | "pos";
export type InputRow = { text: string; rating?: number | null; row_index?: number };
export type SavedPrediction = {
  id: number;
  row_index: number | null;
  text: string;
  rating: number | null;
  label: Label;
  p_neg: number;
  p_neu: number;
  p_pos: number;
  confidence: number;
  low_confidence: boolean;
  clean_text: string;
  model_version: string;
};

export class PredictError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

type ServiceOutput = { model: string; total_ms: number; ms_per_item: number; labels: Label[]; probs: number[][] };
type ServiceResponse = { clean_texts: string[]; preprocess_ms: number; outputs: ServiceOutput[] };

const MAX_TEXT = 1000;
const startOfDayUtc = () => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
};

async function setting<T>(key: string, fallback: T): Promise<T> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", key).maybeSingle();
  return (data?.value as T) ?? fallback;
}

/** BR-04 and the global free-tier guard. */
export async function checkQuota(userId: string, n: number) {
  const db = supabaseAdmin();
  const since = startOfDayUtc();
  const [{ data: profile }, mine, all, cap] = await Promise.all([
    db.from("profiles").select("daily_quota,status").eq("id", userId).single(),
    db.from("predictions").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("is_shadow", false).gte("created_at", since),
    db.from("predictions").select("id", { count: "exact", head: true }).eq("is_shadow", false).gte("created_at", since),
    setting<number>("global_daily_cap", 20000),
  ]);
  if (!profile || profile.status !== "active") throw new PredictError(403, "suspended", "Account is not active");
  const used = mine.count ?? 0;
  if (used + n > profile.daily_quota) {
    throw new PredictError(429, "quota_exceeded", `Daily quota reached: ${used} of ${profile.daily_quota} used, ${n} requested`);
  }
  if ((all.count ?? 0) + n > Number(cap)) {
    throw new PredictError(503, "service_cap", "The service has reached today's free limit. Try again tomorrow.");
  }
  return { used, quota: profile.daily_quota };
}

async function activeModels(): Promise<{ production: string; shadow: string | null }> {
  const { data } = await supabaseAdmin().from("model_versions").select("id,status").in("status", ["production", "shadow"]);
  const production = data?.find((m) => m.status === "production")?.id;
  if (!production) throw new PredictError(503, "no_model", "No production model is set");
  return { production, shadow: data?.find((m) => m.status === "shadow")?.id ?? null };
}

async function callService(texts: string[], models: string[]): Promise<ServiceResponse> {
  const url = `${process.env.MODEL_SERVICE_URL}/v1/predict`;
  let lastErr = "";
  // One retry: a free Space that was asleep answers 502/503 while it wakes up.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Service-Key": process.env.MODEL_SERVICE_KEY ?? "" },
        body: JSON.stringify({ texts, models }),
        signal: AbortSignal.timeout(55_000),
        cache: "no-store",
      });
      if (res.ok) return (await res.json()) as ServiceResponse;
      lastErr = `model service ${res.status}: ${(await res.text()).slice(0, 200)}`;
      if (res.status < 500) break;
    } catch (e) {
      lastErr = `model service unreachable: ${(e as Error).message}`;
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 1500));
  }
  throw new PredictError(502, "model_unavailable", lastErr);
}

export async function logRequest(entry: {
  user_id: string | null;
  endpoint: string;
  channel: "web" | "api";
  status_code: number;
  n_items: number;
  latency_ms: number;
  model_latency_ms?: number | null;
  model_version?: string | null;
  error?: string | null;
}) {
  await supabaseAdmin().from("request_logs").insert(entry);
}

/**
 * The one path every prediction takes: quota → registry → model service →
 * prediction log (production + shadow) → analysis counters → request log.
 */
export async function runPredictions(opts: {
  userId: string;
  analysisId: string;
  rows: InputRow[];
  channel: "web" | "api";
  endpoint: string;
}): Promise<SavedPrediction[]> {
  const t0 = performance.now();
  const rows = opts.rows
    .map((r, i) => ({ ...r, text: (r.text ?? "").toString().trim().slice(0, MAX_TEXT), row_index: r.row_index ?? i }))
    .filter((r) => r.text.length > 0);
  let modelVersion: string | null = null;
  let modelMs: number | null = null;
  try {
    if (rows.length === 0) throw new PredictError(400, "empty", "No text to analyze");
    if (rows.length > 100) throw new PredictError(400, "too_many", "At most 100 reviews per call");
    await checkQuota(opts.userId, rows.length);
    const { production, shadow } = await activeModels();
    modelVersion = production;
    const threshold = Number(await setting<number>("low_confidence_threshold", 0.6));

    const resp = await callService(rows.map((r) => r.text), shadow ? [production, shadow] : [production]);
    const prod = resp.outputs[0];
    modelMs = prod.total_ms;
    const db = supabaseAdmin();

    const prodRows = rows.map((r, i) => {
      const [p_neg, p_neu, p_pos] = prod.probs[i];
      return {
        analysis_id: opts.analysisId,
        user_id: opts.userId,
        row_index: r.row_index,
        text: r.text,
        rating: r.rating && r.rating >= 1 && r.rating <= 5 ? Math.round(r.rating) : null,
        label: prod.labels[i],
        p_neg, p_neu, p_pos,
        confidence: Math.max(p_neg, p_neu, p_pos),
        model_version: production,
        is_shadow: false,
        latency_ms: prod.ms_per_item,
      };
    });
    const { data: saved, error } = await db.from("predictions").insert(prodRows).select("id,row_index").order("id");
    if (error || !saved) throw new PredictError(500, "db_error", error?.message ?? "insert failed");

    const sh = resp.outputs[1];
    if (sh) {
      // BR-07: logged for comparison, never shown, never counted against quota.
      const shadowRows = rows.map((r, i) => {
        const [p_neg, p_neu, p_pos] = sh.probs[i];
        return {
          analysis_id: opts.analysisId, user_id: opts.userId, row_index: r.row_index, text: r.text,
          rating: prodRows[i].rating, label: sh.labels[i], p_neg, p_neu, p_pos,
          confidence: Math.max(p_neg, p_neu, p_pos), model_version: sh.model, is_shadow: true,
          shadow_of: saved[i].id, latency_ms: sh.ms_per_item,
        };
      });
      const { error: shErr } = await db.from("predictions").insert(shadowRows);
      if (shErr) console.error("shadow insert failed", shErr.message);
    }

    const count = (l: Label) => prodRows.filter((r) => r.label === l).length;
    await db.rpc("add_to_analysis", { p_id: opts.analysisId, p_neg: count("neg"), p_neu: count("neu"), p_pos: count("pos"), p_model: production });

    await logRequest({
      user_id: opts.userId, endpoint: opts.endpoint, channel: opts.channel, status_code: 200, n_items: rows.length,
      latency_ms: Math.round(performance.now() - t0), model_latency_ms: modelMs, model_version: production,
    });

    return prodRows.map((r, i) => ({
      id: saved[i].id, row_index: r.row_index, text: r.text, rating: r.rating, label: r.label,
      p_neg: r.p_neg, p_neu: r.p_neu, p_pos: r.p_pos, confidence: r.confidence,
      low_confidence: r.confidence < threshold, clean_text: resp.clean_texts[i], model_version: production,
    }));
  } catch (e) {
    const err = e instanceof PredictError ? e : new PredictError(500, "internal", (e as Error).message);
    await logRequest({
      user_id: opts.userId, endpoint: opts.endpoint, channel: opts.channel, status_code: err.status, n_items: rows.length,
      latency_ms: Math.round(performance.now() - t0), model_latency_ms: modelMs, model_version: modelVersion,
      error: `${err.code}: ${err.message}`.slice(0, 500),
    }).catch(() => {});
    throw err;
  }
}

export async function createAnalysis(userId: string, kind: "single" | "batch" | "api", name: string, totalExpected: number, filename?: string) {
  const { data, error } = await supabaseAdmin()
    .from("analyses")
    .insert({ user_id: userId, kind, name: name.slice(0, 120), total_expected: totalExpected, source_filename: filename ?? null })
    .select("id")
    .single();
  if (error || !data) throw new PredictError(500, "db_error", error?.message ?? "could not create analysis");
  return data.id as string;
}

export async function finishAnalysis(id: string, status: "done" | "failed") {
  await supabaseAdmin().from("analyses").update({ status, finished_at: new Date().toISOString() }).eq("id", id);
}
