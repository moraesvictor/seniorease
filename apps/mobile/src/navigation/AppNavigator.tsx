import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { useAccessibility } from "../accessibility/useAccessibility";
import { DashboardScreen } from "../screens/DashboardScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { TasksScreen } from "../screens/TasksScreen";

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Dashboard: undefined;
  Tasks: undefined;
  Profile: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Navegação previsível (item obrigatório de acessibilidade): sempre a mesma
 * pilha, sempre o mesmo rótulo de "voltar", sem gestos escondidos.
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

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={isLoggedIn ? "Dashboard" : "Login"}
        screenOptions={{
          headerStyle: { backgroundColor: tokens.background },
          headerTintColor: tokens.text,
          headerTitleStyle: { fontSize: tokens.fontSize },
          headerBackTitle: "Voltar",
        }}
      >
        {!isLoggedIn && (
          <>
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
          </>
        )}
        {isLoggedIn && (
          <>
            <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ title: "Painel" }} />
            <Stack.Screen name="Tasks" component={TasksScreen} options={{ title: "Atividades" }} />
            <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: "Perfil" }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
