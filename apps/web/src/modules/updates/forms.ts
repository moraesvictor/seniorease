type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const FILLED = "input, select, textarea, [aria-pressed=true]";

const initialContents = new WeakMap<HTMLFormElement, string>();

function fieldValue(field: Field) {
  if (field instanceof HTMLInputElement && ["checkbox", "radio"].includes(field.type)) {
    return field.checked ? field.value : "";
  }
  return field.value;
}

function contentsOf(form: HTMLFormElement) {
  const values = [...form.querySelectorAll<HTMLElement>(FILLED)].map((element) =>
    element.hasAttribute("aria-pressed") ? element.textContent : fieldValue(element as Field),
  );
  return JSON.stringify(values.filter(Boolean));
}

function rememberNewForms() {
  for (const form of document.forms) {
    if (!initialContents.has(form)) initialContents.set(form, contentsOf(form));
  }
}

export function watchForms() {
  rememberNewForms();
  const observer = new MutationObserver(rememberNewForms);
  observer.observe(document.body, { childList: true, subtree: true });
  return () => observer.disconnect();
}

export const hasUnsavedForm = () => [...document.forms].some((form) => initialContents.get(form) !== contentsOf(form));
