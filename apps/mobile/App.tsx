import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { SiteScreen } from "./src/screens/SiteScreen";
import { colors } from "./src/theme";

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <StatusBar style="dark" />
        <SiteScreen />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
