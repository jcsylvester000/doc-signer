import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { store } from "@/lib/store";
import { Card, Button, Badge } from "@/components/ui";
import { formatDate } from "@/lib/utils";
import { Plus, FileText, PencilLine, Send, Folder, Archive } from "lucide-react";
import { MoveFolder } from "@/components/template/MoveFolder";
import { TemplateActions } from "@/components/template/TemplateActions";
import { RestoreButton } from "@/components/template/RestoreButton";

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ folder?: string; archived?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { folder, archived } = await searchParams;
  const showArchived = archived === "1";

  const all = await store.listTemplates(user.account_id);
  const folders = Array.from(new Set(all.map((t) => t.folder).filter(Boolean))) as string[];
  const archivedList = await store.listArchivedTemplates(user.account_id);

  const templates = showArchived ? archivedList
    : folder
      ? (folder === "__none__" ? all.filter((t) => !t.folder) : all.filter((t) => t.folder === folder))
      : all;

  const chip = (label: string, href: string, active: boolean, extra = "") => (
    <Link href={href} className={`rounded-full px-3 py-1.5 text-xs font-medium ${active ? "bg-primary text-primary-foreground" : "border border-border bg-white text-slate-600 hover:bg-slate-50"} ${extra}`}>{label}</Link>
  );

  return (
    <div className="mx-auto max-w-6xl px-8 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">{showArchived ? "Archived templates" : "Templates"}</h1>
        {!showArchived && <Link href="/templates/new"><Button><Plus size={18} /> New document</Button></Link>}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {chip("All", "/templates", !folder && !showArchived)}
        {folders.length > 0 && chip("No folder", "/templates?folder=__none__", folder === "__none__")}
        {folders.map((f) => chip(f, `/templates?folder=${encodeURIComponent(f)}`, folder === f))}
        {archivedList.length > 0 && chip(`Archived (${archivedList.length})`, "/templates?archived=1", showArchived)}
      </div>

      {templates.length === 0 ? (
        <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
          {showArchived ? <Archive className="mb-3 text-slate-300" size={40} /> : <FileText className="mb-3 text-slate-300" size={40} />}
          <p className="font-medium text-slate-700">{showArchived ? "Nothing archived" : "No templates here"}</p>
          {!showArchived && (
            <>
              <p className="mb-4 text-sm text-muted">Upload a PDF and place fields to get started.</p>
              <Link href="/templates/new"><Button><Plus size={18} /> Create your first template</Button></Link>
            </>
          )}
        </Card>
      ) : (
        <div className="grid gap-3">
          {templates.map((t) => (
            <Card key={t.id} className="flex items-center justify-between p-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{t.name}</span>
                  {t.folder && !showArchived && <span className="flex items-center gap-1 text-xs text-muted"><Folder size={12} /> {t.folder}</span>}
                  <Badge color="blue">{t.fields.length} fields</Badge>
                  <Badge>{t.submitters.length} {t.submitters.length === 1 ? "party" : "parties"}</Badge>
                </div>
                <div className="mt-1 text-xs text-muted">
                  {t.schema.length} document{t.schema.length === 1 ? "" : "s"} · {showArchived ? `archived ${formatDate(t.archived_at)}` : `updated ${formatDate(t.updated_at)}`}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {showArchived ? (
                  <RestoreButton templateId={t.id} />
                ) : (
                  <>
                    <MoveFolder templateId={t.id} current={t.folder ?? null} folders={folders} />
                    <Link href={`/templates/${t.id}`}><Button variant="outline" size="sm"><PencilLine size={16} /> Edit</Button></Link>
                    <Link href={`/templates/${t.id}?send=1`}><Button size="sm"><Send size={16} /> Send</Button></Link>
                    <TemplateActions templateId={t.id} />
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
