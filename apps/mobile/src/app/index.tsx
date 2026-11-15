import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";

/** Sends a member to the app, and anyone else to the welcome screen. */
export default function Index() {
  const { session } = useAuth();
  if (session === undefined) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.ground,
        }}
      >
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  return <Redirect href={session ? "/today" : "/welcome"} />;
}
