import { Redirect, Stack } from "expo-router";
import { useEntitlements } from "@/lib/queries";
import { colors } from "@/lib/theme";

/**
 * Us is Phase 2: every Us route is unreachable until the server's us_enabled
 * flag opens it, including by deep link. The server refuses Us calls while
 * the flag is off regardless; this keeps the app honest about it. While the
 * flags load, nothing renders rather than flashing a gated surface.
 */
export default function UsLayout() {
  const { data, isLoading } = useEntitlements();
  if (isLoading) return null;
  if (data?.flags.usEnabled !== true) return <Redirect href="/today" />;
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ground } }}
    />
  );
}
