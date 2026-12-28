"use client";

import { createContext, useContext } from "react";

const ScreenModeContext = createContext(false);

/** Set by the app layout. True on a kitchen screen paired in Settings, where nobody is signed in, and for a child. */
export const ScreenModeProvider = ScreenModeContext.Provider;

/**
 * True on a paired kitchen screen and for a child's login. Use it to hide a control that the server would refuse them:
 * the server decides, through `requireAuthOrDevice` and `child-calls.ts`, and this only avoids dead ends. It is not the same as kiosk mode, which a signed-in
 * person can also turn on.
 */
export function useIsPairedScreen(): boolean {
  return useContext(ScreenModeContext);
}
