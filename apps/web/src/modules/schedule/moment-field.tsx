import { useId } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { describeMoment, localDate, NO_MOMENT, type Moment } from "./moment";
import "./schedule.css";
import { TimeField } from "./time-field";

interface MomentFieldProps {
  legend: string;
  hint?: string;
  value: Moment;
  onChange: (changes: Partial<Moment>) => void;
}

export function MomentField({ legend, hint, value, onChange }: MomentFieldProps) {
  const hintId = useId();
  const nearby = [
    { label: "Hoje", date: localDate() },
    { label: "Amanhã", date: localDate(1) },
  ];
  const isNearby = value.day === "near" && nearby.some(({ date }) => date === value.date);
  const isOther = value.day !== "none" && !isNearby;

  return (
    <fieldset className="se-fieldset" aria-describedby={hint ? hintId : undefined}>
      <legend className="se-legend">{legend}</legend>
      <div className="time-field">
        {hint && (
          <p id={hintId} className="se-muted">
            {hint}
          </p>
        )}
        <div className="time-days">
          <Button pressed={value.day === "none"} onClick={() => onChange(NO_MOMENT)}>
            Sem data
          </Button>
          {nearby.map(({ label, date }) => (
            <Button
              key={label}
              pressed={isNearby && value.date === date}
              onClick={() => onChange({ day: "near", date })}
            >
              {label}
            </Button>
          ))}
          <Button
            pressed={isOther}
            onClick={() => {
              if (!isOther) onChange({ day: "other", date: "" });
            }}
          >
            Outro dia
          </Button>
        </div>
        {isOther && (
          <Input
            label="Dia"
            type="date"
            value={value.date}
            onChange={(event) => onChange({ day: "other", date: event.target.value })}
          />
        )}
        {value.day !== "none" && (
          <>
            <TimeField
              legend="Hora"
              isSingle
              times={value.time ? [value.time] : []}
              draft={value.draft}
              onChange={([time = null]) => onChange({ time })}
              onDraftChange={(draft) => onChange({ draft })}
            />
            <p className="time-moment" role="status">
              {describeMoment(value)}
            </p>
          </>
        )}
      </div>
    </fieldset>
  );
}
