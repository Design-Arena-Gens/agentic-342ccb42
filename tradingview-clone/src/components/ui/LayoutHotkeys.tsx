'use client';

import { useEffect } from "react";
import { useTradingStore } from "@/lib/store";

const LayoutHotkeys = () => {
  const setLayout = useTradingStore((state) => state.setLayout);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!event.altKey) return;
      if (event.key === "1") {
        setLayout("single");
        event.preventDefault();
      }
      if (event.key === "2") {
        setLayout("dual");
        event.preventDefault();
      }
      if (event.key === "3") {
        setLayout("quad");
        event.preventDefault();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setLayout]);

  return null;
};

export default LayoutHotkeys;
