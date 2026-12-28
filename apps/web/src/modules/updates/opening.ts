import { canReloadAlone, reload } from "./reload";

const LIMIT_MS = 10_000;

let hasOpened = false;

export function markOpened() {
  hasOpened = true;
}

export function watchOpening() {
  const wait = () =>
    setTimeout(() => {
      if (!hasOpened && canReloadAlone("missing-file")) reload("missing-file");
    }, LIMIT_MS);
  if (document.readyState === "complete") wait();
  else window.addEventListener("load", wait, { once: true });
}
