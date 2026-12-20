export function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "good" | "warn" | "bad" }) {
  const toneText = { good: "OK", warn: "Watch", bad: "Act" } as const;
  const toneColor = { good: "var(--pos)", warn: "var(--neu)", bad: "var(--neg)" } as const;
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[0.78rem] text-muted">{label}</div>
        {tone && (
          <span className="inline-flex items-center gap-1 text-[0.7rem] font-medium text-ink-soft">
            <span className="h-2 w-2 rounded-full" style={{ background: toneColor[tone] }} aria-hidden />
            {toneText[tone]}
          </span>
        )}
      </div>
      <div className="tabular mt-1.5 font-editorial text-[1.7rem] leading-tight text-ink">{value}</div>
      {hint && <div className="mt-1 text-[0.75rem] text-subtle">{hint}</div>}
    </div>
  );
}
