'use client';

import { useState } from "react";
import { SwatchIcon } from "@heroicons/react/24/outline";
import { paletteEntries, useTradingStore } from "@/lib/store";

const PalettePanel = () => {
  const palette = useTradingStore((state) => state.palette);
  const setPaletteColor = useTradingStore((state) => state.setPaletteColor);
  const [expanded, setExpanded] = useState(true);

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-surface-700 bg-surface-800/80 p-4 shadow-panel backdrop-blur">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <SwatchIcon className="h-5 w-5 text-accent" />
          Palette
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="text-xs uppercase tracking-wide text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {expanded ? "Collapse" : "Expand"}
        </button>
      </header>
      {expanded && (
        <ul className="grid grid-cols-2 gap-3 text-xs">
          {paletteEntries.map((entry) => (
            <li
              key={entry.key}
              className="flex items-center justify-between rounded-lg border border-surface-600 bg-surface-700/80 px-3 py-2"
            >
              <span className="uppercase tracking-wide text-zinc-400">{entry.label}</span>
              <input
                type="color"
                value={palette[entry.key]}
                onChange={(event) => setPaletteColor(entry.key, event.target.value)}
                className="h-8 w-16 cursor-pointer rounded border border-surface-500 bg-transparent p-0"
                aria-label={`Update ${entry.label} color`}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default PalettePanel;
