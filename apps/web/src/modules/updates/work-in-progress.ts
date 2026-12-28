import { isWriting } from "@/lib/api-client";

const KEEP = "[data-keep], [data-busy], [role=alertdialog], [role=dialog], .feedback-banner";

export function hasWorkInProgress(wasEdited: boolean) {
  return isWriting() || document.querySelector(KEEP) !== null || (wasEdited && document.querySelector("form") !== null);
}
