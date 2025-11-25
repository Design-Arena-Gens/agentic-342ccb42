'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import {
  ChartDataPoint,
  ChartType,
  ChartViewportState,
  DrawingObject,
  DrawingPoint,
  DrawingToolId,
  IndicatorOutput,
  Timeframe,
} from "@/lib/types";
import { chartTypes, defaultDrawingStyle, timeframes, useTradingStore } from "@/lib/store";
import { clamp, nanoid, roundTo } from "@/lib/utils";
import { computeIndicatorOutputs } from "@/lib/indicators";
import { remapSeriesForChartType } from "@/lib/data";
import { useMarketData } from "./useMarketData";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  EllipsisHorizontalIcon,
  PaintBrushIcon,
  PencilSquareIcon,
  Squares2X2Icon,
  SwatchIcon,
} from "@heroicons/react/24/outline";

interface ChartViewportProps {
  viewport: ChartViewportState;
  layoutSlots: number;
  autoFocus?: boolean;
}

interface TransformState {
  zoom: number;
  pan: number;
}

interface CursorState {
  index: number;
  time: number;
  price: number;
  x: number;
  y: number;
}

interface ToolMeta {
  minPoints: number;
  maxPoints?: number;
  continuous?: boolean;
  label: string;
}

const TOOL_META: Record<DrawingToolId, ToolMeta> = {
  select: { minPoints: 0, label: "Select" },
  line: { minPoints: 2, maxPoints: 2, label: "Line" },
  "trend-line": { minPoints: 2, maxPoints: 2, label: "Trend Line" },
  "extended-line": { minPoints: 2, maxPoints: 2, label: "Extended" },
  arrow: { minPoints: 2, maxPoints: 2, label: "Arrow" },
  "fib-retracement": { minPoints: 2, maxPoints: 2, label: "Fib Retracement" },
  "fib-extension": { minPoints: 3, maxPoints: 3, label: "Fib Extension" },
  "fib-timezones": { minPoints: 2, maxPoints: 2, label: "Fib Time Zones" },
  rectangle: { minPoints: 2, maxPoints: 2, label: "Rectangle" },
  ellipse: { minPoints: 2, maxPoints: 2, label: "Ellipse" },
  triangle: { minPoints: 3, maxPoints: 3, label: "Triangle" },
  text: { minPoints: 1, maxPoints: 1, label: "Text" },
  callout: { minPoints: 1, maxPoints: 1, label: "Callout" },
  brush: { minPoints: 2, continuous: true, label: "Brush" },
  highlighter: { minPoints: 2, continuous: true, label: "Highlighter" },
  "head-and-shoulders": { minPoints: 5, maxPoints: 5, label: "Head & Shoulders" },
  "elliott-impulse": { minPoints: 5, maxPoints: 5, label: "Elliott Impulse" },
  "gann-fan": { minPoints: 2, maxPoints: 2, label: "Gann Fan" },
  "andrews-pitchfork": { minPoints: 3, maxPoints: 3, label: "Andrew's Pitchfork" },
};

const GRID_LINES = 6;
const MAX_ZOOM = 5;
const MIN_ZOOM = 0.3;

