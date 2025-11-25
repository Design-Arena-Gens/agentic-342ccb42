'use client';

import { useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  ArrowDownLeftIcon,
  ArrowLongRightIcon,
  ArrowsPointingOutIcon,
  Bars3Icon,
  BeakerIcon,
  BoltSlashIcon,
  ChatBubbleLeftRightIcon,
  CursorArrowRaysIcon,
  EllipsisHorizontalIcon,
  FunnelIcon,
  PaintBrushIcon,
  PencilIcon,
  PencilSquareIcon,
  PlusIcon,
  Squares2X2Icon,
  SunIcon,
} from "@heroicons/react/24/outline";
import { DrawingToolId } from "@/lib/types";
import { useTradingStore } from "@/lib/store";

const TOOL_GROUPS: Array<{ label: string; tools: DrawingToolId[] }> = [
  {
    label: "Select",
    tools: ["select"],
  },
  {
    label: "Trend",
    tools: ["line", "trend-line", "extended-line", "arrow"],
  },
  {
    label: "Fibonacci",
    tools: ["fib-retracement", "fib-extension", "fib-timezones"],
  },
  {
    label: "Shapes",
    tools: ["rectangle", "ellipse", "triangle"],
  },
  {
    label: "Annotations",
    tools: ["text", "callout", "brush", "highlighter"],
  },
  {
    label: "Patterns",
    tools: ["head-and-shoulders", "elliott-impulse", "gann-fan", "andrews-pitchfork"],
  },
];

const TOOL_ICONS: Record<DrawingToolId, ReactNode> = {
  select: <CursorArrowRaysIcon className="h-5 w-5" aria-hidden />,
  line: <ArrowLongRightIcon className="h-5 w-5 -rotate-12" aria-hidden />,
  "trend-line": <ArrowLongRightIcon className="h-5 w-5" aria-hidden />,
  "extended-line": <ArrowLongRightIcon className="h-5 w-5" aria-hidden />,
  arrow: <ArrowDownLeftIcon className="h-5 w-5 rotate-180" aria-hidden />,
  "fib-retracement": <FunnelIcon className="h-5 w-5" aria-hidden />,
  "fib-extension": <PlusIcon className="h-5 w-5" aria-hidden />,
  "fib-timezones": <Squares2X2Icon className="h-5 w-5" aria-hidden />,
  rectangle: <Squares2X2Icon className="h-5 w-5" aria-hidden />,
  ellipse: <BoltSlashIcon className="h-5 w-5 rotate-90" aria-hidden />,
  triangle: <BeakerIcon className="h-5 w-5" aria-hidden />,
  text: <PencilIcon className="h-5 w-5" aria-hidden />,
  callout: <ChatBubbleLeftRightIcon className="h-5 w-5" aria-hidden />,
  brush: <PaintBrushIcon className="h-5 w-5" aria-hidden />,
  highlighter: <SunIcon className="h-5 w-5" aria-hidden />,
  "head-and-shoulders": <ArrowsPointingOutIcon className="h-5 w-5" aria-hidden />,
  "elliott-impulse": <EllipsisHorizontalIcon className="h-5 w-5" aria-hidden />,
  "gann-fan": <ArrowLongRightIcon className="h-5 w-5 rotate-45" aria-hidden />,
  "andrews-pitchfork": <PencilSquareIcon className="h-5 w-5" aria-hidden />,
};

const TOOL_LABELS: Record<DrawingToolId, string> = {
  select: "Select",
  line: "Line Segment",
  "trend-line": "Trend Line",
  "extended-line": "Extended Line",
  arrow: "Arrow",
  "fib-retracement": "Fib Retracement",
  "fib-extension": "Fib Extension",
  "fib-timezones": "Fib Time Zones",
  rectangle: "Rectangle",
  ellipse: "Ellipse",
  triangle: "Triangle",
  text: "Text",
  callout: "Callout",
  brush: "Brush",
  highlighter: "Highlighter",
  "head-and-shoulders": "Head & Shoulders",
  "elliott-impulse": "Elliott Impulse",
  "gann-fan": "Gann Fan",
  "andrews-pitchfork": "Andrews Pitchfork",
};

const DrawingToolbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeTool = useTradingStore((state) => state.activeTool);
  const setActiveTool = useTradingStore((state) => state.setActiveTool);
  const selectedViewportId = useTradingStore((state) => state.selectedViewportId);
  const viewports = useTradingStore((state) => state.viewports);
  const toggleMagnetMode = useTradingStore((state) => state.toggleMagnetMode);
  const selectedViewport = viewports.find((viewport) => viewport.id === selectedViewportId);

  const renderToolButton = (tool: DrawingToolId) => (
    <button
      key={tool}
      type="button"
      aria-pressed={activeTool === tool}
      title={TOOL_LABELS[tool]}
      onClick={() => setActiveTool(tool)}
      className={clsx(
        "flex h-10 w-10 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
        activeTool === tool
          ? "border-accent/70 bg-accent/10 text-accent"
          : "border-transparent text-zinc-400 hover:border-surface-600 hover:bg-surface-700 hover:text-zinc-200"
      )}
    >
      {TOOL_ICONS[tool]}
    </button>
  );

  return (
    <nav
      aria-label="Drawing tools"
      className="relative z-20"
    >
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="flex items-center gap-2 rounded-lg border border-surface-700 bg-surface-900 px-4 py-2 text-sm text-zinc-200 shadow-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-expanded={mobileOpen}
        >
          <Bars3Icon className="h-5 w-5" aria-hidden />
          Drawing Tools
        </button>
        {mobileOpen && (
          <div className="absolute left-0 mt-2 w-72 rounded-xl border border-surface-700 bg-surface-800/95 p-4 shadow-panel backdrop-blur">
            {TOOL_GROUPS.map((group) => (
              <div key={group.label} className="mb-4 last:mb-0">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">{group.label}</div>
                <div className="grid grid-cols-4 gap-2">{group.tools.map(renderToolButton)}</div>
              </div>
            ))}
            {selectedViewport && (
              <button
                type="button"
                onClick={() => toggleMagnetMode(selectedViewport.id)}
                className={clsx(
                  "mt-4 flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  selectedViewport.magnetMode
                    ? "border-accent/70 bg-accent/10 text-accent"
                    : "border-surface-600 text-zinc-300 hover:border-accent/70 hover:text-accent"
                )}
              >
                Magnet Mode
              </button>
            )}
          </div>
        )}
      </div>
      <div className="hidden flex-col gap-5 rounded-2xl border border-surface-700 bg-surface-800/80 p-4 shadow-panel backdrop-blur lg:flex">
        {TOOL_GROUPS.map((group) => (
          <div key={group.label} className="flex flex-col gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{group.label}</span>
            <div className="grid grid-cols-1 gap-2">{group.tools.map(renderToolButton)}</div>
          </div>
        ))}
        {selectedViewport && (
          <button
            type="button"
            onClick={() => toggleMagnetMode(selectedViewport.id)}
            className={clsx(
              "mt-3 flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs uppercase tracking-wider focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              selectedViewport.magnetMode
                ? "border-accent/70 bg-accent/10 text-accent"
                : "border-surface-600 text-zinc-300 hover:border-accent/70 hover:text-accent"
            )}
          >
            Magnet Mode
          </button>
        )}
      </div>
    </nav>
  );
};

export default DrawingToolbar;
