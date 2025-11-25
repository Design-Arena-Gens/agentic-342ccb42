'use client';

import clsx from "clsx";
import { useMemo, useState } from "react";
import { AdjustmentsHorizontalIcon, ArrowPathRoundedSquareIcon, LockClosedIcon, LockOpenIcon, TrashIcon } from "@heroicons/react/24/outline";
import { LineStyle } from "@/lib/types";
import { useTradingStore } from "@/lib/store";

const lineStyles: LineStyle[] = ["solid", "dashed", "dotted"];

const DrawingInspector = () => {
  const selectedViewportId = useTradingStore((state) => state.selectedViewportId);
  const selectedDrawingId = useTradingStore((state) => state.selectedDrawingId);
  const viewports = useTradingStore((state) => state.viewports);
  const updateDrawing = useTradingStore((state) => state.updateDrawing);
  const removeDrawing = useTradingStore((state) => state.removeDrawing);
  const duplicateDrawing = useTradingStore((state) => state.duplicateDrawing);

  const selectedViewport = useMemo(
    () => viewports.find((viewport) => viewport.id === selectedViewportId),
    [selectedViewportId, viewports]
  );
  const selectedDrawing = selectedViewport?.drawings.find((drawing) => drawing.id === selectedDrawingId);
  const [showAdvanced, setShowAdvanced] = useState(false);

  if (!selectedViewport || !selectedDrawing) {
    return (
      <section className="rounded-2xl border border-surface-700 bg-surface-800/80 p-4 text-sm text-zinc-500 shadow-panel backdrop-blur">
        Select a drawing to customize its style and properties.
      </section>
    );
  }

  const applyStyleChange = (key: keyof typeof selectedDrawing.style, value: unknown) => {
    updateDrawing(selectedViewport.id, selectedDrawing.id, {
      style: {
        ...selectedDrawing.style,
        [key]: value,
      },
    });
  };

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-surface-700 bg-surface-800/80 p-4 shadow-panel backdrop-blur">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <AdjustmentsHorizontalIcon className="h-5 w-5 text-accent" aria-hidden />
          Drawing Inspector
        </div>
        <div className="text-xs uppercase tracking-wide text-zinc-400">{selectedDrawing.tool}</div>
      </header>
      <div className="grid grid-cols-2 gap-3 text-xs">
        <label className="flex flex-col gap-2">
          <span className="uppercase tracking-wide text-zinc-500">Stroke</span>
          <input
            type="color"
            value={selectedDrawing.style.stroke}
            onChange={(event) => applyStyleChange("stroke", event.target.value)}
            className="h-8 w-full cursor-pointer rounded border border-surface-600 bg-transparent"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="uppercase tracking-wide text-zinc-500">Fill</span>
          <input
            type="color"
            value={selectedDrawing.style.fill}
            onChange={(event) => applyStyleChange("fill", event.target.value)}
            className="h-8 w-full cursor-pointer rounded border border-surface-600 bg-transparent"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="uppercase tracking-wide text-zinc-500">Width</span>
          <input
            type="range"
            min={1}
            max={12}
            value={selectedDrawing.style.width}
            onChange={(event) => applyStyleChange("width", Number(event.target.value))}
            className="accent-accent"
          />
          <span className="text-right text-[11px] text-zinc-500">{selectedDrawing.style.width}px</span>
        </label>
        <label className="flex flex-col gap-2">
          <span className="uppercase tracking-wide text-zinc-500">Opacity</span>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={selectedDrawing.style.opacity}
            onChange={(event) => applyStyleChange("opacity", Number(event.target.value))}
            className="accent-accent"
          />
          <span className="text-right text-[11px] text-zinc-500">{Math.round(selectedDrawing.style.opacity * 100)}%</span>
        </label>
      </div>
      <div className="flex items-center gap-2">
        {lineStyles.map((style) => (
          <button
            key={style}
            type="button"
            onClick={() => applyStyleChange("lineStyle", style)}
            className={clsx(
              "flex-1 rounded-lg border px-3 py-2 text-xs uppercase tracking-wide focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              selectedDrawing.style.lineStyle === style
                ? "border-accent/70 bg-accent/10 text-accent"
                : "border-surface-600 text-zinc-300 hover:border-accent/60 hover:text-accent"
            )}
          >
            {style}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() =>
            updateDrawing(selectedViewport.id, selectedDrawing.id, {
              locked: !selectedDrawing.locked,
            })
          }
          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-surface-600 px-3 py-2 text-xs uppercase tracking-wide text-zinc-300 hover:border-accent/60 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {selectedDrawing.locked ? (
            <>
              <LockClosedIcon className="h-4 w-4" aria-hidden />
              Locked
            </>
          ) : (
            <>
              <LockOpenIcon className="h-4 w-4" aria-hidden />
              Unlocked
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => duplicateDrawing(selectedViewport.id, selectedDrawing.id)}
          className="flex items-center gap-2 rounded-lg border border-accent/60 px-3 py-2 text-xs uppercase tracking-wide text-accent hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowPathRoundedSquareIcon className="h-4 w-4" aria-hidden />
          Duplicate
        </button>
        <button
          type="button"
          onClick={() => removeDrawing(selectedViewport.id, selectedDrawing.id)}
          className="rounded-lg border border-transparent px-3 py-2 text-xs uppercase tracking-wide text-bearish hover:border-bearish/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bearish/60"
        >
          <TrashIcon className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <button
        type="button"
        onClick={() => setShowAdvanced((prev) => !prev)}
        className="text-xs uppercase tracking-wide text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {showAdvanced ? "Hide advanced" : "Show advanced"}
      </button>
      {showAdvanced && (
        <div className="rounded-xl border border-surface-600 bg-surface-700/70 p-3 text-xs text-zinc-300">
          <div>
            <strong>Created:</strong>{" "}
            {new Date(selectedDrawing.createdAt).toLocaleString(undefined, {
              hour12: false,
            })}
          </div>
          <div className="mt-1">
            <strong>Points:</strong>{" "}
            {selectedDrawing.points
              .map((point) => `(${new Date(point.time).toLocaleTimeString()}, ${point.price.toFixed(2)})`)
              .join(", ")}
          </div>
        </div>
      )}
    </section>
  );
};

export default DrawingInspector;
