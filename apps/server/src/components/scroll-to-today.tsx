"use client";

import { useEffect, useRef } from "react";

/** Put it first inside a week's days. Where the days are stacked, as on a phone, the page opens at today. */
export function ScrollToToday() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const today = ref.current?.parentElement?.querySelector<HTMLElement>("[data-day=today]");
    const before = today?.previousElementSibling;
    // Stacked when the day before is right above. Not for the first day: the page title is above that.
    if (today && before instanceof HTMLElement && before.hasAttribute("data-day") && before.offsetLeft === today.offsetLeft) {
      today.scrollIntoView({ block: "start" });
    }
  }, []);
  return <span ref={ref} hidden />;
}
