"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { restoreTemplate } from "@/lib/actions/templates";
import { Button } from "@/components/ui";
import { RotateCcw } from "lucide-react";

export function RestoreButton({ templateId }: { templateId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button variant="outline" size="sm" disabled={busy}
      onClick={async () => { setBusy(true); await restoreTemplate(templateId); router.refresh(); }}>
      <RotateCcw size={15} /> {busy ? "…" : "Restore"}
    </Button>
  );
}
