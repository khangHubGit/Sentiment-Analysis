import type { Dict } from "@/lib/dict";

export type Label = "neg" | "neu" | "pos";
export const LABELS: Label[] = ["neg", "neu", "pos"];
export const COLOR: Record<Label, string> = { neg: "var(--neg)", neu: "var(--neu)", pos: "var(--pos)" };

/** Colour carries identity; the word carries the meaning (never colour alone). */
export function SentimentBadge({ label, t, size = "md" }: { label: Label; t: Dict; size?: "sm" | "md" }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-white font-medium text-ink ${size === "sm" ? "px-2 py-0.5 text-[0.75rem]" : "px-2.5 py-1 text-[0.82rem]"}`}>
      <span className="h-2 w-2 rounded-full" style={{ background: COLOR[label] }} aria-hidden />
      {t.labels[label]}
    </span>
  );
}

export function ProbBars({ probs, t }: { probs: Record<Label, number>; t: Dict }) {
  return (
    <div className="space-y-2.5">
      {LABELS.map((l) => (
        <div key={l} className="grid grid-cols-[88px_1fr_48px] items-center gap-3 text-[0.85rem]">
          <span className="text-muted">{t.labels[l]}</span>
          <div className="h-2 rounded-full bg-paper-subtle">
            <div className="h-2 rounded-full" style={{ width: `${Math.max(probs[l] * 100, 1)}%`, background: COLOR[l] }} />
          </div>
          <span className="tabular text-right text-ink">{(probs[l] * 100).toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
}
