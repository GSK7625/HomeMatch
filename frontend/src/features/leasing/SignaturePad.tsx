"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { Eraser, PenTool, Type } from "lucide-react";

interface SignaturePadProps {
  onChange: (dataUrl: string | null) => void;
}

const INK_COLORS = [
  { label: "Xanh mực", value: "#1e3a8a" },
  { label: "Đen", value: "#1c1917" },
];

export function SignaturePad({ onChange }: SignaturePadProps) {
  const [mode, setMode] = useState<"draw" | "type">("draw");
  const [inkColor, setInkColor] = useState("#1e3a8a");
  const [typedName, setTypedName] = useState("");
  const [typedPreviewUrl, setTypedPreviewUrl] = useState<string | null>(null);
  const [hasStroke, setHasStroke] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const setupCanvas = useCallback(
    (canvas: HTMLCanvasElement) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = 360;
      const height = 115;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(dpr, dpr);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = inkColor;
      }
      return ctx;
    },
    [inkColor]
  );

  const clearDraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupCanvas(canvas);
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
    onChange(null);
  }, [setupCanvas, onChange]);

  useEffect(() => {
    if (mode === "draw") {
      clearDraw();
    }
  }, [mode, clearDraw]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) ctx.strokeStyle = inkColor;
  }, [inkColor]);

  // Render Vietnamese-safe handwriting signature onto offscreen canvas, auto-fitting width cleanly
  useEffect(() => {
    if (mode !== "type") return;
    const text = typedName.trim();
    if (!text) {
      setTypedPreviewUrl(null);
      onChange(null);
      return;
    }

    let cancelled = false;
    const renderSignature = async () => {
      const sigFontFamily =
        getComputedStyle(document.documentElement).getPropertyValue("--font-signature").trim() ||
        '"Dancing Script", Georgia, serif';

      // Ensure Vietnamese webfont is loaded before painting to canvas
      if (document.fonts) {
        try {
          await document.fonts.load(`700 48px ${sigFontFamily}`, text);
        } catch {
          // fallback gracefully
        }
      }
      if (cancelled) return;

      const canvas = document.createElement("canvas");
      const width = 560;
      const height = 150;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Shrink font size smoothly until the entire Vietnamese name fits with generous margins
      let fontSize = 54;
      const maxTextWidth = width - 48;
      while (fontSize > 24) {
        ctx.font = `700 ${fontSize}px ${sigFontFamily}`;
        if (ctx.measureText(text).width <= maxTextWidth) break;
        fontSize -= 2;
      }

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = inkColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 ${fontSize}px ${sigFontFamily}`;
      ctx.fillText(text, width / 2, height / 2);

      const dataUrl = canvas.toDataURL("image/png");
      setTypedPreviewUrl(dataUrl);
      onChange(dataUrl);
    };

    renderSignature();
    return () => {
      cancelled = true;
    };
  }, [mode, typedName, inkColor, onChange]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 360,
      y: ((e.clientY - rect.top) / rect.height) * 115,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getPoint(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    if (!hasStroke) setHasStroke(true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.releasePointerCapture(e.pointerId);
      onChange(canvas.toDataURL("image/png"));
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink-secondary">Chữ ký tên điện tử:</span>

        <div
          role="tablist"
          aria-label="Phương thức tạo chữ ký"
          className="flex items-center gap-1 bg-subtle border border-stone-200 p-0.5 rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "draw"}
            onClick={() => setMode("draw")}
            className={cn(
              "px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer",
              mode === "draw"
                ? "bg-surface text-primary-700 shadow-card"
                : "text-ink-muted hover:text-ink-primary"
            )}
          >
            <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ký tay</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "type"}
            onClick={() => setMode("type")}
            className={cn(
              "px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer",
              mode === "type"
                ? "bg-surface text-primary-700 shadow-card"
                : "text-ink-muted hover:text-ink-primary"
            )}
          >
            <Type className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Theo tên</span>
          </button>
        </div>
      </div>

      {mode === "draw" ? (
        <div className="relative rounded-xl border-2 border-dashed border-stone-300 bg-surface overflow-hidden">
          <canvas
            ref={canvasRef}
            aria-label="Khung vẽ chữ ký điện tử"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-full h-[115px] touch-none cursor-crosshair block"
          />
          {!hasStroke && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-ink-muted px-3 text-center">
              Dùng chuột hoặc ngón tay ký tên vào khung này
            </div>
          )}
          <div className="px-2.5 py-1.5 border-t border-stone-200 bg-subtle flex items-center justify-between">
            <div className="flex items-center gap-2" role="group" aria-label="Chọn màu mực chữ ký">
              {INK_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setInkColor(c.value)}
                  aria-label={`Chọn màu mực ${c.label}`}
                  aria-pressed={inkColor === c.value}
                  title={c.label}
                  className={cn(
                    "w-5 h-5 rounded-full border-2 transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                    inkColor === c.value ? "border-primary-600 scale-110" : "border-white shadow-card"
                  )}
                  style={{ backgroundColor: c.value }}
                />
              ))}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={clearDraw}
              leftIcon={<Eraser className="w-3.5 h-3.5" aria-hidden="true" />}
              className="h-7 px-2 text-xs text-ink-muted hover:text-rose-700"
            >
              Xóa ký lại
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Input
              type="text"
              aria-label="Nhập họ tên để tạo chữ ký"
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
              placeholder="Nhập họ tên để tạo chữ ký..."
              containerClassName="flex-1"
            />
            <div className="flex items-center gap-2 px-1" role="group" aria-label="Chọn màu mực chữ ký">
              {INK_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setInkColor(c.value)}
                  aria-label={`Chọn màu mực ${c.label}`}
                  aria-pressed={inkColor === c.value}
                  title={c.label}
                  className={cn(
                    "w-5 h-5 rounded-full border-2 transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                    inkColor === c.value ? "border-primary-600 scale-110" : "border-white shadow-card"
                  )}
                  style={{ backgroundColor: c.value }}
                />
              ))}
            </div>
          </div>

          <div className="h-[92px] rounded-xl border-2 border-dashed border-stone-300 bg-surface flex items-center justify-center px-3 overflow-hidden">
            {typedPreviewUrl ? (
              <Image
                src={typedPreviewUrl}
                alt="Xem trước chữ ký"
                width={280}
                height={76}
                unoptimized
                className="max-h-[76px] max-w-full w-auto h-auto object-contain select-none"
              />
            ) : (
              <span className="text-xs text-ink-muted">Chữ ký mẫu sẽ hiển thị tại đây</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
