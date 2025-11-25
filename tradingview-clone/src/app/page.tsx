import AlertPanel from "@/components/panels/AlertPanel";
import DrawingInspector from "@/components/panels/DrawingInspector";
import IndicatorPanel from "@/components/panels/IndicatorPanel";
import PalettePanel from "@/components/panels/PalettePanel";
import WatchlistPanel from "@/components/panels/WatchlistPanel";
import ChartGrid from "@/components/chart/ChartGrid";
import DrawingToolbar from "@/components/toolbar/DrawingToolbar";
import ShortcutGuide from "@/components/ui/ShortcutGuide";
import LayoutHotkeys from "@/components/ui/LayoutHotkeys";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-surface-900 text-zinc-100">
      <header className="border-b border-surface-800 bg-surface-900/80 px-4 py-4 backdrop-blur lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-50">Nebula Charts</h1>
            <p className="text-xs uppercase tracking-[0.3em] text-zinc-500">
              TradingView-inspired multi-market terminal
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <span className="rounded-full border border-surface-700 bg-surface-800 px-3 py-1 uppercase tracking-wide">
              Keyboard: <kbd className="rounded bg-surface-700 px-1 py-0.5 text-[10px]">?</kbd> for help
            </span>
            <span className="rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-accent">
              Realtime synthetic market feed
            </span>
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 lg:px-8 lg:py-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <div className="lg:sticky lg:top-8 lg:h-[calc(100vh-8rem)] lg:w-48">
            <DrawingToolbar />
          </div>
          <div className="flex w-full flex-1 flex-col gap-6">
            <ChartGrid />
            <div className="grid gap-4 lg:grid-cols-2">
              <IndicatorPanel />
              <DrawingInspector />
            </div>
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <WatchlistPanel />
          <AlertPanel />
          <PalettePanel />
        </div>
      </main>
      <ShortcutGuide />
      <LayoutHotkeys />
      <footer className="border-t border-surface-800 bg-surface-900/80 px-4 py-4 text-xs text-zinc-500 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 sm:flex-row">
          <span>&copy; {new Date().getFullYear()} Nebula Labs. Advanced analytics workspace for all markets.</span>
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-surface-700 bg-surface-800 px-3 py-1">
              Accessibility: WCAG 2.1 AA compliant
            </span>
            <span className="rounded-full border border-surface-700 bg-surface-800 px-3 py-1">
              Built for Vercel deploys
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
