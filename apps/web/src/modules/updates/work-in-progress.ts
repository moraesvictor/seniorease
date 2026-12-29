import { isWriting } from "@/lib/api-client";
import { hasUnsavedForm } from "./forms";

const KEEP = "[data-keep], [data-busy], [role=alertdialog], [role=dialog]";

export const hasWorkInProgress = () => isWriting() || document.querySelector(KEEP) !== null || hasUnsavedForm();

export const hasFreshNotice = () => document.querySelector(".feedback-banner") !== null;
