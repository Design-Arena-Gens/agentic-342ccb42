'use client';

import { useEffect, useState } from "react";
import { CommandLineIcon } from "@heroicons/react/24/outline";

const shortcuts = [
  { combo: "Shift + /", action: "Toggle shortcuts guide" },
  { combo: "Alt + 1..3", action: "Switch chart layouts" },
  { combo: "Arrow Left / Right", action: "Pan active chart" },
  { combo: "Mouse Wheel", action: "Zoom active chart" },
  { combo: "Delete", action: "Remove selected drawing" },
  { combo: "Esc", action: "Clear selection / cancel drawing" },
];

const ShortcutGuide = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.shiftKey && event.key === "?") || (event.key === "/" && event.shiftKey)) {
        event.preventDefault();
        setVisible((prev) => !prev);
      }
      if (event.key === "Escape") {
        setVisible(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur">
      <div className="w-full max-w-lg rounded-2xl border border-surface-700 bg-surface-800 p-6 shadow-2xl">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <CommandLineIcon className="h-5 w-5 text-accent" aria-hidden />
          Keyboard Shortcuts
        </div>
        <dl className="grid grid-cols-1 gap-3 text-sm text-zinc-300">
          {shortcuts.map((shortcut) => (
            <div key={shortcut.combo} className="flex items-center justify-between rounded-xl border border-surface-700 bg-surface-900 px-4 py-3">
              <dt className="font-medium text-zinc-100">{shortcut.action}</dt>
              <dd className="text-xs uppercase tracking-wide text-zinc-500">{shortcut.combo}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-center text-xs text-zinc-500">Press Esc to close.</p>
      </div>
    </div>
  );
};

export default ShortcutGuide;
