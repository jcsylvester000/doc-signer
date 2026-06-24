"use client";
import { useEffect, useRef, useState } from "react";

// pdf.js is loaded dynamically (client only) to avoid SSR issues.
let pdfjsLib: typeof import("pdfjs-dist") | null = null;
const docCache = new Map<string, Promise<import("pdfjs-dist").PDFDocumentProxy>>();

async function getPdfjs() {
  if (!pdfjsLib) {
    pdfjsLib = await import("pdfjs-dist");
    pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }
  return pdfjsLib;
}

function loadDoc(url: string) {
  if (!docCache.has(url)) {
    docCache.set(url, (async () => {
      const lib = await getPdfjs();
      return lib.getDocument(url).promise;
    })());
  }
  return docCache.get(url)!;
}

export function PdfPage({
  fileUrl, pageIndex, onSize, className,
}: {
  fileUrl: string;
  pageIndex: number; // 0-based
  onSize?: (ratio: number) => void; // height/width
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const doc = await loadDoc(fileUrl);
        if (cancelled) return;
        const page = await doc.getPage(pageIndex + 1);
        const viewport = page.getViewport({ scale: 1 });
        onSize?.(viewport.height / viewport.width);
        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const scale = (900 / viewport.width) * dpr; // render at a comfortable resolution
        const vp = page.getViewport({ scale });
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext("2d")!;
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
      } catch (e) {
        console.error("[pdf] render failed", e);
        if (!cancelled) setError(true);
      }
    })();
    return () => { cancelled = true; };
  }, [fileUrl, pageIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) {
    return <div className="flex h-64 items-center justify-center text-sm text-muted">Could not render page</div>;
  }
  return <canvas ref={canvasRef} className={className} style={{ width: "100%", height: "auto", display: "block" }} />;
}