const ChartViewport = ({ viewport, layoutSlots }: ChartViewportProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const indicatorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [transform, setTransform] = useState<TransformState>({ zoom: viewport.zoom, pan: viewport.panOffset });
  const [cursor, setCursor] = useState<CursorState | null>(null);
  const [draft, setDraft] = useState<DrawingObject | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [alertBanner, setAlertBanner] = useState<string | null>(null);

  const palette = useTradingStore((state) => state.palette);
  const activeTool = useTradingStore((state) => state.activeTool);
  const selectedDrawingId = useTradingStore((state) => state.selectedDrawingId);
  const selectedViewportId = useTradingStore((state) => state.selectedViewportId);
  const setSelectedViewport = useTradingStore((state) => state.setSelectedViewport);
  const setSelectedDrawingId = useTradingStore((state) => state.setSelectedDrawingId);
  const updateViewport = useTradingStore((state) => state.updateViewport);
  const addDrawing = useTradingStore((state) => state.addDrawing);
  const removeDrawing = useTradingStore((state) => state.removeDrawing);
  const updateWatchlistPrice = useTradingStore((state) => state.updateWatchlistPrice);
  const alerts = useTradingStore((state) => state.alerts);
  const toggleAlert = useTradingStore((state) => state.toggleAlert);

  const isActive = selectedViewportId === viewport.id;

  const { data, instrumentClass, loading, error } = useMarketData(viewport.symbol, viewport.timeframe);

  useEffect(() => {
    if (instrumentClass && instrumentClass !== viewport.instrumentClass) {
      updateViewport(viewport.id, { instrumentClass });
    }
  }, [instrumentClass, updateViewport, viewport.id, viewport.instrumentClass]);

  useEffect(() => {
    if (!data.length) return;
    const last = data[data.length - 1];
    const prev = data[data.length - 2] ?? last;
    const change = last.close - prev.close;
    const changePercent = prev.close !== 0 ? (change / prev.close) * 100 : 0;
    updateWatchlistPrice(viewport.symbol, last.close, change, changePercent);
  }, [data, updateWatchlistPrice, viewport.symbol]);

  useEffect(() => {
    if (!data.length) return;
    const last = data[data.length - 1];
    const prev = data[data.length - 2] ?? last;
    const relevantAlerts = alerts.filter(
      (alert) => alert.active && alert.symbol === viewport.symbol && alert.timeframe === viewport.timeframe
    );
    if (!relevantAlerts.length) return;

    let showTimer: ReturnType<typeof setTimeout> | null = null;
    let hideTimer: ReturnType<typeof setTimeout> | null = null;

    for (const alert of relevantAlerts) {
      let triggered = false;
      if (alert.condition === "crosses") {
        triggered =
          (prev.close < alert.target && last.close >= alert.target) ||
          (prev.close > alert.target && last.close <= alert.target);
      } else if (alert.range) {
        const insidePrev = prev.close >= alert.range.min && prev.close <= alert.range.max;
        const insideCurrent = last.close >= alert.range.min && last.close <= alert.range.max;
        if (alert.condition === "enters") {
          triggered = !insidePrev && insideCurrent;
        }
        if (alert.condition === "exits") {
          triggered = insidePrev && !insideCurrent;
        }
      }
      if (!triggered) continue;

      toggleAlert(alert.id, false);
      const summary =
        alert.condition === "crosses"
          ? `${alert.symbol} crossed ${alert.target.toFixed(2)}`
          : `${alert.symbol} ${alert.condition === "enters" ? "entered" : "exited"} ${alert.range?.min.toFixed(2)} - ${alert.range?.max.toFixed(2)}`;
      showTimer = setTimeout(() => setAlertBanner(summary), 0);
      hideTimer = setTimeout(() => setAlertBanner(null), 4000);
      if (typeof window !== "undefined") {
        if (alert.channelPush && "Notification" in window) {
          const sendNotification = () => new Notification("Trading Alert", { body: summary });
          if (Notification.permission === "granted") {
            sendNotification();
          } else if (Notification.permission === "default") {
            Notification.requestPermission().then((permission) => {
              if (permission === "granted") {
                sendNotification();
              }
            });
          }
        }
        if (alert.channelEmail) {
          console.info(`[Alert Email] ${summary}`);
        }
      }
      break;
    }

    return () => {
      if (showTimer) clearTimeout(showTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [alerts, data, toggleAlert, viewport.symbol, viewport.timeframe]);

  useEffect(() => {
    if (!selectedViewportId && viewport.id) {
      setSelectedViewport(viewport.id);
    }
  }, [selectedViewportId, setSelectedViewport, viewport.id]);

  useEffect(() => {
    if (transform.zoom === viewport.zoom && transform.pan === viewport.panOffset) return;
    const frame = requestAnimationFrame(() =>
      setTransform({ zoom: viewport.zoom, pan: viewport.panOffset })
    );
    return () => cancelAnimationFrame(frame);
  }, [transform.pan, transform.zoom, viewport.panOffset, viewport.zoom]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const cr = entry.contentRect;
        setDimensions({ width: Math.round(cr.width), height: Math.round(cr.height) });
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const transformedData = useMemo(() => remapSeriesForChartType(viewport.chartType, data), [data, viewport.chartType]);

  const indicatorOutputs = useMemo(
    () => computeIndicatorOutputs(transformedData, viewport.indicators, palette),
    [palette, transformedData, viewport.indicators]
  );

  const overlayIndicators = indicatorOutputs.filter((indicator) => indicator.overlay);
  const subIndicators = indicatorOutputs.filter((indicator) => !indicator.overlay);

  const visibleWindow = useMemo(() => {
    if (!transformedData.length || dimensions.width === 0) {
      return {
        data: transformedData,
        startIndex: 0,
        endIndex: transformedData.length,
        step: 1,
      };
    }
    const baseWindow = Math.max(60, Math.round(dimensions.width / 8));
    const windowSize = clamp(Math.round(baseWindow / transform.zoom), 30, transformedData.length);
    const maxPan = Math.max(0, transformedData.length - windowSize);
    const pan = clamp(transform.pan, 0, maxPan);
    const endIndex = transformedData.length - pan;
    const startIndex = Math.max(0, endIndex - windowSize);
    const visible = transformedData.slice(startIndex, endIndex);
    const step = dimensions.width / Math.max(visible.length - 1, 1);
    return {
      data: visible,
      startIndex,
      endIndex,
      step,
    };
  }, [dimensions.width, transform.pan, transform.zoom, transformedData]);

  const mainHeight = useMemo(() => {
    if (!subIndicators.length) return dimensions.height;
    const subHeight = Math.max(120, Math.floor(dimensions.height * 0.22));
    return clamp(dimensions.height - subHeight * subIndicators.length, 180, dimensions.height);
  }, [dimensions.height, subIndicators.length]);

  const devicePixelRatio = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;

  useEffect(() => {
    const canvas = canvasRef.current;
    const indicatorCanvas = indicatorCanvasRef.current;
    if (!canvas || !dimensions.width || !dimensions.height) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = dimensions.width * devicePixelRatio;
    canvas.height = mainHeight * devicePixelRatio;
    canvas.style.width = `${dimensions.width}px`;
    canvas.style.height = `${mainHeight}px`;
    ctx.scale(devicePixelRatio, devicePixelRatio);

    if (indicatorCanvas) {
      indicatorCanvas.width = dimensions.width * devicePixelRatio;
      indicatorCanvas.height = (dimensions.height - mainHeight) * devicePixelRatio;
      indicatorCanvas.style.width = `${dimensions.width}px`;
      indicatorCanvas.style.height = `${dimensions.height - mainHeight}px`;
      const indicatorContext = indicatorCanvas.getContext("2d");
      if (indicatorContext) {
        indicatorContext.scale(devicePixelRatio, devicePixelRatio);
      }
    }
  }, [devicePixelRatio, dimensions.height, dimensions.width, mainHeight]);

  const drawMainChart = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      visible: ChartDataPoint[],
      overlays: IndicatorOutput[],
      cursorState: CursorState | null
    ) => {
    ctx.save();
    ctx.clearRect(0, 0, dimensions.width, mainHeight);
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, dimensions.width, mainHeight);

    const highs = visible.map((bar) => bar.high);
    const lows = visible.map((bar) => bar.low);
    let maxPrice = Math.max(...highs);
    let minPrice = Math.min(...lows);
    if (viewport.priceScale === "logarithmic") {
      maxPrice = Math.log(Math.max(...highs));
      minPrice = Math.log(Math.max(Math.min(...lows), 0.00001));
    } else if (viewport.priceScale === "percentage") {
      const base = visible[0]?.close ?? 1;
      maxPrice = Math.max(...highs.map((value) => (value - base) / base));
      minPrice = Math.min(...lows.map((value) => (value - base) / base));
    }

    if (!Number.isFinite(maxPrice) || !Number.isFinite(minPrice)) {
      maxPrice = 1;
      minPrice = 0;
    }
    if (maxPrice === minPrice) {
      maxPrice += 0.01;
      minPrice -= 0.01;
    }
    const padding = (maxPrice - minPrice) * 0.05;
    maxPrice += padding;
    minPrice -= padding;

    const priceToY = (price: number) => {
      let normalizedValue = price;
      if (viewport.priceScale === "logarithmic") {
        normalizedValue = Math.log(Math.max(price, 0.00001));
      } else if (viewport.priceScale === "percentage") {
        const base = visible[0]?.close ?? 1;
        normalizedValue = (price - base) / base;
      }
      const t = (normalizedValue - minPrice) / (maxPrice - minPrice);
      return mainHeight - t * (mainHeight - 24);
    };

    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (let i = 1; i < GRID_LINES; i++) {
      const y = (mainHeight / GRID_LINES) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(dimensions.width, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const step = visibleWindow.step;
    const candleWidth = Math.max(1, step * 0.6);
    if (viewport.chartType === "line") {
      ctx.beginPath();
      visible.forEach((bar, index) => {
        const x = index * step;
        const y = priceToY(bar.close);
        if (index === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.lineWidth = 2;
      ctx.strokeStyle = palette.indicatorA;
      ctx.stroke();
    } else if (viewport.chartType === "bar") {
      ctx.lineWidth = Math.max(1, candleWidth * 0.15);
      visible.forEach((bar, index) => {
        const x = index * step;
        const openY = priceToY(bar.open);
        const closeY = priceToY(bar.close);
        const highY = priceToY(bar.high);
        const lowY = priceToY(bar.low);
        const color = bar.close >= bar.open ? palette.bull : palette.bear;
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(x, highY);
        ctx.lineTo(x, lowY);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - candleWidth * 0.5, openY);
        ctx.lineTo(x, openY);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, closeY);
        ctx.lineTo(x + candleWidth * 0.5, closeY);
        ctx.stroke();
      });
    } else {
      visible.forEach((bar, index) => {
        const x = index * step;
        const openY = priceToY(bar.open);
        const closeY = priceToY(bar.close);
        const highY = priceToY(bar.high);
        const lowY = priceToY(bar.low);
        const color = bar.close >= bar.open ? palette.bull : palette.bear;
        ctx.strokeStyle = color;
        ctx.fillStyle = `${color}cc`;
        ctx.beginPath();
        ctx.moveTo(x, highY);
        ctx.lineTo(x, lowY);
        ctx.stroke();
        ctx.fillRect(x - candleWidth * 0.5, Math.min(openY, closeY), candleWidth, Math.abs(closeY - openY) || 1);
      });
    }

    overlays.forEach((indicator) => {
      indicator.plots.forEach((plot) => {
        if (plot.type === "line") {
          ctx.beginPath();
          ctx.strokeStyle = plot.color;
          ctx.lineWidth = 1.6;
          plot.values.slice(visibleWindow.startIndex, visibleWindow.endIndex).forEach((value, index) => {
            if (!Number.isFinite(value)) return;
            const x = index * step;
            const y = priceToY(value);
            if (index === 0) {
              ctx.moveTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }
          });
          ctx.stroke();
        }
        if (plot.type === "cloud") {
          const valuesA = indicator.plots.find((p) => p.id === "span-a")?.values;
          const valuesB = indicator.plots.find((p) => p.id === "span-b")?.values;
          if (!valuesA || !valuesB) return;
          const clippedA = valuesA.slice(visibleWindow.startIndex, visibleWindow.endIndex);
          const clippedB = valuesB.slice(visibleWindow.startIndex, visibleWindow.endIndex);
          ctx.beginPath();
          clippedA.forEach((value, index) => {
            if (!Number.isFinite(value)) return;
            const x = index * step;
            const y = priceToY(value);
            if (index === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          for (let index = clippedB.length - 1; index >= 0; index--) {
            const value = clippedB[index];
            if (!Number.isFinite(value)) continue;
            const x = index * step;
            const y = priceToY(value);
            ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.fillStyle = plot.color + "33";
          ctx.fill();
        }
        if (plot.type === "baseline") {
          ctx.beginPath();
          ctx.strokeStyle = plot.color;
          ctx.setLineDash([4, 2]);
          const clipped = plot.values.slice(visibleWindow.startIndex, visibleWindow.endIndex);
          clipped.forEach((value, index) => {
            if (!Number.isFinite(value)) return;
            const x = index * step;
            const y = priceToY(value);
            if (index === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();
          ctx.setLineDash([]);
        }
      });
    });

    const timeIndexMap = new Map<number, number>();
    visible.forEach((bar, index) => {
      timeIndexMap.set(bar.time, index);
    });

    const renderDrawing = (drawing: DrawingObject) => {
      if (drawing.visible === false) return;
      const stroke = drawing.style.stroke ?? palette.indicatorA;
      const fill = drawing.style.fill ?? `${palette.indicatorA}44`;
      const lineWidth = drawing.style.width ?? 2;
      const pathPoints = drawing.points
        .map((point) => {
          const index = timeIndexMap.has(point.time)
            ? timeIndexMap.get(point.time)!
            : Math.floor(((point.time - visible[0]?.time) / (visible[visible.length - 1]?.time - visible[0]?.time)) * visible.length);
          const x = index * step;
          const y = priceToY(point.price);
          return { x, y };
        })
        .filter((coords) => Number.isFinite(coords.x) && Number.isFinite(coords.y));

      if (!pathPoints.length) return;

      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = stroke;
      ctx.fillStyle = fill;
      ctx.setLineDash(
        drawing.style.lineStyle === "dashed" ? [8, 8] : drawing.style.lineStyle === "dotted" ? [3, 6] : []
      );

      switch (drawing.tool) {
        case "line":
        case "trend-line":
        case "arrow": {
          ctx.beginPath();
          ctx.moveTo(pathPoints[0].x, pathPoints[0].y);
          ctx.lineTo(pathPoints[pathPoints.length - 1].x, pathPoints[pathPoints.length - 1].y);
          ctx.stroke();
          if (drawing.tool === "arrow") {
            const tail = pathPoints[pathPoints.length - 2] ?? pathPoints[0];
            const head = pathPoints[pathPoints.length - 1];
            const angle = Math.atan2(head.y - tail.y, head.x - tail.x);
            const size = 10;
            ctx.beginPath();
            ctx.moveTo(head.x, head.y);
            ctx.lineTo(head.x - size * Math.cos(angle - Math.PI / 6), head.y - size * Math.sin(angle - Math.PI / 6));
            ctx.lineTo(head.x - size * Math.cos(angle + Math.PI / 6), head.y - size * Math.sin(angle + Math.PI / 6));
            ctx.closePath();
            ctx.fill();
          }
          break;
        }
        case "extended-line": {
          const [start, end] = pathPoints;
          if (!start || !end) break;
          const angle = Math.atan2(end.y - start.y, end.x - start.x);
          const extend = dimensions.width * 2;
          const extendedStart = {
            x: start.x - extend * Math.cos(angle),
            y: start.y - extend * Math.sin(angle),
          };
          const extendedEnd = {
            x: end.x + extend * Math.cos(angle),
            y: end.y + extend * Math.sin(angle),
          };
          ctx.beginPath();
          ctx.moveTo(extendedStart.x, extendedStart.y);
          ctx.lineTo(extendedEnd.x, extendedEnd.y);
          ctx.stroke();
          break;
        }
        case "rectangle": {
          const [a, b] = pathPoints;
          const width = b.x - a.x;
          const height = b.y - a.y;
          ctx.fillRect(a.x, a.y, width, height);
          ctx.strokeRect(a.x, a.y, width, height);
          break;
        }
        case "ellipse": {
          const [a, b] = pathPoints;
          const centerX = (a.x + b.x) / 2;
          const centerY = (a.y + b.y) / 2;
          const radiusX = Math.abs(b.x - a.x) / 2;
          const radiusY = Math.abs(b.y - a.y) / 2;
          ctx.beginPath();
          ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        }
        case "triangle": {
          ctx.beginPath();
          ctx.moveTo(pathPoints[0].x, pathPoints[0].y);
          pathPoints.slice(1).forEach((point) => ctx.lineTo(point.x, point.y));
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        }
        case "text":
        case "callout": {
          const point = pathPoints[0];
          ctx.font = `${14 + drawing.style.width}px ${getComputedStyle(document.body).fontFamily}`;
          ctx.fillStyle = stroke;
          ctx.fillText(drawing.label ?? "Text", point.x, point.y);
          if (drawing.tool === "callout") {
            const tail = pathPoints[1] ?? { x: point.x + 40, y: point.y + 40 };
            ctx.beginPath();
            ctx.moveTo(point.x, point.y);
            ctx.lineTo(tail.x, tail.y);
            ctx.stroke();
          }
          break;
        }
        case "brush":
        case "highlighter": {
          ctx.beginPath();
          ctx.lineJoin = "round";
          ctx.lineCap = "round";
          ctx.lineWidth = drawing.tool === "highlighter" ? lineWidth * 4 : lineWidth;
          pathPoints.forEach((point, index) => {
            if (index === 0) ctx.moveTo(point.x, point.y);
            else ctx.lineTo(point.x, point.y);
          });
          ctx.stroke();
          ctx.lineJoin = "miter";
          ctx.lineCap = "butt";
          break;
        }
        case "fib-retracement": {
          const [start, end] = pathPoints;
          if (!start || !end) break;
          const fibLevels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
          fibLevels.forEach((level) => {
            const y = start.y + (end.y - start.y) * level;
            ctx.beginPath();
            ctx.moveTo(start.x, y);
            ctx.lineTo(end.x, y);
            ctx.stroke();
            ctx.fillStyle = palette.background;
            ctx.fillRect(end.x + 6, y - 8, 60, 16);
            ctx.fillStyle = stroke;
            ctx.fillText(`${Math.round(level * 100)}%`, end.x + 10, y + 4);
          });
          break;
        }
        case "fib-extension": {
          if (pathPoints.length < 3) break;
          const [a, b, c] = pathPoints;
          const baseLength = Math.hypot(b.x - a.x, b.y - a.y);
          const angle = Math.atan2(b.y - a.y, b.x - a.x);
          const ratios = [1.272, 1.618, 2.618];
          ratios.forEach((ratio) => {
            const length = baseLength * ratio;
            const x = c.x + Math.cos(angle) * length;
            const y = c.y + Math.sin(angle) * length;
            ctx.beginPath();
            ctx.moveTo(c.x, c.y);
            ctx.lineTo(x, y);
            ctx.stroke();
            ctx.fillStyle = stroke;
            ctx.fillText(`${ratio.toFixed(3)}×`, x + 8, y);
          });
          break;
        }
        case "fib-timezones": {
          const [a, b] = pathPoints;
          const base = Math.abs(b.x - a.x) || 40;
          const ratios = [0, 1, 2, 3, 5, 8, 13];
          ratios.forEach((ratio) => {
            const x = a.x + base * ratio;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, mainHeight);
            ctx.stroke();
            ctx.fillStyle = stroke;
            ctx.fillText(`Fib ${ratio}`, x + 4, 16);
          });
          break;
        }
        case "head-and-shoulders":
        case "elliott-impulse": {
          ctx.beginPath();
          ctx.moveTo(pathPoints[0].x, pathPoints[0].y);
          pathPoints.slice(1).forEach((point) => ctx.lineTo(point.x, point.y));
          ctx.stroke();
          pathPoints.forEach((point, index) => {
            ctx.fillStyle = palette.background;
            ctx.beginPath();
            ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = stroke;
            ctx.fillText(String(index + 1), point.x + 6, point.y - 6);
          });
          break;
        }
        case "gann-fan": {
          const [anchor, target] = pathPoints;
          if (!anchor || !target) break;
          const angles = [1 / 8, 1 / 4, 1 / 2, 1, 2, 4, 8];
          angles.forEach((ratio) => {
            ctx.beginPath();
            ctx.moveTo(anchor.x, anchor.y);
            const dx = target.x - anchor.x;
            const dy = (target.y - anchor.y) * ratio;
            ctx.lineTo(anchor.x + dx * 4, anchor.y + dy * 4);
            ctx.stroke();
          });
          break;
        }
        case "andrews-pitchfork": {
          if (pathPoints.length < 3) break;
          const [a, b, c] = pathPoints;
          const midX = (b.x + c.x) / 2;
          const midY = (b.y + c.y) / 2;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(midX, midY);
          ctx.stroke();
          [b, c].forEach((point) => {
            const dx = point.x - a.x;
            const dy = point.y - a.y;
            ctx.beginPath();
            ctx.moveTo(point.x, point.y);
            ctx.lineTo(point.x + dx, point.y + dy);
            ctx.stroke();
          });
          break;
        }
        default:
          break;
      }

      if (drawing.id === selectedDrawingId) {
        ctx.setLineDash([]);
        ctx.strokeStyle = palette.indicatorB;
        pathPoints.forEach((point) => {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 6, 0, Math.PI * 2);
          ctx.stroke();
        });
      }
      ctx.setLineDash([]);
    };

    viewport.drawings.forEach(renderDrawing);
    if (draft) renderDrawing(draft);

    if (cursorState) {
      ctx.strokeStyle = `${palette.text}44`;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cursorState.x, 0);
      ctx.lineTo(cursorState.x, mainHeight);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, cursorState.y);
      ctx.lineTo(dimensions.width, cursorState.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = palette.background;
      const priceText = viewport.priceScale === "percentage" ? `${roundTo(cursorState.price * 100, 2)}%` : cursorState.price.toFixed(2);
      ctx.fillRect(dimensions.width - 80, cursorState.y - 16, 76, 24);
      ctx.strokeRect(dimensions.width - 80, cursorState.y - 16, 76, 24);
      ctx.fillStyle = palette.text;
      ctx.fillText(priceText, dimensions.width - 72, cursorState.y + 2);
    }
    ctx.restore();
  },
  [
    dimensions.width,
    mainHeight,
    viewport.priceScale,
    viewport.chartType,
    viewport.drawings,
    selectedDrawingId,
    palette.background,
    palette.grid,
    palette.indicatorA,
    palette.indicatorB,
    palette.bull,
    palette.bear,
    palette.text,
    draft,
    visibleWindow,
  ]);

  const drawSubIndicators = useCallback(
    (canvas: HTMLCanvasElement, indicators: IndicatorOutput[]) => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.clearRect(0, 0, dimensions.width, dimensions.height - mainHeight);
    let offsetY = 0;
    const sectionHeight = (dimensions.height - mainHeight) / Math.max(indicators.length, 1);
    indicators.forEach((indicator) => {
      const sliceStart = visibleWindow.startIndex;
      const sliceEnd = visibleWindow.endIndex;
      const plots = indicator.plots.map((plot) => plot.values.slice(sliceStart, sliceEnd));
      const flattened = plots.flat();
      const finiteValues = flattened.filter((value) => Number.isFinite(value));
      const max = indicator.scale?.max ?? Math.max(...finiteValues);
      const min = indicator.scale?.min ?? Math.min(...finiteValues);
      const priceToY = (value: number) => {
        const t = (value - min) / (max - min || 1);
        return offsetY + sectionHeight - t * (sectionHeight - 24);
      };
      ctx.fillStyle = palette.grid;
      ctx.fillRect(0, offsetY, dimensions.width, sectionHeight - 12);
      ctx.strokeStyle = palette.grid;
      ctx.strokeRect(0, offsetY, dimensions.width, sectionHeight - 12);
      indicator.plots.forEach((plot) => {
        const sliced = plot.values.slice(sliceStart, sliceEnd);
        ctx.beginPath();
        ctx.strokeStyle = plot.color;
        ctx.lineWidth = plot.type === "histogram" ? 3 : 1.6;
        sliced.forEach((value, index) => {
          if (!Number.isFinite(value)) return;
          const x = index * visibleWindow.step;
          const y = priceToY(value);
          if (plot.type === "histogram") {
            const zeroY = priceToY(0);
            ctx.strokeStyle = value >= 0 ? plot.color : plot.secondaryColor ?? palette.bear;
            ctx.beginPath();
            ctx.moveTo(x, zeroY);
            ctx.lineTo(x, y);
            ctx.stroke();
          } else {
            if (index === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
        });
        if (plot.type !== "histogram") {
          ctx.stroke();
        }
      });
      ctx.fillStyle = palette.text;
      ctx.fillText(indicator.label, 12, offsetY + 18);
      offsetY += sectionHeight;
    });
    ctx.restore();
  },
  [dimensions.width, dimensions.height, mainHeight, palette.grid, palette.text, palette.bear, visibleWindow]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawMainChart(ctx, visibleWindow.data, overlayIndicators, cursor);
  }, [
    cursor,
    overlayIndicators,
    palette,
    transform,
    visibleWindow,
    viewport.drawings,
    viewport.priceScale,
    viewport.chartType,
    dimensions,
    draft,
    drawMainChart,
  ]);

  useEffect(() => {
    if (!indicatorCanvasRef.current) return;
    drawSubIndicators(indicatorCanvasRef.current, subIndicators);
  }, [subIndicators, transform, palette, viewport, drawSubIndicators]);

  const findNearestBar = (x: number) => {
    const index = clamp(Math.round(x / visibleWindow.step), 0, visibleWindow.data.length - 1);
    const globalIndex = visibleWindow.startIndex + index;
    return { index, globalIndex, bar: visibleWindow.data[index] };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const { index, globalIndex, bar } = findNearestBar(x);
    const price = (() => {
      if (viewport.priceScale === "percentage") {
        const base = visibleWindow.data[0]?.close ?? 1;
        return ((bar?.close ?? base) - base) / base;
      }
      return bar?.close ?? 0;
    })();
    setCursor({
      index: globalIndex,
      time: bar?.time ?? 0,
      price,
      x: index * visibleWindow.step,
      y,
    });

    if (isDrawing && draft && TOOL_META[draft.tool].continuous) {
      const priceValue = viewport.priceScale === "percentage" ? (bar?.close ?? 0) : ((bar?.close ?? 0) * (rect.height - y)) / rect.height;
      const newPoint: DrawingPoint = {
        time: bar?.time ?? Date.now(),
        price: bar?.close ?? priceValue,
      };
      setDraft({ ...draft, points: [...draft.points, newPoint] });
    }
  };

  const handlePointerLeave = () => {
    if (!isDrawing) {
      setCursor(null);
    }
  };

  const convertPointerToPoint = (event: React.PointerEvent<HTMLCanvasElement>): DrawingPoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const { bar } = findNearestBar(x);
    if (!bar) return null;
    let price = bar.close;
    if (viewport.magnetMode) {
      const distances: Array<{ price: number; distance: number }> = [
        { price: bar.open, distance: Math.abs(bar.open - price) },
        { price: bar.high, distance: Math.abs(bar.high - price) },
        { price: bar.low, distance: Math.abs(bar.low - price) },
        { price: bar.close, distance: Math.abs(bar.close - price) },
      ];
      distances.sort((a, b) => a.distance - b.distance);
      price = distances[0].price;
    } else {
      const y = event.clientY - rect.top;
      const highs = visibleWindow.data.map((item) => item.high);
      const lows = visibleWindow.data.map((item) => item.low);
      let maxPrice = Math.max(...highs);
      let minPrice = Math.min(...lows);
      if (viewport.priceScale === "logarithmic") {
        maxPrice = Math.log(maxPrice);
        minPrice = Math.log(Math.max(minPrice, 0.0001));
        const normalized = 1 - y / mainHeight;
        price = Math.exp(minPrice + (maxPrice - minPrice) * normalized);
      } else if (viewport.priceScale === "percentage") {
        const base = visibleWindow.data[0]?.close ?? 1;
        const normalized = 1 - y / mainHeight;
        price = base + (maxPrice - minPrice) * normalized;
      } else {
        const normalized = 1 - y / mainHeight;
        price = minPrice + (maxPrice - minPrice) * normalized;
      }
    }
    return { time: bar.time, price };
  };

  const completeDrawing = (drawing: DrawingObject) => {
    addDrawing(viewport.id, drawing);
    setSelectedDrawingId(drawing.id);
    setDraft(null);
    setIsDrawing(false);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool === "select") {
      const point = convertPointerToPoint(event);
      if (!point) return;
      const tolerance = 12;
      const target = viewport.drawings
        .slice()
        .reverse()
        .find((drawing) =>
          drawing.points.some((candidate) => Math.abs(candidate.time - point.time) < 1000 && Math.abs(candidate.price - point.price) < tolerance)
        );
      setSelectedDrawingId(target?.id ?? null);
      return;
    }

    const toolMeta = TOOL_META[activeTool];
    if (!toolMeta) return;
    const point = convertPointerToPoint(event);
    if (!point) return;

    if (!draft || draft.tool !== activeTool) {
      const style = defaultDrawingStyle(palette);
      const newDraft: DrawingObject = {
        id: nanoid(),
        tool: activeTool,
        points: [point],
        style,
        createdAt: Date.now(),
      };
      setDraft(newDraft);
      setIsDrawing(toolMeta.continuous ?? false);
      return;
    }

    if (toolMeta.continuous) {
      setDraft({ ...draft, points: [...draft.points, point] });
      setIsDrawing(true);
      return;
    }

    const nextPoints = [...draft.points, point].slice(0, toolMeta.maxPoints ?? Infinity);
    let nextDraft: DrawingObject = { ...draft, points: nextPoints };
    setDraft(nextDraft);
    if (nextPoints.length >= toolMeta.minPoints && (!toolMeta.maxPoints || nextPoints.length === toolMeta.maxPoints)) {
      if (nextDraft.tool === "text" || nextDraft.tool === "callout") {
        if (typeof window !== "undefined") {
          const input = window.prompt("Annotation text", nextDraft.label ?? "Annotation");
          if (input) {
            nextDraft = { ...nextDraft, label: input };
          }
        }
      }
      completeDrawing(nextDraft);
    }
  };

  const handlePointerUp = () => {
    if (activeTool === "select" || !draft) return;
    const toolMeta = TOOL_META[draft.tool];
    if (toolMeta?.continuous) {
      if (draft.points.length >= toolMeta.minPoints) {
        completeDrawing(draft);
      } else {
        setDraft(null);
      }
      setIsDrawing(false);
    }
  };

  const handleWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    const direction = event.deltaY > 0 ? -1 : 1;
    const zoomDelta = 1 + direction * 0.1;
    const nextZoom = clamp(transform.zoom * zoomDelta, MIN_ZOOM, MAX_ZOOM);
    const nextPan = clamp(transform.pan + (event.deltaX / 40) * transform.zoom, 0, transformedData.length);
    setTransform({ pan: nextPan, zoom: nextZoom });
    updateViewport(viewport.id, { zoom: nextZoom, panOffset: nextPan });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!isActive) return;
    if (event.key === "Delete" && selectedDrawingId) {
      removeDrawing(viewport.id, selectedDrawingId);
      setSelectedDrawingId(null);
    }
    if (event.key === "Escape") {
      setDraft(null);
      setSelectedDrawingId(null);
      setIsDrawing(false);
    }
    if (event.key === "ArrowLeft") {
      const nextPan = clamp(transform.pan + 10, 0, transformedData.length);
      setTransform((prev) => ({ ...prev, pan: nextPan }));
      updateViewport(viewport.id, { panOffset: nextPan });
    }
    if (event.key === "ArrowRight") {
      const nextPan = clamp(transform.pan - 10, 0, transformedData.length);
      setTransform((prev) => ({ ...prev, pan: nextPan }));
      updateViewport(viewport.id, { panOffset: nextPan });
    }
  };

  return (
    <section
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className={clsx(
        "relative flex flex-col rounded-xl border border-surface-700 bg-surface-800 shadow-panel outline-none",
        isActive ? "ring-2 ring-accent" : "ring-0",
        layoutSlots > 1 ? "min-h-[360px]" : "min-h-[480px]"
      )}
      aria-label={`Chart viewport for ${viewport.symbol}`}
    >
      <header
        className="flex items-center justify-between border-b border-surface-600 px-5 py-3 text-sm"
        onPointerDown={() => setSelectedViewport(viewport.id)}
      >
        <div className="flex items-center gap-3">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-semibold text-zinc-50">{viewport.symbol}</span>
            <span className="rounded bg-surface-700 px-2 py-0.5 text-xs uppercase text-zinc-400">{viewport.instrumentClass}</span>
          </div>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor={`timeframe-${viewport.id}`}>
              Timeframe
            </label>
            <select
              id={`timeframe-${viewport.id}`}
              value={viewport.timeframe}
              onChange={(event) => updateViewport(viewport.id, { timeframe: event.target.value as Timeframe })}
              className="rounded-md border border-surface-600 bg-surface-700 px-2 py-1 text-xs text-zinc-200 focus:border-accent focus:outline-none"
            >
              {timeframes.map((tf) => (
                <option key={tf} value={tf}>
                  {tf}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1">
              <label className="sr-only" htmlFor={`chart-type-${viewport.id}`}>
                Chart type
              </label>
              <select
                id={`chart-type-${viewport.id}`}
                value={viewport.chartType}
                onChange={(event) => updateViewport(viewport.id, { chartType: event.target.value as ChartType })}
                className="rounded-md border border-surface-600 bg-surface-700 px-2 py-1 text-xs text-zinc-200 focus:border-accent focus:outline-none"
              >
                {chartTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-1 rounded-md border border-surface-600 bg-surface-700 px-2 py-1">
              <button
                type="button"
                onClick={() => updateViewport(viewport.id, { priceScale: "linear" })}
                className={clsx(
                  "rounded px-1 text-xs",
                  viewport.priceScale === "linear" ? "bg-accent/30 text-accent" : "text-zinc-400"
                )}
              >
                LIN
              </button>
              <button
                type="button"
                onClick={() => updateViewport(viewport.id, { priceScale: "logarithmic" })}
                className={clsx(
                  "rounded px-1 text-xs",
                  viewport.priceScale === "logarithmic" ? "bg-accent/30 text-accent" : "text-zinc-400"
                )}
              >
                LOG
              </button>
              <button
                type="button"
                onClick={() => updateViewport(viewport.id, { priceScale: "percentage" })}
                className={clsx(
                  "rounded px-1 text-xs",
                  viewport.priceScale === "percentage" ? "bg-accent/30 text-accent" : "text-zinc-400"
                )}
              >
                %
              </button>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateViewport(viewport.id, { showGrid: !viewport.showGrid })}
            className={clsx(
              "flex items-center gap-1 rounded-md border border-surface-600 px-2 py-1 text-xs hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              viewport.showGrid ? "text-accent" : "text-zinc-400"
            )}
          >
            <Squares2X2Icon className="h-4 w-4" aria-hidden />
            Grid
          </button>
          <button
            type="button"
            onClick={() => updateViewport(viewport.id, { magnetMode: !viewport.magnetMode })}
            className={clsx(
              "flex items-center gap-1 rounded-md border border-surface-600 px-2 py-1 text-xs hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              viewport.magnetMode ? "text-accent" : "text-zinc-400"
            )}
            aria-pressed={viewport.magnetMode}
          >
            <ArrowDownIcon className="h-4 w-4" aria-hidden />
            Magnet
          </button>
          <button
            type="button"
            onClick={() => setLegendOpen((prev) => !prev)}
            className="rounded-md border border-surface-600 px-2 py-1 text-xs text-zinc-400 hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            aria-expanded={legendOpen}
          >
            <EllipsisHorizontalIcon className="h-4 w-4" aria-hidden />
            Legend
          </button>
        </div>
      </header>
      <div className="relative flex-1 select-none" onPointerDown={() => setSelectedViewport(viewport.id)}>
        <canvas
          ref={canvasRef}
          className="h-full w-full cursor-crosshair rounded-b-xl bg-surface-900"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          onWheel={handleWheel}
        />
        {subIndicators.length > 0 && (
          <canvas ref={indicatorCanvasRef} className="h-48 w-full border-t border-surface-700" aria-hidden />
        )}
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center backdrop-blur-sm">
            <div className="flex flex-col items-center gap-2 text-xs text-zinc-400">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
              Loading market data…
            </div>
          </div>
        )}
        {error && (
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-center bg-bearish/20 py-2 text-xs text-red-400">
            {error}
          </div>
        )}
        {legendOpen && (
          <aside className="absolute right-4 top-4 flex max-w-xs flex-col gap-3 rounded-lg border border-surface-600 bg-surface-700/90 p-3 text-xs shadow-lg backdrop-blur">
            <div className="flex items-center justify-between font-semibold text-zinc-300">
              <span>Indicators</span>
              <button
                type="button"
                onClick={() => setLegendOpen(false)}
                className="rounded border border-transparent p-1 text-xs text-zinc-500 hover:border-surface-500 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Close
              </button>
            </div>
            {indicatorOutputs.length === 0 && <span className="text-zinc-500">No indicators applied.</span>}
            {indicatorOutputs.map((indicator) => (
              <div key={indicator.id} className="rounded-md border border-surface-500 bg-surface-600/60 p-2 text-zinc-200">
                <div className="font-medium">{indicator.label}</div>
                <div className="mt-1 grid grid-cols-2 gap-2 text-[11px] text-zinc-400">
                  {indicator.plots.map((plot) => (
                    <div key={plot.id} className="flex items-center gap-1">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: plot.color }}
                        aria-hidden
                      />
                      <span>{plot.id}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </aside>
        )}
        {alertBanner && (
          <div className="pointer-events-none absolute left-1/2 top-6 z-20 -translate-x-1/2 rounded-full border border-accent/50 bg-accent/10 px-4 py-2 text-xs font-semibold text-accent shadow-lg">
            {alertBanner}
          </div>
        )}
      </div>
      <footer className="flex items-center justify-between border-t border-surface-700 px-5 py-2 text-xs text-zinc-400">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <PencilSquareIcon className="h-4 w-4" aria-hidden />
            <span>{TOOL_META[activeTool]?.label ?? "Select"}</span>
          </div>
          <div className="flex items-center gap-2">
            <PaintBrushIcon className="h-4 w-4" aria-hidden />
            <span>{viewport.drawings.length} objects</span>
          </div>
          <div className="flex items-center gap-2">
            <SwatchIcon className="h-4 w-4" aria-hidden />
            <span>Palette Active</span>
          </div>
        </div>
        {cursor && (
          <div className="flex items-center gap-3 text-zinc-200">
            <span>{new Date(cursor.time).toLocaleString()}</span>
            <span className="flex items-center gap-1">
              {cursor.price >= 0 ? (
                <ArrowUpIcon className="h-3 w-3 text-bullish" />
              ) : (
                <ArrowDownIcon className="h-3 w-3 text-bearish" />
              )}
              {viewport.priceScale === "percentage" ? `${roundTo(cursor.price * 100, 2)}%` : cursor.price.toFixed(2)}
            </span>
          </div>
        )}
      </footer>
    </section>
  );
};

export default ChartViewport;
