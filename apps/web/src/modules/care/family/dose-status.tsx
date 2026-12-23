import { CheckCircleIcon } from "@/components/ui/icons";
import { describeActor } from "./format";
import { AttentionIcon } from "./ui";
import type { DayDose } from "./use-family-day";

export function DoseStatus({ item: { dose, day }, myUserId }: { item: DayDose; myUserId: string }) {
  if (dose.status === "confirmed") {
    return (
      <p className="fam-status fam-status-confirmed">
        <CheckCircleIcon />
        <span>
          Confirmado{dose.confirmedBy && ` por ${describeActor(dose.confirmedBy, myUserId, day.date, dose.timeZone)}`}
        </span>
      </p>
    );
  }
  if (dose.status === "unconfirmed") {
    return (
      <p className="fam-status fam-status-unconfirmed">
        <AttentionIcon />
        <span>Não confirmado</span>
      </p>
    );
  }
  return <p className="fam-status">{dose.status === "now" ? "Está na hora" : "Mais tarde"}</p>;
}
