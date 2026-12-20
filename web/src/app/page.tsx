import Link from "next/link";
import { MixBar } from "@/components/MixBar";
import { PublicFooter, PublicNav } from "@/components/PublicChrome";
import { SentimentBadge } from "@/components/Sentiment";
import { getDict } from "@/lib/i18n";

const SAMPLE = [
  { text: "Giao sai màu, nhắn shop không trả lời", label: "neg" as const, conf: 0.94 },
  { text: "Tạm được, giá hơi cao so với chất lượng", label: "neu" as const, conf: 0.73 },
  { text: "Hộp móp nhưng sản phẩm vẫn dùng tốt", label: "neu" as const, conf: 0.52, low: true },
];

export default async function Landing() {
  const { t } = await getDict();
  const L = t.landing;
  return (
    <>
      <PublicNav t={t} />
      <main className="mx-auto max-w-[1120px] px-5">
        {/* Hero */}
        <section className="grid items-center gap-12 pt-16 pb-20 md:grid-cols-[1.1fr_1fr] md:pt-24">
          <div>
            <p className="eyebrow">{L.eyebrow}</p>
            <h1 className="font-editorial mt-4 text-[clamp(2.3rem,5vw,3.6rem)] leading-[1.1] text-[#24231e] [text-wrap:balance]">{L.h1}</h1>
            <p className="quote-rule mt-6 max-w-[56ch] text-[1.05rem] leading-relaxed text-ink-soft">{L.lead}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup" className="btn btn-primary">{L.ctaPrimary}</Link>
              <Link href="#model" className="btn btn-outline">{L.ctaSecondary}</Link>
            </div>
            <p className="mt-4 text-[0.82rem] text-subtle">{L.freeNote}</p>
          </div>

          <div className="card p-5 shadow-[0_10px_40px_#26211b14]">
            <div className="flex items-center justify-between">
              <span className="text-[0.8rem] font-medium text-muted">{L.sampleTitle}</span>
              <span className="tabular text-[0.75rem] text-subtle">noi-chien-khong-dau.csv · 1,284</span>
            </div>
            <div className="mt-4"><MixBar counts={{ neg: 141, neu: 77, pos: 1066 }} /></div>
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-[0.78rem] font-medium text-muted">{t.result.toRead}</p>
              <ul className="mt-2 divide-y divide-[#efece4]">
                {SAMPLE.map((s) => (
                  <li key={s.text} className="flex items-start justify-between gap-3 py-2.5 text-[0.86rem]">
                    <span className="text-ink-soft">{s.text}</span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <SentimentBadge label={s.label} t={t} size="sm" />
                      {s.low && <span className="text-[0.7rem] text-bronze">{t.result.lowConf}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="product" className="scroll-mt-20 border-t border-line py-16">
          <h2 className="font-editorial text-[clamp(1.6rem,3vw,2.1rem)] text-[#24231e]">{L.featuresTitle}</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {L.features.map((f) => (
              <div key={f.t} className="card p-5">
                <h3 className="font-editorial text-[1.15rem] text-ink">{f.t}</h3>
                <p className="mt-2 text-[0.9rem] leading-relaxed text-muted">{f.d}</p>
              </div>
            ))}
          </div>
          <ol className="mt-12 grid gap-6 sm:grid-cols-3">
            {L.how.map((s, i) => (
              <li key={s.t} className="border-t border-line-strong pt-4">
                <span className="tabular font-mono text-[0.8rem] text-bronze">0{i + 1}</span>
                <h3 className="mt-1 font-editorial text-[1.15rem]">{s.t}</h3>
                <p className="mt-1 text-[0.9rem] text-muted">{s.d}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Honest numbers */}
        <section id="model" className="scroll-mt-20 border-t border-line py-16">
          <div className="grid gap-10 md:grid-cols-[1fr_1.1fr]">
            <div>
              <h2 className="font-editorial text-[clamp(1.6rem,3vw,2.1rem)] text-[#24231e]">{L.honestTitle}</h2>
              <p className="mt-4 max-w-[52ch] leading-relaxed text-ink-soft">{L.honestLead}</p>
              <p className="note-box mt-6">{L.honestNote}</p>
            </div>
            <div className="grid content-start gap-4 sm:grid-cols-3">
              {[
                [L.honestAcc, "90.8%"],
                [L.honestF1, "0.66"],
                [L.honestNeu, "0.31"],
              ].map(([k, v], i) => (
                <div key={k} className={`card p-5 ${i === 2 ? "border-[#c99a5b] bg-bronze-tint" : ""}`}>
                  <div className="text-[0.8rem] text-muted">{k}</div>
                  <div className="tabular mt-2 font-editorial text-[2.2rem] leading-none">{v}</div>
                </div>
              ))}
              <div className="card p-5 sm:col-span-3">
                <h3 className="font-editorial text-[1.15rem]">{L.monitorTitle}</h3>
                <p className="mt-2 text-[0.9rem] leading-relaxed text-muted">{L.monitorLead}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="card mt-4 flex flex-col items-start gap-4 p-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-editorial text-[1.5rem] text-[#24231e]">{t.tagline}</p>
          <Link href="/signup" className="btn btn-primary">{L.ctaPrimary}</Link>
        </section>
      </main>
      <PublicFooter t={t} />
    </>
  );
}
