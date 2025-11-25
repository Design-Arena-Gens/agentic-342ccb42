'use client';

import { useMemo, useState } from "react";
import clsx from "clsx";
import { MagnifyingGlassIcon, PlusCircleIcon, TrashIcon } from "@heroicons/react/24/outline";
import { IndicatorConfig } from "@/lib/types";
import { IndicatorMeta, useTradingStore } from "@/lib/store";
import { nanoid } from "@/lib/utils";

const formatLabel = (key: string) => key.replace(/([A-Z])/g, " $1").replace(/^\w/, (char) => char.toUpperCase());

const IndicatorPanel = () => {
  const [query, setQuery] = useState("");
  const indicatorLibrary = useTradingStore((state) => state.indicatorLibrary);
  const selectedViewportId = useTradingStore((state) => state.selectedViewportId);
  const viewports = useTradingStore((state) => state.viewports);
  const addIndicator = useTradingStore((state) => state.addIndicator);
  const updateIndicator = useTradingStore((state) => state.updateIndicator);
  const removeIndicator = useTradingStore((state) => state.removeIndicator);

  const selectedViewport = viewports.find((viewport) => viewport.id === selectedViewportId);
  const activeIndicators = selectedViewport?.indicators ?? [];

  const filteredLibrary = useMemo(() => {
    if (!query.trim()) return indicatorLibrary;
    return indicatorLibrary.filter((indicator) => {
      const haystack = `${indicator.name} ${indicator.description}`.toLowerCase();
      return haystack.includes(query.toLowerCase());
    });
  }, [indicatorLibrary, query]);

  const appendIndicator = (indicator: IndicatorMeta) => {
    if (!selectedViewport) return;
    const config: IndicatorConfig = {
      id: nanoid(),
      name: indicator.id,
      color: indicator.id === "sma" ? "#26c6da" : indicator.id === "ema" ? "#ce93d8" : undefined,
      params: indicator.defaultParams,
      overlay: indicator.overlay,
    };
    addIndicator(selectedViewport.id, config);
  };

  const updateParam = (indicatorId: string, key: string, value: number) => {
    if (!selectedViewport) return;
    updateIndicator(selectedViewport.id, indicatorId, {
      params: { ...activeIndicators.find((item) => item.id === indicatorId)?.params, [key]: value },
    });
  };

  const deleteIndicator = (indicatorId: string) => {
    if (!selectedViewport) return;
    removeIndicator(selectedViewport.id, indicatorId);
  };

  return (
    <section
      aria-label="Indicators and strategies"
      className="flex h-full flex-col gap-3 rounded-2xl border border-surface-700 bg-surface-800/80 p-4 shadow-panel backdrop-blur"
    >
      <header className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-100">Indicators &amp; Strategies</h2>
        <span className="rounded-full bg-surface-700 px-2 py-0.5 text-[11px] text-zinc-400">
          {activeIndicators.length} active
        </span>
      </header>
      <div className="relative">
        <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search indicators..."
          className="w-full rounded-lg border border-surface-600 bg-surface-700 py-2 pl-9 pr-3 text-sm text-zinc-200 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
        />
      </div>
      <div className="grid grid-cols-1 gap-3 overflow-y-auto pr-1 text-sm" role="list">
        {filteredLibrary.map((indicator) => {
          const alreadyAdded = activeIndicators.some((item) => item.name === indicator.id);
          return (
            <article
              key={indicator.id}
              className="flex flex-col gap-2 rounded-xl border border-surface-600 bg-surface-700/70 p-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-100">{indicator.name}</h3>
                  <p className="mt-1 text-xs text-zinc-400">{indicator.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => appendIndicator(indicator)}
                  disabled={!selectedViewport || alreadyAdded}
                  className={clsx(
                    "flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                    alreadyAdded
                      ? "cursor-not-allowed border-surface-600 bg-surface-700 text-zinc-500"
                      : "border-accent/60 bg-accent/10 text-accent hover:bg-accent/20"
                  )}
                >
                  <PlusCircleIcon className="h-4 w-4" aria-hidden />
                  Add
                </button>
              </div>
              <div className="flex items-center gap-3 text-[11px] uppercase tracking-wide text-zinc-500">
                <span>{indicator.overlay ? "Overlay" : "Separate Pane"}</span>
                <span>&middot;</span>
                <span>Default: {Object.entries(indicator.defaultParams).map(([key, value]) => `${key} ${value}`).join(", ")}</span>
              </div>
            </article>
          );
        })}
        {filteredLibrary.length === 0 && (
          <div className="rounded-xl border border-surface-600 bg-surface-700/70 p-4 text-center text-xs text-zinc-400">
            No indicators found for “{query}”.
          </div>
        )}
      </div>
      <div className="rounded-2xl border border-surface-700 bg-surface-900/80 p-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Active Indicators</h3>
        {activeIndicators.length === 0 && (
          <p className="mt-3 text-xs text-zinc-500">Indicators you add will appear here for quick adjustments.</p>
        )}
        <ul className="mt-2 flex flex-col gap-3">
          {activeIndicators.map((indicator) => (
            <li key={indicator.id} className="rounded-xl border border-surface-600 bg-surface-700/60 p-3">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-sm font-semibold text-zinc-100">{indicator.name.toUpperCase()}</span>
                  <div className="mt-1 text-[11px] uppercase tracking-wide text-zinc-500">
                    {indicator.overlay ? "Overlay" : "Separate Pane"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteIndicator(indicator.id)}
                  className="rounded-md border border-transparent p-1 text-zinc-500 hover:border-bearish/40 hover:text-bearish focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bearish/60"
                >
                  <TrashIcon className="h-4 w-4" aria-hidden />
                  <span className="sr-only">Remove indicator</span>
                </button>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2">
                {Object.entries(indicator.params).map(([key, value]) => (
                  <div key={key} className="flex flex-col gap-1">
                    <label className="text-[11px] uppercase tracking-wide text-zinc-500" htmlFor={`${indicator.id}-${key}`}>
                      {formatLabel(key)}
                    </label>
                    <input
                      id={`${indicator.id}-${key}`}
                      type="number"
                      value={value}
                      min={1}
                      step={1}
                      onChange={(event) => updateParam(indicator.id, key, Number(event.target.value))}
                      className="rounded-md border border-surface-600 bg-surface-800 px-2 py-1 text-xs text-zinc-100 focus:border-accent focus:outline-none"
                    />
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default IndicatorPanel;
