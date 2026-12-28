import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { PlusIcon } from "@/components/ui/icons";
import { formatTime } from "@/modules/care/family/format";
import { ScheduleIcon } from "./icons";
import "./schedule.css";
import { describeTime, periodOf, PERIODS, type TimeDraft } from "./time";
import { TimePanel } from "./time-panel";

interface TimeFieldProps {
  legend: string;
  times: string[];
  draft: TimeDraft | null;
  isSingle?: boolean;
  onChange: (times: string[]) => void;
  onDraftChange: (draft: TimeDraft | null) => void;
}

export function TimeField({ legend, times, draft, isSingle = false, onChange, onDraftChange }: TimeFieldProps) {
  const id = useId();
  const [extras, setExtras] = useState(times);
  const otherRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const isOpen = draft !== null;
  const offered = [...new Set([...PERIODS.flatMap(({ common }) => common), ...extras, ...times])].sort();
  const chosen = [...times].sort();

  useEffect(() => {
    if (wasOpen.current && !isOpen) otherRef.current?.focus();
    wasOpen.current = isOpen;
  }, [isOpen]);

  function toggle(time: string) {
    if (times.includes(time)) return onChange(times.filter((other) => other !== time));
    onChange(isSingle ? [time] : [...times, time]);
  }

  function add(time: string) {
    setExtras((current) => [...current, time]);
    onChange(isSingle ? [time] : [...times, time]);
    onDraftChange(null);
  }

  return (
    <fieldset className="se-fieldset" aria-describedby={`${id}-hint`}>
      <legend className="se-legend">{legend}</legend>
      <div className="time-field">
        <p id={`${id}-hint`} className="se-muted">
          {isSingle ? "Toque para escolher." : "Pode escolher mais de um."} Toque de novo para tirar.
        </p>
        {PERIODS.map((period) => {
          const options = offered.filter((time) => periodOf(time).id === period.id);
          if (options.length === 0) return null;
          return (
            <div key={period.id} role="group" aria-labelledby={`${id}-${period.id}`} className="time-period">
              <p id={`${id}-${period.id}`} className="time-period-title">
                <ScheduleIcon name={period.id} />
                {period.label}
              </p>
              <div className="time-options">
                {options.map((time) => (
                  <Button key={time} pressed={times.includes(time)} onClick={() => toggle(time)}>
                    {formatTime(time)}
                  </Button>
                ))}
              </div>
            </div>
          );
        })}
        {draft ? (
          <TimePanel
            draft={draft}
            chosen={times}
            onChange={onDraftChange}
            onAdd={add}
            onCancel={() => onDraftChange(null)}
          />
        ) : (
          <div className="se-actions">
            <Button ref={otherRef} variant="secondary" onClick={() => onDraftChange({ hour: "", minute: "" })}>
              <PlusIcon />
              Outro horário
            </Button>
          </div>
        )}
        {!isSingle && (
          <div className="time-summary" role="status">
            {chosen.length === 0 ? (
              <p>Nenhum horário escolhido.</p>
            ) : (
              <>
                <p>{chosen.length === 1 ? "Horário escolhido:" : `${chosen.length} horários escolhidos:`}</p>
                <ul>
                  {chosen.map((time) => (
                    <li key={time}>{describeTime(time)}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </div>
    </fieldset>
  );
}
