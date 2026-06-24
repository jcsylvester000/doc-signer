import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { logoutAction } from "@/lib/actions/auth";
import { FileSignature, LayoutDashboard, FileText, Send, LogOut, Bell, Settings } from "lucide-react";
import { store } from "@/lib/store";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const unread = await store.unreadCount(user.account_id);

  const nav = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/templates", label: "Templates", icon: FileText },
    { href: "/submissions", label: "Submissions", icon: Send },
    { href: "/notifications", label: "Notifications", icon: Bell, badge: unread },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-60 flex-col border-r border-border bg-white">
        <div className="flex items-center gap-2 px-5 py-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <FileSignature size={18} />
          </div>
          <span className="text-lg font-bold tracking-tight">Doc-Signer</span>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {nav.map((n) => (
            <Link key={n.href} href={n.href}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-accent hover:text-primary">
              <n.icon size={18} /> <span className="flex-1">{n.label}</span>
              {"badge" in n && (n.badge ?? 0) > 0 && (
                <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">{n.badge}</span>
              )}
            </Link>
          ))}
        </nav>
        <div className="border-t border-border p-3">
          <div className="mb-2 px-2 text-sm">
            <div className="font-medium text-slate-800">{user.first_name} {user.last_name}</div>
            <div className="truncate text-xs text-muted">{user.email}</div>
          </div>
          <form action={logoutAction}>
            <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              <LogOut size={18} /> Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="flex-1 overflow-x-hidden bg-background">{children}</main>
    </div>
  );
}
