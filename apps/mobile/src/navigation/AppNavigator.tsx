import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { useAccessibility } from "../accessibility/useAccessibility";
import { LoginScreen } from "../screens/LoginScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { MainTabs } from "./MainTabs";

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

/**
 * Navegação previsível (item obrigatório de acessibilidade): antes de
 * logar, uma pilha simples Login/Registro; depois de logar, uma barra de
 * abas fixa (MainTabs) — nunca uma tela autenticada "solta" sem forma de
 * chegar às outras.
 */
export function AppNavigator() {
  const { tokens } = useAccessibility();
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem("seniorease:token").then((token) => {
      setIsLoggedIn(Boolean(token));
      setIsCheckingSession(false);
    });
  }, []);

  if (isCheckingSession) return null;

  if (!isLoggedIn) {
    return (
      <NavigationContainer>
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: tokens.background },
            headerTintColor: tokens.text,
            headerTitleStyle: { fontSize: tokens.fontSize },
            headerBackTitle: "Voltar",
          }}
        >
          <Stack.Screen name="Login" options={{ title: "Entrar" }}>
            {({ navigation }) => (
              <LoginScreen
                onLoggedIn={() => setIsLoggedIn(true)}
                onGoToRegister={() => navigation.navigate("Register")}
              />
            )}
          </Stack.Screen>
          <Stack.Screen name="Register" options={{ title: "Criar conta" }}>
            {({ navigation }) => (
              <RegisterScreen
                onRegistered={() => setIsLoggedIn(true)}
                onGoToLogin={() => navigation.navigate("Login")}
              />
            )}
          </Stack.Screen>
        </Stack.Navigator>
      </NavigationContainer>
    );
  }

  return (
    <NavigationContainer>
      <MainTabs onLoggedOut={() => setIsLoggedIn(false)} />
    </NavigationContainer>
  );
}
