import type { Profile } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";
import { LangSwitch } from "./LangSwitch";
import { Logo } from "./Logo";
import { SideNav } from "./SideNav";

export async function AppShell({ user, children }: { user: Profile; children: React.ReactNode }) {
  const { t } = await getDict();
  const sb = await supabaseServer();
  const { data: usage } = await sb.rpc("my_usage_today");
  const used = Number(usage?.used ?? 0);
  const quota = Number(usage?.quota ?? user.daily_quota);
  const pct = Math.min(100, quota ? (used / quota) * 100 : 0);

  return (
    <div className="min-h-screen md:grid md:grid-cols-[248px_1fr]">
      <aside className="flex flex-col gap-6 border-b border-line bg-paper-subtle/60 px-3 py-5 md:sticky md:top-0 md:h-screen md:border-r md:border-b-0">
        <div className="px-3"><Logo href="/app" compact /></div>
        <SideNav
          items={[
            { href: "/app", label: t.app.overview, exact: true },
            { href: "/app/analyze", label: t.app.analyze },
            { href: "/app/batch", label: t.app.batch },
            { href: "/app/analyses", label: t.app.history },
            { href: "/app/api-keys", label: t.app.apiKeys },
          ]}
        />
        {user.role === "admin" && (
          <SideNav
            title={t.app.admin}
            items={[
              { href: "/admin", label: t.app.monitoring, exact: true },
              { href: "/admin/models", label: t.app.models },
              { href: "/admin/feedback", label: t.app.feedback },
              { href: "/admin/users", label: t.app.users },
              { href: "/admin/audit", label: t.app.audit },
            ]}
          />
        )}
        <div className="mt-auto space-y-4 px-3">
          <div>
            <div className="flex justify-between text-[0.76rem] text-muted">
              <span>{t.app.usageToday}</span>
              <span className="tabular">{used.toLocaleString()} / {quota.toLocaleString()}</span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-line">
              <div className="h-1.5 rounded-full bg-navy" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <div className="border-t border-line pt-3">
            <p className="truncate text-[0.86rem] font-medium text-ink">{user.full_name || user.email}</p>
            <p className="truncate text-[0.75rem] text-subtle">{user.email}</p>
            <div className="mt-2 flex items-center justify-between">
              <LangSwitch />
              <form action="/auth/signout" method="post">
                <button className="cursor-pointer text-[0.82rem] text-muted hover:text-ink">{t.auth.signOut}</button>
              </form>
            </div>
          </div>
        </div>
      </aside>
      <main className="min-w-0 px-5 py-8 md:px-10">
        <div className="mx-auto max-w-[1080px]">{children}</div>
      </main>
    </div>
  );
}

export function PageHead({ title, lead, actions }: { title: string; lead?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-editorial text-[2rem] leading-tight text-[#24231e]">{title}</h1>
        {lead && <p className="mt-2 max-w-[64ch] text-[0.95rem] text-muted">{lead}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}
