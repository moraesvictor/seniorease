"use client";

import { useSyncExternalStore } from "react";
import { readInstallState, watchInstallState, type InstallState } from "./install-state";

export const useInstall = (): InstallState | null =>
  useSyncExternalStore<InstallState | null>(watchInstallState, readInstallState, () => null);
