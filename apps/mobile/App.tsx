import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AccessibilityProvider } from "./src/accessibility/AccessibilityProvider";
import { AppNavigator } from "./src/navigation/AppNavigator";

export default function App() {
  return (
    <SafeAreaProvider>
      <AccessibilityProvider>
        <StatusBar style="auto" />
        <AppNavigator />
      </AccessibilityProvider>
    </SafeAreaProvider>
  );
}
