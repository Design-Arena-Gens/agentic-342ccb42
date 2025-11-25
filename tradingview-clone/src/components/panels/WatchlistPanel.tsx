'use client';

import { FormEvent, useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowLongRightIcon, SparklesIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { inferInstrument } from "@/lib/data";
import { WatchlistItem } from "@/lib/types";
import { useTradingStore } from "@/lib/store";
import { roundTo } from "@/lib/utils";

const formatChange = (value: number) => (value > 0 ? `+${value.toFixed(2)}` : value.toFixed(2));

const WatchlistPanel = () => {
  const watchlist = useTradingStore((state) => state.watchlist);
  const addWatchlistItem = useTradingStore((state) => state.addWatchlistItem);
  const removeWatchlistItem = useTradingStore((state) => state.removeWatchlistItem);
  const updateViewport = useTradingStore((state) => state.updateViewport);
  const setSelectedViewport = useTradingStore((state) => state.setSelectedViewport);
  const viewports = useTradingStore((state) => state.viewports);
  const selectedViewportId = useTradingStore((state) => state.selectedViewportId);

  const [symbolInput, setSymbolInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const selectedViewport = useMemo(
    () => viewports.find((viewport) => viewport.id === selectedViewportId),
    [selectedViewportId, viewports]
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = symbolInput.trim().toUpperCase();
    if (!cleaned) {
      setError("Enter a valid symbol.");
      return;
    }
    if (watchlist.some((item) => item.symbol === cleaned)) {
      setError("Symbol already in watchlist.");
      return;
    }
    const instrumentClass = inferInstrument(cleaned);
    const item: WatchlistItem = {
      symbol: cleaned,
      instrumentClass,
      name: `${instrumentClass.toUpperCase()} ${cleaned}`,
      price: Math.random() * 100 + 10,
      change: roundTo((Math.random() - 0.5) * 4, 2),
      changePercent: roundTo((Math.random() - 0.5) * 2, 2),
    };
    addWatchlistItem(item);
    setSymbolInput("");
    setError(null);
  };

  const activateSymbol = (item: WatchlistItem) => {
    if (!selectedViewport) return;
    updateViewport(selectedViewport.id, {
      symbol: item.symbol,
      instrumentClass: item.instrumentClass,
    });
    setSelectedViewport(selectedViewport.id);
  };

  return (
    <section
      aria-label="Watchlist"
      className="flex h-full flex-col gap-3 rounded-2xl border border-surface-700 bg-surface-800/80 p-4 shadow-panel backdrop-blur"
    >
      <header className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-100">Watchlist</h2>
        <SparklesIcon className="h-5 w-5 text-accent" aria-hidden />
      </header>
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          value={symbolInput}
          onChange={(event) => {
            setSymbolInput(event.target.value);
            if (error) setError(null);
          }}
          placeholder="Add symbol (e.g., NVDA)"
          className="flex-1 rounded-lg border border-surface-600 bg-surface-700 px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
          aria-label="Add symbol to watchlist"
        />
        <button
          type="submit"
          className="rounded-lg border border-accent/50 bg-accent/10 px-3 py-2 text-sm text-accent transition hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Add
        </button>
      </form>
      {error && <p className="text-xs text-bearish">{error}</p>}
      <div className="flex-1 overflow-y-auto pr-1">
        <ul className="flex flex-col gap-2 text-sm">
          {watchlist.map((item) => (
            <li
              key={item.symbol}
              className={clsx(
                "group relative flex items-center justify-between gap-3 rounded-xl border border-surface-600 bg-surface-700/70 p-3 transition-colors hover:border-accent/60 hover:bg-surface-700/90",
                selectedViewport?.symbol === item.symbol ? "border-accent/60 bg-surface-700/90" : ""
              )}
            >
              <button
                type="button"
                onClick={() => activateSymbol(item)}
                className="flex flex-1 flex-col items-start text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="text-sm font-semibold text-zinc-100">{item.symbol}</span>
                <span className="text-xs uppercase tracking-wide text-zinc-500">{item.instrumentClass}</span>
              </button>
              <div className="flex flex-col items-end text-right">
                <span className="text-sm font-semibold text-zinc-100">{item.price.toFixed(2)}</span>
                <span
                  className={clsx(
                    "flex items-center gap-1 text-xs",
                    item.change >= 0 ? "text-bullish" : "text-bearish"
                  )}
                >
                  {formatChange(item.change)} ({formatChange(item.changePercent)}%)
                  <ArrowLongRightIcon
                    className={clsx("h-4 w-4", item.change >= 0 ? "rotate-[-45deg]" : "rotate-45")}
                    aria-hidden
                  />
                </span>
              </div>
              <button
                type="button"
                onClick={() => removeWatchlistItem(item.symbol)}
                className="absolute -right-2 -top-2 rounded-full border border-transparent bg-surface-700/80 p-1 text-xs text-zinc-500 opacity-0 transition group-hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <XMarkIcon className="h-4 w-4" aria-hidden />
                <span className="sr-only">Remove {item.symbol}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default WatchlistPanel;
