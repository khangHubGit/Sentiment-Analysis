import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Lora } from "next/font/google";
import { getLang } from "@/lib/i18n";
import { LangProvider } from "@/lib/i18n-client";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "vietnamese"], display: "swap", variable: "--font-inter" });
const lora = Lora({ subsets: ["latin", "vietnamese"], display: "swap", variable: "--font-lora" });
const mono = JetBrains_Mono({ subsets: ["latin", "vietnamese"], display: "swap", variable: "--font-jetbrains" });

export const metadata: Metadata = {
  title: { default: "Sentiment Analysis Platform", template: "%s · Sentiment Analysis Platform" },
  description: "Sentiment analysis for Vietnamese e-commerce reviews, built on graduation-thesis models trained on 143,040 Tiki reviews.",
  icons: { icon: { url: "/portrait-icon.png", type: "image/png" } },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} className={`${inter.variable} ${lora.variable} ${mono.variable}`}>
      <body className="min-h-screen antialiased selection:bg-navy/15 selection:text-navy">
        <LangProvider lang={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
