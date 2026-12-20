"use client";

import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n-client";

export function LangSwitch() {
  const { lang } = useT();
  const router = useRouter();
  const set = (l: "vi" | "en") => {
    document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
  return (
    <div className="flex gap-0.5 text-[0.82rem]" role="group" aria-label="Language">
      {(["vi", "en"] as const).map((l) => (
        <button
          key={l}
          onClick={() => set(l)}
          aria-pressed={lang === l}
          className={`cursor-pointer px-1.5 py-1 ${lang === l ? "text-bronze underline underline-offset-4" : "text-muted hover:text-ink"}`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
