import { useCallback, useEffect, useState } from "react";
import {
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import MedicationAlarm, {
  type AlarmSettingsScreen,
  type AlarmStatus,
} from "../../modules/medication-alarm";

const phases: Record<AlarmStatus["phase"], string> = {
  idle: "Nenhum alarme marcado",
  scheduled: "Alarme marcado para",
  ringing: "Tocando agora",
  confirmed: "Confirmado: já tomei",
  unanswered: "Ninguém respondeu",
};

const waits = [1, 10, 60, 480];

function waitLabel(minutes: number) {
  if (minutes < 60) return `Tocar em ${minutes} min`;
  return `Tocar em ${minutes / 60} h`;
}

function Action({ label, onPress, quiet }: { label: string; onPress: () => void; quiet?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, quiet && styles.quiet, pressed && styles.pressed]}
    >
      <Text style={[styles.buttonText, quiet && styles.quietText]}>{label}</Text>
    </Pressable>
  );
}

export function AlarmLab() {
  const [status, setStatus] = useState<AlarmStatus>(() => MedicationAlarm.getStatus());
  const refresh = useCallback(() => setStatus(MedicationAlarm.getStatus()), []);

  useEffect(() => {
    if (Platform.OS === "android" && Number(Platform.Version) >= 33) {
      void PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).then(refresh);
    }
    const timer = setInterval(refresh, 1000);
    return () => clearInterval(timer);
  }, [refresh]);

  const schedule = (minutes: number) => {
    MedicationAlarm.schedule("Remédio de teste", Date.now() + minutes * 60_000);
    refresh();
  };

  const checks: { label: string; ok: boolean; screen: AlarmSettingsScreen }[] = [
    { label: "Alarme na hora exata", ok: status.canScheduleExact, screen: "exact" },
    { label: "Tela cheia no bloqueio", ok: status.canUseFullScreen, screen: "fullScreen" },
    { label: "Notificações", ok: status.notificationsEnabled, screen: "notifications" },
    { label: "Bateria sem restrição", ok: status.batteryUnrestricted, screen: "battery" },
    {
      label: `Volume do alarme: ${status.alarmVolume} de ${status.alarmVolumeMax}`,
      ok: status.alarmVolume * 2 >= status.alarmVolumeMax,
      screen: "sound",
    },
  ];

  const active = status.phase === "scheduled" || status.phase === "ringing";

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" style={styles.title}>Teste do alarme</Text>
          <Text style={styles.warning}>Só para teste. Não use para remédio de verdade.</Text>
          <View accessibilityLiveRegion="polite" style={styles.status}>
            <Text style={styles.statusText}>
              {phases[status.phase]}
              {status.phase === "scheduled"
                ? ` ${new Date(status.triggerAt).toLocaleTimeString("pt-BR")}`
                : ""}
            </Text>
          </View>
          {waits.map((minutes) => (
            <Action key={minutes} label={waitLabel(minutes)} onPress={() => schedule(minutes)} />
          ))}
          {active ? (
            <Action
              label="Cancelar alarme"
              quiet
              onPress={() => {
                MedicationAlarm.cancel();
                refresh();
              }}
            />
          ) : null}
          <Text accessibilityRole="header" style={styles.heading}>Ajustes deste celular</Text>
          <Text style={styles.text}>{status.device}</Text>
          {checks.map((check) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${check.label}: ${check.ok ? "certo" : "revisar"}. Abrir ajustes`}
              key={check.screen}
              onPress={() => MedicationAlarm.openSettings(check.screen)}
              style={styles.row}
            >
              <Text style={styles.rowText}>{check.label}</Text>
              <Text style={[styles.badge, !check.ok && styles.badgeReview]}>
                {check.ok ? "Certo" : "Revisar"}
              </Text>
            </Pressable>
          ))}
          <Text accessibilityRole="header" style={styles.heading}>O que aconteceu</Text>
          {status.log.length === 0 ? <Text style={styles.text}>Nada ainda.</Text> : null}
          {status.log.map((line, index) => (
            <Text key={`${status.log.length - index}`} style={styles.text}>{line}</Text>
          ))}
          <Action
            label="Limpar histórico"
            quiet
            onPress={() => {
              MedicationAlarm.clearLog();
              refresh();
            }}
          />
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#faf5ee" },
  content: { padding: 20, gap: 12 },
  title: { fontSize: 30, fontWeight: "700", color: "#1d2b2a" },
  heading: { fontSize: 22, fontWeight: "700", color: "#1d2b2a", marginTop: 16 },
  warning: { fontSize: 18, color: "#1d2b2a", backgroundColor: "#fdeccb", padding: 12, borderRadius: 10 },
  status: { backgroundColor: "#e4f0ee", padding: 16, borderRadius: 12 },
  statusText: { fontSize: 20, fontWeight: "600", color: "#1d2b2a" },
  button: { minHeight: 60, borderRadius: 12, backgroundColor: "#135a5b", alignItems: "center", justifyContent: "center", padding: 12 },
  buttonText: { fontSize: 20, fontWeight: "700", color: "#ffffff" },
  quiet: { backgroundColor: "transparent", borderWidth: 2, borderColor: "#135a5b" },
  quietText: { color: "#135a5b" },
  pressed: { opacity: 0.8 },
  text: { fontSize: 17, lineHeight: 24, color: "#1d2b2a" },
  row: { minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, borderBottomWidth: 1, borderBottomColor: "#a8c2be" },
  rowText: { flex: 1, fontSize: 18, color: "#1d2b2a" },
  badge: { fontSize: 16, fontWeight: "700", color: "#ffffff", backgroundColor: "#135a5b", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, overflow: "hidden" },
  badgeReview: { color: "#1d2b2a", backgroundColor: "#f4bd55" },
});
