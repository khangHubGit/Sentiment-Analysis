"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n-client";
import { COLOR, LABELS, type Label } from "./Sentiment";

/** Parts of a whole: one stacked bar, 2px gaps, legend with counts. */
export function MixBar({ counts, height = 14, showCounts = true }: { counts: Record<Label, number>; height?: number; showCounts?: boolean }) {
  const { t } = useT();
  const [hover, setHover] = useState<Label | null>(null);
  const total = LABELS.reduce((s, l) => s + counts[l], 0);
  const pct = (l: Label) => (total ? (counts[l] / total) * 100 : 0);
  return (
    <div>
      <div className="relative flex w-full gap-[2px]" style={{ height }} onMouseLeave={() => setHover(null)}>
        {total === 0 && <div className="h-full w-full rounded bg-paper-subtle" />}
        {LABELS.filter((l) => counts[l] > 0).map((l, i, arr) => (
          <div
            key={l}
            onMouseEnter={() => setHover(l)}
            className={`h-full transition-opacity ${i === 0 ? "rounded-l" : ""} ${i === arr.length - 1 ? "rounded-r" : ""} ${hover && hover !== l ? "opacity-40" : ""}`}
            style={{ width: `${pct(l)}%`, background: COLOR[l], minWidth: 3 }}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.82rem]">
        {LABELS.map((l) => (
          <span key={l} className="inline-flex items-center gap-1.5" onMouseEnter={() => setHover(l)} onMouseLeave={() => setHover(null)}>
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLOR[l] }} aria-hidden />
            <span className="text-muted">{t.labels[l]}</span>
            <span className="tabular font-medium text-ink">{pct(l).toFixed(1)}%</span>
            {showCounts && <span className="tabular text-subtle">({counts[l].toLocaleString()})</span>}
          </span>
        ))}
      </div>
    </div>
  );
}
