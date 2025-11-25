import { NextRequest } from "next/server";
import { extendSeriesWithRealtimeBar, generateHistoricalSeries, inferInstrument } from "@/lib/data";
import { ChartDataPoint, Timeframe } from "@/lib/types";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const symbol = url.searchParams.get("symbol") ?? "AAPL";
  const timeframe = (url.searchParams.get("timeframe") as Timeframe) ?? "1m";
  const instrumentClass = inferInstrument(symbol);
  let buffer = generateHistoricalSeries(symbol, timeframe, 32);
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = () => {
        const nextBar = extendSeriesWithRealtimeBar(buffer, timeframe, instrumentClass);
        buffer = [...buffer.slice(-128), nextBar];
        const payload: ChartDataPoint = nextBar;
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      const interval = setInterval(send, 2500);
      send();

      const closeStream = () => {
        clearInterval(interval);
        controller.close();
      };

      request.signal.addEventListener("abort", closeStream);
    },
    cancel() {
      // noop
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
