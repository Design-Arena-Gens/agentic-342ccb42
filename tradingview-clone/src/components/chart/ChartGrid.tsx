'use client';

import clsx from "clsx";
import { useMemo } from "react";
import { LAYOUTS, useTradingStore } from "@/lib/store";
import ChartViewport from "./ChartViewport";

const ChartGrid = () => {
  const layoutId = useTradingStore((state) => state.layoutId);
  const viewports = useTradingStore((state) => state.viewports);
  const setLayout = useTradingStore((state) => state.setLayout);

  const layout = useMemo(() => LAYOUTS.find((item) => item.id === layoutId) ?? LAYOUTS[0], [layoutId]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
        <span className="uppercase tracking-wide text-zinc-500">Layout</span>
        {LAYOUTS.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setLayout(option.id)}
            className={clsx(
              "rounded-lg border px-3 py-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              option.id === layout.id
                ? "border-accent/70 bg-accent/10 text-accent"
                : "border-surface-600 text-zinc-300 hover:border-accent/60 hover:text-accent"
            )}
          >
            {option.name}
          </button>
        ))}
      </div>
      <div
        className={clsx(
          "grid gap-4",
          layout.id === "single" && "grid-cols-1",
          layout.id === "dual" && "grid-cols-1 lg:grid-cols-2",
          layout.id === "quad" && "grid-cols-1 lg:grid-cols-2"
        )}
      >
        {viewports.map((viewport) => (
          <ChartViewport key={viewport.id} viewport={viewport} layoutSlots={layout.slots} />
        ))}
      </div>
    </div>
  );
};

export default ChartGrid;
