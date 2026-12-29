import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { formatTime } from "@/modules/care/family/format";
import { ScheduleIcon } from "./icons";
import { describeTime, readDraft, twelveHoursApart, type TimeDraft } from "./time";

interface DialProps {
  label: string;
  value: string;
  placeholder?: string;
  hintId: string;
  onType: (value: string) => void;
  onStep: (direction: 1 | -1) => void;
  onEnter: () => void;
}

function Dial({ label, value, placeholder, hintId, onType, onStep, onEnter }: DialProps) {
  const id = useId();
  const name = label.toLowerCase();
  return (
    <div className="time-dial">
      <label htmlFor={id}>{label}</label>
      <Button variant="secondary" aria-label={`Aumentar ${name}`} onClick={() => onStep(1)}>
        <ScheduleIcon name="up" />
      </Button>
      <input
        id={id}
        className="se-input"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={2}
        placeholder={placeholder}
        aria-describedby={hintId}
        value={value}
        onChange={(event) => onType(event.target.value.replace(/\D/g, ""))}
        onFocus={(event) => event.target.select()}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          onEnter();
        }}
      />
      <Button variant="secondary" aria-label={`Diminuir ${name}`} onClick={() => onStep(-1)}>
        <ScheduleIcon name="down" />
      </Button>
    </div>
  );
}

const twoDigits = (value: number) => String(value).padStart(2, "0");

function stepHour(hour: string, direction: 1 | -1) {
  if (!hour || Number(hour) > 23) return "12";
  return twoDigits((Number(hour) + direction + 24) % 24);
}

function stepMinute(minute: string, direction: 1 | -1) {
  const current = Math.min(Number(minute), 59);
  const next = direction === 1 ? Math.floor(current / 5) * 5 + 5 : Math.ceil(current / 5) * 5 - 5;
  return twoDigits((next + 60) % 60);
}

interface TimePanelProps {
  draft: TimeDraft;
  chosen: string[];
  onChange: (draft: TimeDraft) => void;
  onAdd: (time: string) => void;
  onCancel: () => void;
}

export function TimePanel({ draft, chosen, onChange, onAdd, onCancel }: TimePanelProps) {
  const id = useId();
  const titleRef = useRef<HTMLParagraphElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const reading = readDraft(draft);
  const time = "time" in reading ? reading.time : null;
  const isOutOfRange = Boolean(draft.hour) && !time;

  useEffect(() => titleRef.current?.focus(), []);

  function change(changes: Partial<TimeDraft>) {
    setProblem(null);
    onChange({ ...draft, ...changes });
  }

  function add() {
    if ("problem" in reading) return setProblem(reading.problem);
    if (chosen.includes(reading.time)) return setProblem(`${formatTime(reading.time)} já está escolhido.`);
    onAdd(reading.time);
  }

  return (
    <div role="group" aria-labelledby={`${id}-title`} className="time-panel">
      <p id={`${id}-title`} ref={titleRef} tabIndex={-1} className="time-panel-title">
        Outro horário
      </p>
      <p id={`${id}-hint`} className="se-muted">
        Escreva ou use as setas. A hora vai de 0 a 23.
      </p>
      <div className="time-dials">
        <Dial
          label="Hora"
          value={draft.hour}
          hintId={`${id}-hint`}
          onType={(hour) => change({ hour })}
          onStep={(direction) => change({ hour: stepHour(draft.hour, direction) })}
          onEnter={add}
        />
        <span className="time-colon" aria-hidden="true">
          :
        </span>
        <Dial
          label="Minutos"
          value={draft.minute}
          placeholder="00"
          hintId={`${id}-hint`}
          onType={(minute) => change({ minute })}
          onStep={(direction) => change({ minute: stepMinute(draft.minute, direction) })}
          onEnter={add}
        />
      </div>
      {time && (
        <div role="group" aria-labelledby={`${id}-half`} className="se-stack">
          <p id={`${id}-half`} className="time-question">
            Confira a parte do dia
          </p>
          <div className="time-halves">
            {twelveHoursApart(time).map((option) => (
              <Button key={option} pressed={option === time} onClick={() => change({ hour: option.slice(0, 2) })}>
                {describeTime(option)}
              </Button>
            ))}
          </div>
        </div>
      )}
      {(problem || isOutOfRange) && (
        <p role="alert" className="se-alert">
          {problem ?? ("problem" in reading && reading.problem)}
        </p>
      )}
      <div className="se-actions">
        <Button onClick={add}>{time ? `Adicionar ${formatTime(time)}` : "Adicionar"}</Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar horário
        </Button>
      </div>
    </div>
  );
}
