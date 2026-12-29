import { useState } from "react";
import { PermissionsAndroid, View } from "react-native";
import MedicationAlarm, { type AlarmState, type Readiness } from "../../modules/medication-alarm";
import { ALARM_CHECKS, brandTip, type AlarmCheck } from "../alarm-help";
import { updatedLabel } from "../doses";
import { colors } from "../theme";
import { Button } from "../ui/Button";
import { Card, Screen } from "../ui/Screen";
import { Text } from "../ui/Text";

const TEST_DELAY_MS = 10_000;

interface Props {
  alarms: AlarmState;
  readiness: Readiness;
  onChecked: () => void;
  onClose: () => void;
}

export function AlarmSettingsScreen({ alarms, readiness, onChecked, onClose }: Props) {
  const [isTesting, setIsTesting] = useState(false);
  const missing = ALARM_CHECKS.filter(({ problem }) => readiness.problems.includes(problem));
  const good = ALARM_CHECKS.filter(({ problem }) => !readiness.problems.includes(problem));
  const tip = brandTip(readiness.manufacturer);

  async function handleFix({ problem }: AlarmCheck) {
    if (problem === "notifications") {
      await PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS");
      onChecked();
      if (!MedicationAlarm.getReadiness().problems.includes(problem)) return;
    }
    MedicationAlarm.openSettings(problem);
  }

  function handleTest() {
    MedicationAlarm.test(TEST_DELAY_MS);
    setIsTesting(true);
  }

  return (
    <Screen>
      <Text accessibilityRole="header" size="page" strong>
        Ajustes do alarme
      </Text>

      {missing.length === 0 ? (
        <Card tone="success">
          <Text size="title" strong color={colors.success}>
            Tudo pronto
          </Text>
          <Text>O alarme pode tocar neste celular.</Text>
        </Card>
      ) : (
        <Text>
          {missing.length === 1 ? "Falta 1 passo" : `Faltam ${missing.length} passos`} para o alarme tocar bem.
        </Text>
      )}

      {missing.map((check, index) => (
        <Card key={check.problem} tone="warning">
          <Text size="title" strong>
            {index + 1}. {check.title}
          </Text>
          <Text>{check.help}</Text>
          <Button label={check.action} onPress={() => handleFix(check)} />
        </Card>
      ))}

      {tip && (
        <Card>
          <Text size="title" strong>
            Cuidado com a economia de bateria
          </Text>
          <Text>{tip.text}</Text>
          <Button variant="secondary" label={tip.action} onPress={() => MedicationAlarm.openSettings("startup")} />
        </Card>
      )}

      <Card>
        <Text size="title" strong>
          Teste o alarme
        </Text>
        <Text accessibilityLiveRegion="polite">
          {isTesting
            ? "Vai tocar em 10 segundos. Bloqueie a tela para ver como fica."
            : "O celular toca de verdade, como na hora do remédio."}
        </Text>
        <Button variant="take" label="Testar o alarme agora" onPress={handleTest} />
      </Card>

      {good.length > 0 && (
        <Card>
          {good.map((check) => (
            <View key={check.problem}>
              <Text strong>{check.title}</Text>
              <Text size="small" color={colors.success}>
                {check.good}
              </Text>
            </View>
          ))}
        </Card>
      )}

      <Text size="small">
        {alarms.connected
          ? updatedLabel(alarms.syncedAt, Date.now())
          : "Este celular ainda não está conectado aos remédios de ninguém."}
      </Text>
      <Button variant="secondary" label="Voltar" onPress={onClose} />
    </Screen>
  );
}
