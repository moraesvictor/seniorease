import { useSyncExternalStore } from "react";
import { isInsideApp } from "./app-bridge";

const neverChanges = () => () => undefined;

export const useInsideApp = () => useSyncExternalStore(neverChanges, isInsideApp, () => false);
