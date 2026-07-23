import AsyncStorage from "@react-native-async-storage/async-storage";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Pressable, Text } from "react-native";
import { useAccessibility } from "../accessibility/useAccessibility";
import { DashboardScreen } from "../screens/DashboardScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { TasksScreen } from "../screens/TasksScreen";

export type MainTabParamList = {
  Dashboard: undefined;
  Tasks: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

/**
 * Navegação previsível (requisito obrigatório): a mesma barra inferior fixa,
 * com no máximo 3-4 destinos, em toda tela autenticada — equivalente à barra
 * de navegação persistente da versão Web.
 */
export function MainTabs({ onLoggedOut }: { onLoggedOut: () => void }) {
  const { tokens } = useAccessibility();

  async function handleLogout() {
    await AsyncStorage.removeItem("seniorease:token");
    onLoggedOut();
  }

  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: tokens.background },
        headerTintColor: tokens.text,
        headerTitleStyle: { fontSize: tokens.fontSize },
        tabBarStyle: { backgroundColor: tokens.background, borderTopColor: tokens.border },
        tabBarActiveTintColor: tokens.primary,
        tabBarInactiveTintColor: tokens.text,
        tabBarLabelStyle: { fontSize: tokens.fontSize * 0.7 },
        headerRight: () => (
          <Pressable accessibilityRole="button" onPress={handleLogout} style={{ marginRight: 16 }}>
            <Text style={{ color: tokens.primary, fontSize: tokens.fontSize * 0.9 }}>Sair</Text>
          </Pressable>
        ),
      }}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ title: "Painel" }} />
      <Tab.Screen name="Tasks" component={TasksScreen} options={{ title: "Atividades" }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: "Perfil" }} />
    </Tab.Navigator>
  );
}
