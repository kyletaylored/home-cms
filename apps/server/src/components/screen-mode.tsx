"use client";

import { createContext, useContext } from "react";

const ScreenModeContext = createContext(false);

/** Set by the app layout. True on a kitchen screen paired in Settings, where nobody is signed in. */
export const ScreenModeProvider = ScreenModeContext.Provider;

/**
 * True on a paired kitchen screen. Use it to hide a control that the server would refuse there: the server decides,
 * through `requireAuthOrDevice`, and this only avoids dead ends. It is not the same as kiosk mode, which a signed-in
 * person can also turn on.
 */
export function useIsPairedScreen(): boolean {
  return useContext(ScreenModeContext);
}
