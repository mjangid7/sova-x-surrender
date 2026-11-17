import { Redirect } from "expo-router";
import type { ComponentType } from "react";
import { useMatchVisible } from "@/lib/stage";

/**
 * Wraps a Match screen so it is unreachable when Match is closed to this member (switched
 * off, or they are engaged or married). A deep link or old route lands on Today instead.
 */
export function withMatchGate<P extends object>(Screen: ComponentType<P>) {
  function Gated(props: P) {
    const visible = useMatchVisible();
    if (!visible) return <Redirect href="/today" />;
    return <Screen {...props} />;
  }
  Gated.displayName = `MatchGate(${Screen.displayName ?? Screen.name})`;
  return Gated;
}
