import type { CaredPerson } from "@seniorease/domain";

const READY = "#pronto=";
const LINKED = "#conectado=";

export function markReadyPerson(personId: string, isLinked: boolean) {
  window.history.replaceState(null, "", `${isLinked ? LINKED : READY}${personId}`);
}

export function readReadyPerson(people: CaredPerson[] | undefined) {
  const { hash } = window.location;
  const person = people?.find(({ personId }) => hash === READY + personId || hash === LINKED + personId);
  if (!person) return null;
  return { person, code: null, codeError: null, wasLinked: hash.startsWith(LINKED) };
}
