"use client";
import { useEffect, useRef, useState } from "react";
import SignaturePad from "signature_pad";
import { Button } from "@/components/ui";
import { X } from "lucide-react";

const SIG_FONTS = [
  { key: "Dancing Script", css: "'Dancing Script', cursive", label: "Dancing" },
  { key: "Great Vibes", css: "'Great Vibes', cursive", label: "Great Vibes" },
  { key: "Sacramento", css: "'Sacramento', cursive", label: "Sacramento" },
  { key: "Caveat", css: "'Caveat', cursive", label: "Caveat" },
];

export function SignatureModal({
  title = "Add your signature", onClose, onComplete,
}: {
  title?: string; onClose: () => void; onComplete: (fileId: string) => void;
}) {
  const [mode, setMode] = useState<"draw" | "type">("draw");
  const [typed, setTyped] = useState("");
  const [font, setFont] = useState(SIG_FONTS[0]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePad | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "draw" || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = canvas.offsetWidth * ratio;
    canvas.height = canvas.offsetHeight * ratio;
    canvas.getContext("2d")!.scale(ratio, ratio);
    padRef.current = new SignaturePad(canvas, { penColor: "#0f172a" });
    return () => padRef.current?.off();
  }, [mode]);

  function clear() { padRef.current?.clear(); }

  async function renderTypedToCanvas(): Promise<HTMLCanvasElement> {
    // ensure the web font is loaded before drawing to canvas
    try { await (document as any).fonts?.load(`72px ${font.key}`); await (document as any).fonts?.ready; } catch {}
    const c = document.createElement("canvas");
    c.width = 720; c.height = 220;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#0f172a";
    ctx.font = `84px ${font.css}`;
    ctx.textBaseline = "middle";
    ctx.fillText(typed || "", 24, 120);
    return c;
  }

  async function save() {
    setError(null);
    let dataUrl: string;
    if (mode === "draw") {
      if (!padRef.current || padRef.current.isEmpty()) { setError("Please draw your signature."); return; }
      dataUrl = padRef.current.toDataURL("image/png");
    } else {
      if (!typed.trim()) { setError("Please type your signature."); return; }
      dataUrl = (await renderTypedToCanvas()).toDataURL("image/png");
    }
    setBusy(true);
    try {
      const blob = await (await fetch(dataUrl)).blob();
      const fd = new FormData();
      fd.append("file", new File([blob], "signature.png", { type: "image/png" }));
      const res = await fetch("/api/attachments", { method: "POST", body: fd });
      const data = await res.json();
      onComplete(data.id);
    } catch {
      setError("Could not save signature. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-t-2xl bg-white p-6 shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={20} /></button>
        </div>

        <div className="mb-3 flex gap-2">
          <button onClick={() => setMode("draw")}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${mode === "draw" ? "bg-accent text-primary" : "text-slate-600"}`}>Draw</button>
          <button onClick={() => setMode("type")}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${mode === "type" ? "bg-accent text-primary" : "text-slate-600"}`}>Type</button>
        </div>

        {mode === "draw" ? (
          <div>
            <canvas ref={canvasRef} className="h-44 w-full touch-none rounded-lg border-2 border-dashed border-border bg-slate-50" />
            <button onClick={clear} className="mt-2 text-xs text-primary hover:underline">Clear</button>
          </div>
        ) : (
          <div>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type your full name"
              className="flex h-28 w-full items-center rounded-lg border-2 border-dashed border-border bg-slate-50 px-4 text-center text-5xl"
              style={{ fontFamily: font.css }} />
            <div className="mt-3 grid grid-cols-4 gap-2">
              {SIG_FONTS.map((f) => (
                <button key={f.key} onClick={() => setFont(f)}
                  className={`truncate rounded-lg border px-2 py-2 text-2xl leading-none ${font.key === f.key ? "border-primary bg-accent" : "border-border"}`}
                  style={{ fontFamily: f.css }} title={f.label}>
                  {typed.trim() ? typed.slice(0, 6) : "Abc"}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && <p className="mt-2 text-sm text-danger">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Apply"}</Button>
        </div>
      </div>
    </div>
  );
}
