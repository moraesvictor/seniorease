import { DEFAULT_TIME_ZONE, isTimeZone, timeZoneLabel } from "@seniorease/domain";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { formatInstant } from "./format";
import { searchPlaces, type Place } from "./places";
import "./time-zone-field.css";

export const CHOOSE_PLACE = "Procure e escolha o lugar onde a pessoa mora.";

const HALF_MONTH = 15 * 24 * 60 * 60_000;
const SAMPLES = Array.from({ length: 25 }, (_, index) => index * HALF_MONTH);
const MAX_RESULTS = 5;

export function browserTimeZone() {
  const { timeZone } = new Intl.DateTimeFormat().resolvedOptions();
  return isTimeZone(timeZone) ? timeZone : DEFAULT_TIME_ZONE;
}

export function sameClock(one: string, other: string, now = Date.now()) {
  if (one === other) return true;
  const [first, second] = [one, other].map(
    (timeZone) => new Intl.DateTimeFormat("en-US", { timeZone, dateStyle: "short", timeStyle: "short" }),
  );
  return SAMPLES.every((ahead) => first!.format(now + ahead) === second!.format(now + ahead));
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function resultsText(count: number) {
  if (count === 0) return "Não achamos esse lugar. Procure pelo estado ou pelo país.";
  if (count === 1) return "1 lugar encontrado. Toque nele para escolher.";
  if (count <= MAX_RESULTS) return `${count} lugares encontrados. Toque em um para escolher.`;
  return "Há mais lugares parecidos. Escreva mais para achar o certo.";
}

interface PlaceSearchProps {
  now: number;
  onPick: (place: Place) => void;
  onKeep: (() => void) | null;
}

function PlaceSearch({ now, onPick, onKeep }: PlaceSearchProps) {
  const id = useId();
  const [text, setText] = useState("");
  const found = searchPlaces(text);
  const hasText = text.trim().length > 1;

  useEffect(() => document.getElementById(id)?.focus(), [id]);

  return (
    <div className="se-stack">
      <Input
        id={id}
        label="Em que cidade, estado ou país?"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        placeholder="Exemplo: Portugal"
        aria-describedby={`${id}-count`}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
      />
      <p id={`${id}-count`} role="status" className="se-muted">
        {hasText ? resultsText(found.length) : "Escreva o começo do nome."}
      </p>
      {hasText && found.length > 0 && (
        <ul className="place-results" aria-label="Lugares encontrados">
          {found.slice(0, MAX_RESULTS).map((place) => (
            <li key={`${place.name}, ${place.detail}`}>
              <Button variant="secondary" className="place-result" onClick={() => onPick(place)}>
                <span className="place-text">
                  <strong>{place.name}</strong>
                  <span className="se-muted">{place.detail}</span>
                </span>
                <span className="place-clock">
                  <span className="se-muted">Agora</span>
                  <strong>{formatInstant(now, place.timeZone)}</strong>
                </span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      {onKeep && (
        <div className="se-actions">
          <Button variant="secondary" onClick={onKeep}>
            Deixar como estava
          </Button>
        </div>
      )}
    </div>
  );
}

interface TimeZoneFieldProps {
  question: string;
  value: string;
  isChoosing: boolean;
  onChange: (timeZone: string) => void;
  onChoosingChange: (isChoosing: boolean) => void;
}

export function TimeZoneField({ question, value, isChoosing, onChange, onChoosingChange }: TimeZoneFieldProps) {
  const now = useNow();
  const cardRef = useRef<HTMLDivElement>(null);
  const shouldFocusCard = useRef(false);
  const [mine] = useState(browserTimeZone);
  const [isElsewhere, setIsElsewhere] = useState(() => !sameClock(value, mine));
  const [picked, setPicked] = useState<Place | null>(null);
  const [hasPlace, setHasPlace] = useState(isElsewhere);

  useEffect(() => {
    if (isChoosing || !shouldFocusCard.current) return;
    shouldFocusCard.current = false;
    cardRef.current?.focus();
  }, [isChoosing]);

  function answerSame() {
    setIsElsewhere(false);
    setHasPlace(false);
    setPicked(null);
    onChoosingChange(false);
    if (!sameClock(value, mine)) onChange(mine);
  }

  function answerElsewhere() {
    if (isElsewhere) return;
    setIsElsewhere(true);
    onChoosingChange(true);
  }

  function closeSearch() {
    shouldFocusCard.current = true;
    onChoosingChange(false);
  }

  function pick(place: Place) {
    setPicked(place);
    setHasPlace(true);
    onChange(place.timeZone);
    closeSearch();
  }

  return (
    <fieldset className="se-fieldset">
      <legend className="se-legend">{question}</legend>
      <div className="se-stack">
        <div className="se-options">
          <Button pressed={!isElsewhere} onClick={answerSame}>
            Sim, no mesmo
          </Button>
          <Button pressed={isElsewhere} onClick={answerElsewhere}>
            Não, em outro lugar
          </Button>
        </div>
        {isChoosing ? (
          <PlaceSearch now={now} onPick={pick} onKeep={hasPlace ? closeSearch : null} />
        ) : (
          <>
            <div ref={cardRef} tabIndex={-1} role="group" aria-label="Horário escolhido" className="place-card">
              <p className="place-text">
                <strong>{picked?.name ?? timeZoneLabel(value)}</strong>
                <span>{picked ? timeZoneLabel(value) : isElsewhere ? "Horário de lá" : "Igual ao seu"}</span>
              </p>
              <p className="place-clock">
                <span>Lá agora</span> <strong>{formatInstant(now, value)}</strong>
              </p>
            </div>
            {isElsewhere && (
              <div className="se-actions">
                <Button variant="secondary" onClick={() => onChoosingChange(true)}>
                  Procurar outro lugar
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </fieldset>
  );
}
