import Link from "next/link";
import type { Dict } from "@/lib/dict";
import { getProfile } from "@/lib/auth";
import { LangSwitch } from "./LangSwitch";
import { Logo } from "./Logo";

export async function PublicNav({ t }: { t: Dict }) {
  const user = await getProfile();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur">
      <nav className="mx-auto flex h-[60px] max-w-[1120px] items-center gap-6 px-5 text-[0.88rem]">
        <span className="mr-auto"><Logo /></span>
        <Link href="/#product" className="hidden text-muted hover:text-ink sm:inline">{t.nav.product}</Link>
        <Link href="/#model" className="hidden text-muted hover:text-ink sm:inline">{t.nav.model}</Link>
        <Link href="/docs/api" className="hidden text-muted hover:text-ink sm:inline">{t.nav.api}</Link>
        <LangSwitch />
        {user ? (
          <Link href="/app" className="btn btn-primary btn-sm">{t.nav.app}</Link>
        ) : (
          <>
            <Link href="/login" className="whitespace-nowrap text-ink hover:text-bronze">{t.nav.signIn}</Link>
            <Link href="/signup" className="btn btn-primary btn-sm">{t.nav.start}</Link>
          </>
        )}
      </nav>
    </header>
  );
}

export function PublicFooter({ t }: { t: Dict }) {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-3 px-5 py-10 text-[0.86rem] text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>{t.landing.footer}</p>
        <div className="flex gap-5">
          <a className="link" href="https://nguyentrankhang.vercel.app" target="_blank" rel="noopener">{t.landing.portfolio}</a>
          <Link className="link" href="/docs/api">API</Link>
        </div>
      </div>
    </footer>
  );
}
