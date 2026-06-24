"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui";
import { markAllNotificationsRead } from "@/lib/actions/notifications";
import { Bell, CheckCircle2, XCircle, FileCheck2 } from "lucide-react";
import type { Notification } from "@/lib/types";

const ICON: Record<string, React.ReactNode> = {
  "form.completed": <CheckCircle2 className="text-green-600" size={18} />,
  "submission.completed": <FileCheck2 className="text-primary" size={18} />,
  "form.declined": <XCircle className="text-danger" size={18} />,
};

export function NotificationsList({ items }: { items: Notification[] }) {
  const router = useRouter();
  useEffect(() => {
    if (items.some((n) => !n.read)) {
      markAllNotificationsRead().then(() => router.refresh());
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto max-w-3xl px-8 py-8">
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Notifications</h1>
      {items.length === 0 ? (
        <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <Bell className="mb-3 text-slate-300" size={40} />
          <p className="font-medium text-slate-700">You&apos;re all caught up</p>
          <p className="text-sm text-muted">Activity from your documents will show up here.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {items.map((n) => {
            const inner = (
              <Card className={`flex items-start gap-3 p-4 ${!n.read ? "border-primary/40 bg-accent/40" : ""}`}>
                <div className="mt-0.5">{ICON[n.type] ?? <Bell className="text-slate-400" size={18} />}</div>
                <div className="flex-1">
                  <div className="text-sm font-medium text-slate-800">{n.title}</div>
                  {n.body && <div className="text-sm text-muted">{n.body}</div>}
                  <div className="mt-1 text-xs text-muted">{new Date(n.created_at).toLocaleString()}</div>
                </div>
                {!n.read && <span className="mt-1 h-2 w-2 rounded-full bg-primary" />}
              </Card>
            );
            return n.link ? <Link key={n.id} href={n.link}>{inner}</Link> : <div key={n.id}>{inner}</div>;
          })}
        </div>
      )}
    </div>
  );
}
