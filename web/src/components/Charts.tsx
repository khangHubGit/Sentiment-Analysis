"use client";

import { useState } from "react";

/* Small hand-rolled SVG charts: thin marks, recessive grid, hover tooltips,
   one axis each (never dual-axis). Colours come from the sentiment tokens. */

type Pt = { x: string; y: number | null };
export type Unit = "pct" | "int" | "ms";
const fmt = (u: Unit) => (v: number) => (u === "pct" ? `${Math.round(v * 100)}%` : u === "ms" ? (v >= 1000 ? `${+(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`) : String(Math.round(v)));
const W = 320, H = 140, PL = 36, PR = 10, PT = 10, PB = 24;

function ticks(max: number, n = 3) {
  if (max <= 0) return [0];
  const step = Math.pow(10, Math.floor(Math.log10(max / n)));
  const nice = [1, 2, 2.5, 5, 10].map((m) => m * step).find((s) => max / s <= n) ?? step * 10;
  return Array.from({ length: Math.floor(max / nice) + 1 }, (_, i) => +(i * nice).toFixed(6));
}

export function LineSmall({ title, points, color, refValue, refLabel, unit, maxY }: {
  title: string; points: Pt[]; color: string; refValue?: number; refLabel?: string; unit: Unit; maxY?: number;
}) {
  const format = fmt(unit);
  const [hi, setHi] = useState<number | null>(null);
  const vals = points.map((p) => p.y ?? 0);
  const top = maxY ?? (Math.max(...vals, refValue ?? 0) * 1.15 || 1);
  const ts = ticks(top);
  const yMax = Math.max(top, ts.at(-1) ?? top);
  const X = (i: number) => PL + (points.length <= 1 ? (W - PL - PR) / 2 : (i / (points.length - 1)) * (W - PL - PR));
  const Y = (v: number) => PT + (1 - v / yMax) * (H - PT - PB);
  const segs: string[] = [];
  let cur = "";
  points.forEach((p, i) => {
    if (p.y === null) { if (cur) segs.push(cur); cur = ""; return; }
    cur += `${cur ? "L" : "M"}${X(i).toFixed(1)} ${Y(p.y).toFixed(1)}`;
  });
  if (cur) segs.push(cur);
  const h = hi !== null ? points[hi] : null;
  return (
    <figure className="card relative p-4">
      <figcaption className="text-[0.82rem] font-medium text-ink">{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={title}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const x = ((e.clientX - r.left) / r.width) * W;
          let best = 0;
          points.forEach((_, i) => { if (Math.abs(X(i) - x) < Math.abs(X(best) - x)) best = i; });
          setHi(best);
        }}
        onMouseLeave={() => setHi(null)}>
        {ts.map((v) => (
          <g key={v}>
            <line x1={PL} x2={W - PR} y1={Y(v)} y2={Y(v)} stroke="var(--line)" strokeWidth="1" />
            <text x={PL - 6} y={Y(v) + 3.5} textAnchor="end" fontSize="10" fill="var(--subtle)">{format(v)}</text>
          </g>
        ))}
        {refValue !== undefined && (
          <g>
            <line x1={PL} x2={W - PR} y1={Y(refValue)} y2={Y(refValue)} stroke="var(--ink-soft)" strokeWidth="1" strokeDasharray="4 3" />
            <text x={W - PR} y={Y(refValue) - 4} textAnchor="end" fontSize="10" fill="var(--muted)">{refLabel}</text>
          </g>
        )}
        {segs.map((d) => <path key={d} d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />)}
        {points.map((p, i) => p.y !== null && (points[i - 1]?.y ?? null) === null && (points[i + 1]?.y ?? null) === null
          ? <circle key={i} cx={X(i)} cy={Y(p.y)} r="4" fill={color} stroke="#fff" strokeWidth="2" /> : null)}
        {points.length > 0 && <text x={PL} y={H - 6} fontSize="10" fill="var(--subtle)">{points[0].x}</text>}
        {points.length > 1 && <text x={W - PR} y={H - 6} textAnchor="end" fontSize="10" fill="var(--subtle)">{points.at(-1)!.x}</text>}
        {h && hi !== null && h.y !== null && (
          <g>
            <line x1={X(hi)} x2={X(hi)} y1={PT} y2={H - PB} stroke="var(--line-strong)" />
            <circle cx={X(hi)} cy={Y(h.y)} r="4" fill={color} stroke="#fff" strokeWidth="2" />
          </g>
        )}
      </svg>
      {h && (
        <div className="tip" style={{ left: 16, top: 34 }}>
          <span className="text-muted">{h.x}</span> · <b className="tabular">{h.y === null ? "—" : format(h.y)}</b>
        </div>
      )}
    </figure>
  );
}

export function BarsSmall({ title, bars, unit, note }: {
  title: string; bars: { x: string; y: number; color: string; tip?: string }[]; unit: Unit; note?: React.ReactNode;
}) {
  const format = fmt(unit);
  const [hi, setHi] = useState<number | null>(null);
  const top = Math.max(...bars.map((b) => b.y), 1) * 1.1;
  const ts = ticks(top);
  const yMax = Math.max(top, ts.at(-1) ?? top);
  const bw = (W - PL - PR) / Math.max(bars.length, 1);
  const Y = (v: number) => PT + (1 - v / yMax) * (H - PT - PB);
  return (
    <figure className="card relative p-4">
      <figcaption className="text-[0.82rem] font-medium text-ink">{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={title} onMouseLeave={() => setHi(null)}>
        {ts.map((v) => (
          <g key={v}>
            <line x1={PL} x2={W - PR} y1={Y(v)} y2={Y(v)} stroke="var(--line)" />
            <text x={PL - 6} y={Y(v) + 3.5} textAnchor="end" fontSize="10" fill="var(--subtle)">{format(v)}</text>
          </g>
        ))}
        {bars.map((b, i) => {
          const x = PL + i * bw + 1, w = Math.max(bw - 2, 1), y = Y(b.y), h = H - PB - y;
          return (
            <g key={i} onMouseEnter={() => setHi(i)}>
              <rect x={PL + i * bw} y={PT} width={bw} height={H - PT - PB} fill="transparent" />
              {h > 0 && <path d={`M${x} ${H - PB}V${y + Math.min(3, h)}q0 -3 3 -3h${Math.max(w - 6, 0)}q3 0 3 3V${H - PB}z`} fill={b.color} opacity={hi === null || hi === i ? 1 : 0.45} />}
            </g>
          );
        })}
        <line x1={PL} x2={W - PR} y1={H - PB} y2={H - PB} stroke="var(--line-strong)" />
        {bars.length > 0 && <text x={PL} y={H - 6} fontSize="10" fill="var(--subtle)">{bars[0].x}</text>}
        {bars.length > 1 && <text x={W - PR} y={H - 6} textAnchor="end" fontSize="10" fill="var(--subtle)">{bars.at(-1)!.x}</text>}
      </svg>
      {hi !== null && bars[hi] && (
        <div className="tip" style={{ left: 16, top: 34 }}>
          <span className="text-muted">{bars[hi].tip ?? bars[hi].x}</span> · <b className="tabular">{format(bars[hi].y)}</b>
        </div>
      )}
      {note && <div className="mt-2 text-[0.75rem] text-muted">{note}</div>}
    </figure>
  );
}
