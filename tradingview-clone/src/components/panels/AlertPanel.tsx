'use client';

import { FormEvent, useMemo, useState } from "react";
import clsx from "clsx";
import { BellAlertIcon, BellSlashIcon, EnvelopeIcon, PaperAirplaneIcon } from "@heroicons/react/24/outline";
import { AlertCondition, Timeframe } from "@/lib/types";
import { timeframes, useTradingStore } from "@/lib/store";

const conditions: AlertCondition[] = ["crosses", "enters", "exits"];

const AlertPanel = () => {
  const alerts = useTradingStore((state) => state.alerts);
  const addAlert = useTradingStore((state) => state.addAlert);
  const toggleAlert = useTradingStore((state) => state.toggleAlert);
  const removeAlert = useTradingStore((state) => state.removeAlert);
  const watchlist = useTradingStore((state) => state.watchlist);
  const [symbol, setSymbol] = useState("");
  const [condition, setCondition] = useState<AlertCondition>("crosses");
  const [target, setTarget] = useState(0);
  const [timeframe, setTimeframe] = useState<Timeframe>("1m");
  const [channelEmail, setChannelEmail] = useState(true);
  const [channelPush, setChannelPush] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rangeMin, setRangeMin] = useState(0);
  const [rangeMax, setRangeMax] = useState(0);

  const sortedAlerts = useMemo(() => alerts.slice().sort((a, b) => b.createdAt - a.createdAt), [alerts]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!symbol.trim()) {
      setError("Symbol is required.");
      return;
    }
    if (condition === "crosses" && (!target || Number.isNaN(target))) {
      setError("Target price must be provided.");
      return;
    }
    if ((condition === "enters" || condition === "exits") && (rangeMin === 0 || rangeMax === 0)) {
      setError("Channel bounds must be provided.");
      return;
    }
    if ((condition === "enters" || condition === "exits") && rangeMin >= rangeMax) {
      setError("Lower bound must be below upper bound.");
      return;
    }
    addAlert({
      symbol: symbol.trim().toUpperCase(),
      condition,
      target: condition === "crosses" ? target : (rangeMin + rangeMax) / 2,
      range: condition === "crosses" ? undefined : { min: Math.min(rangeMin, rangeMax), max: Math.max(rangeMin, rangeMax) },
      timeframe,
      channelEmail,
      channelPush,
    });
    setSymbol("");
    setTarget(0);
    setRangeMin(0);
    setRangeMax(0);
    setChannelEmail(true);
    setChannelPush(true);
    setError(null);
  };

  return (
    <section className="flex h-full flex-col gap-3 rounded-2xl border border-surface-700 bg-surface-800/80 p-4 shadow-panel backdrop-blur">
      <header className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-100">Alerts</h2>
        <BellAlertIcon className="h-5 w-5 text-accent" aria-hidden />
      </header>
      <form className="grid grid-cols-2 gap-2 text-sm" onSubmit={handleSubmit}>
        <div className="col-span-2">
          <label className="text-xs uppercase tracking-wide text-zinc-500" htmlFor="alert-symbol">
            Symbol
          </label>
          <input
            id="alert-symbol"
            value={symbol}
            list="watchlist-symbols"
            onChange={(event) => setSymbol(event.target.value)}
            placeholder="e.g., BTC-USD"
            className="mt-1 w-full rounded-lg border border-surface-600 bg-surface-700 px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
          />
          <datalist id="watchlist-symbols">
            {watchlist.map((entry) => (
              <option key={entry.symbol} value={entry.symbol} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="text-xs uppercase tracking-wide text-zinc-500" htmlFor="alert-condition">
            Condition
          </label>
          <select
            id="alert-condition"
            value={condition}
            onChange={(event) => setCondition(event.target.value as AlertCondition)}
            className="mt-1 w-full rounded-lg border border-surface-600 bg-surface-700 px-3 py-2 text-sm text-zinc-200 focus:border-accent focus:outline-none"
          >
            {conditions.map((option) => (
              <option key={option} value={option}>
                {option.toUpperCase()}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs uppercase tracking-wide text-zinc-500" htmlFor="alert-timeframe">
            Timeframe
          </label>
          <select
            id="alert-timeframe"
            value={timeframe}
            onChange={(event) => setTimeframe(event.target.value as Timeframe)}
            className="mt-1 w-full rounded-lg border border-surface-600 bg-surface-700 px-3 py-2 text-sm text-zinc-200 focus:border-accent focus:outline-none"
          >
            {timeframes.map((tf) => (
              <option key={tf} value={tf}>
                {tf}
              </option>
            ))}
          </select>
        </div>
        {condition === "crosses" ? (
          <div className="col-span-2">
            <label className="text-xs uppercase tracking-wide text-zinc-500" htmlFor="alert-target">
              Target
            </label>
            <input
              id="alert-target"
              type="number"
              value={target}
              onChange={(event) => setTarget(Number(event.target.value))}
              className="mt-1 w-full rounded-lg border border-surface-600 bg-surface-700 px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
            />
          </div>
        ) : (
          <div className="col-span-2 grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs uppercase tracking-wide text-zinc-500" htmlFor="alert-range-min">
                Channel Low
              </label>
              <input
                id="alert-range-min"
                type="number"
                value={rangeMin}
                onChange={(event) => setRangeMin(Number(event.target.value))}
                className="mt-1 w-full rounded-lg border border-surface-600 bg-surface-700 px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs uppercase tracking-wide text-zinc-500" htmlFor="alert-range-max">
                Channel High
              </label>
              <input
                id="alert-range-max"
                type="number"
                value={rangeMax}
                onChange={(event) => setRangeMax(Number(event.target.value))}
                className="mt-1 w-full rounded-lg border border-surface-600 bg-surface-700 px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        )}
        <div className="flex flex-col justify-center gap-2">
          <label className="flex items-center gap-2 text-xs uppercase tracking-wide text-zinc-500">
            <input
              type="checkbox"
              checked={channelEmail}
              onChange={(event) => setChannelEmail(event.target.checked)}
              className="rounded border-surface-600 bg-surface-700 text-accent focus:ring-accent"
            />
            <span className="flex items-center gap-1">
              <EnvelopeIcon className="h-4 w-4" aria-hidden />
              Email
            </span>
          </label>
          <label className="flex items-center gap-2 text-xs uppercase tracking-wide text-zinc-500">
            <input
              type="checkbox"
              checked={channelPush}
              onChange={(event) => setChannelPush(event.target.checked)}
              className="rounded border-surface-600 bg-surface-700 text-accent focus:ring-accent"
            />
            <span className="flex items-center gap-1">
              <PaperAirplaneIcon className="h-4 w-4" aria-hidden />
              Push
            </span>
          </label>
        </div>
        <button
          type="submit"
          className="col-span-2 mt-1 rounded-lg border border-accent/50 bg-accent/10 px-3 py-2 text-sm text-accent transition hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Create Alert
        </button>
        {error && <p className="col-span-2 text-xs text-bearish">{error}</p>}
      </form>
      <div className="flex-1 overflow-y-auto pr-1">
        <ul className="flex flex-col gap-2 text-sm">
          {sortedAlerts.map((alert) => (
            <li
              key={alert.id}
              className={clsx(
                "flex items-center justify-between gap-3 rounded-xl border border-surface-600 bg-surface-700/70 p-3 text-sm text-zinc-200",
                alert.active ? "border-accent/40" : "opacity-70"
              )}
            >
              <div>
                <div className="text-sm font-semibold text-zinc-100">
                  {alert.symbol} &middot; {alert.condition.toUpperCase()} {alert.target}
                </div>
                <div className="text-xs text-zinc-500">
                  {alert.timeframe} &middot; {alert.channelEmail ? "Email" : ""} {alert.channelPush ? "Push" : ""}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleAlert(alert.id, !alert.active)}
                  className={clsx(
                    "rounded-lg border px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                    alert.active
                      ? "border-accent/50 bg-accent/10 text-accent"
                      : "border-surface-600 bg-surface-800 text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  {alert.active ? "Disable" : "Enable"}
                </button>
                <button
                  type="button"
                  onClick={() => removeAlert(alert.id)}
                  className="rounded-lg border border-transparent p-1 text-zinc-500 hover:border-bearish/50 hover:text-bearish focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bearish/60"
                  aria-label="Delete alert"
                >
                  <BellSlashIcon className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default AlertPanel;
