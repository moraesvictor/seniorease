import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { colors } from "../theme";
import { Screen } from "../ui/Screen";
import { Text } from "../ui/Text";

const SLOW_MS = 6_000;

export function WaitingScreen() {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => setIsSlow(true), SLOW_MS);
    return () => clearTimeout(timeout);
  }, []);

  return (
    <Screen centered>
      <ActivityIndicator size={72} color={colors.primary} accessibilityLabel="Abrindo" />
      <Text accessibilityRole="header" size="page" strong style={{ textAlign: "center" }}>
        Abrindo o SeniorEase
      </Text>
      <View accessibilityLiveRegion="polite">
        {isSlow && (
          <Text style={{ textAlign: "center" }}>
            Pode levar até 1 minuto. Não precisa fazer nada, é só esperar.
          </Text>
        )}
      </View>
    </Screen>
  );
}
