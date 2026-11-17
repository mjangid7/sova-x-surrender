import { createContext, useContext, type ReactNode } from "react";
import { looks, type Look } from "@/lib/look";
import { useLifeStage } from "@/lib/stage";

const Context = createContext<Look>(looks.horizon);

/** Works the member's look out once, so every button and chip can read it cheaply. */
export function LookProvider({ children }: { children: ReactNode }) {
  const { look } = useLifeStage();
  return <Context.Provider value={look}>{children}</Context.Provider>;
}

/** The colours for the member's age band. */
export function useLook(): Look {
  return useContext(Context);
}
