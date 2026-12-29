import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import MedicationAlarm, { type AlarmState, type StoredDose } from "../../modules/medication-alarm";
import { dayLabel, isSameDose, splitStoredDoses, updatedLabel } from "../doses";
import { Button } from "../ui/Button";
import { Card, Screen } from "../ui/Screen";
import { Text } from "../ui/Text";

const SETTLE_MS = 1_000;

interface Props {
  isOffline: boolean;
  alarms: AlarmState;
  onRetry: () => void;
}

const keyOf = (dose: StoredDose) => `${dose.medicationId}-${dose.scheduledFor}`;

function Heading({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" size="title" strong>
      {children}
    </Text>
  );
}

function DoseText({ dose, now }: { dose: StoredDose; now: number }) {
  return (
    <View>
      <Text size="small">
        {dayLabel(dose.scheduledFor, now)}, {dose.time}
      </Text>
      <Text size="title" strong>
        {dose.name}
      </Text>
      {dose.instructions !== "" && <Text>{dose.instructions}</Text>}
    </View>
  );
}

export function OfflineScreen({ isOffline, alarms, onRetry }: Props) {
  const [now, setNow] = useState(Date.now);
  const [justTaken, setJustTaken] = useState<StoredDose | null>(null);
  const lockedUntil = useRef(0);
  const { pending, confirmed, next } = splitStoredDoses(alarms.doses, now);
  const earlier = confirmed.filter((dose) => !justTaken || !isSameDose(dose, justTaken));

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(interval);
  }, []);

  function handleTake(dose: StoredDose) {
    if (Date.now() < lockedUntil.current) return;
    lockedUntil.current = Date.now() + SETTLE_MS;
    MedicationAlarm.confirm(dose.medicationId, dose.scheduledFor);
    setJustTaken(dose);
  }

  return (
    <Screen centered={!alarms.connected}>
      <Card>
        <Heading>{isOffline ? "Sem internet" : "Não deu para abrir agora"}</Heading>
        <Text>
          {isOffline
            ? "Confira se o Wi-Fi ou os dados do celular estão ligados."
            : "O SeniorEase demorou para responder. Espere um pouco e tente de novo."}
        </Text>
        {alarms.connected && <Text>Os alarmes continuam tocando na hora certa.</Text>}
        <Button label="Tentar de novo" onPress={onRetry} />
      </Card>

      {justTaken && (
        <View accessibilityLiveRegion="assertive">
          <Card tone="success">
            <Text size="title" strong>
              Anotado!
            </Text>
            <Text>{justTaken.name}. Sua família vai ver quando a internet voltar.</Text>
          </Card>
        </View>
      )}

      {pending.length > 0 && <Heading>Falta confirmar</Heading>}
      {pending.map((dose) => (
        <Card key={keyOf(dose)}>
          <DoseText dose={dose} now={now} />
          <Button
            variant="take"
            label="Já tomei"
            accessibilityLabel={`Já tomei ${dose.name}, das ${dose.time}`}
            onPress={() => handleTake(dose)}
          />
        </Card>
      ))}

      {next.length > 0 && <Heading>Próximos remédios</Heading>}
      {next.length > 0 && (
        <Card>
          {next.map((dose) => (
            <DoseText key={keyOf(dose)} dose={dose} now={now} />
          ))}
        </Card>
      )}

      {earlier.length > 0 && <Heading>Já confirmados</Heading>}
      {earlier.length > 0 && (
        <Card tone="success">
          {earlier.map((dose) => (
            <DoseText key={keyOf(dose)} dose={dose} now={now} />
          ))}
        </Card>
      )}

      {alarms.connected && <Text size="small">{updatedLabel(alarms.syncedAt, now)}</Text>}
    </Screen>
  );
}
