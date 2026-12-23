import {
  BRAZILIAN_TIME_ZONES,
  DEFAULT_TIME_ZONE,
  isTimeZone,
  OTHER_TIME_ZONES,
  timeZoneLabel,
  type TimeZoneOption,
} from "@seniorease/domain";
import { useId } from "react";
import { formatInstant } from "./format";

export function browserTimeZone() {
  const { timeZone } = new Intl.DateTimeFormat().resolvedOptions();
  return isTimeZone(timeZone) ? timeZone : DEFAULT_TIME_ZONE;
}

function Options({ options }: { options: TimeZoneOption[] }) {
  return options.map(({ timeZone, label }) => (
    <option key={timeZone} value={timeZone}>
      {label}
    </option>
  ));
}

interface TimeZoneFieldProps {
  label: string;
  value: string;
  onChange: (timeZone: string) => void;
}

export function TimeZoneField({ label, value, onChange }: TimeZoneFieldProps) {
  const id = useId();
  const isListed = [...BRAZILIAN_TIME_ZONES, ...OTHER_TIME_ZONES].some(({ timeZone }) => timeZone === value);
  const others = isListed ? OTHER_TIME_ZONES : [{ timeZone: value, label: timeZoneLabel(value) }, ...OTHER_TIME_ZONES];

  return (
    <div className="se-field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        className="se-input fam-select"
        aria-describedby={`${id}-now`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <optgroup label="Brasil">
          <Options options={BRAZILIAN_TIME_ZONES} />
        </optgroup>
        <optgroup label="Outros lugares">
          <Options options={others} />
        </optgroup>
      </select>
      <p id={`${id}-now`} className="se-muted fam-hint">
        {timeZoneLabel(value)}. Hora de lá agora: {formatInstant(Date.now(), value)}.
      </p>
    </div>
  );
}
