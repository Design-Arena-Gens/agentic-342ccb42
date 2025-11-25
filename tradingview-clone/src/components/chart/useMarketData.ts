import { useCallback, useEffect, useRef, useState } from "react";
import { ChartDataPoint, InstrumentClass, Timeframe } from "@/lib/types";

interface MarketDataResult {
  data: ChartDataPoint[];
  instrumentClass: InstrumentClass;
  loading: boolean;
  error: string | null;
  lastUpdate: number | null;
  appendExternalBar: (bar: ChartDataPoint) => void;
}

const MAX_POINTS = 2000;

export const useMarketData = (symbol: string, timeframe: Timeframe): MarketDataResult => {
  const [data, setData] = useState<ChartDataPoint[]>([]);
  const [instrumentClass, setInstrumentClass] = useState<InstrumentClass>("stock");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const appendExternalBar = useCallback((bar: ChartDataPoint) => {
    setData((prev) => {
      const next = [...prev, bar];
      if (next.length > MAX_POINTS) {
        next.splice(0, next.length - MAX_POINTS);
      }
      return next;
    });
    setLastUpdate(Date.now());
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/data?symbol=${encodeURIComponent(symbol)}&timeframe=${timeframe}`);
        if (!response.ok) {
          throw new Error(await response.text());
        }
        const payload = await response.json();
        if (cancelled) return;
        setData(payload.data);
        setInstrumentClass(payload.instrumentClass);
        setLastUpdate(Date.now());
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Unable to load data");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [symbol, timeframe]);

  useEffect(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }
    const eventSource = new EventSource(`/api/stream?symbol=${encodeURIComponent(symbol)}&timeframe=${timeframe}`);
    eventSourceRef.current = eventSource;
    eventSource.onmessage = (event) => {
      try {
        const bar = JSON.parse(event.data) as ChartDataPoint;
        appendExternalBar(bar);
      } catch (err) {
        console.error("Failed to parse realtime payload", err);
      }
    };
    eventSource.onerror = () => {
      eventSource.close();
      eventSourceRef.current = null;
    };
    return () => {
      eventSource.close();
      eventSourceRef.current = null;
    };
  }, [appendExternalBar, symbol, timeframe]);

  return { data, instrumentClass, loading, error, lastUpdate, appendExternalBar };
};
