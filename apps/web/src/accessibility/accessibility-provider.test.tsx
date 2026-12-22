import { DEFAULT_ACCESSIBILITY_SETTINGS } from "@seniorease/domain";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccessibilityProvider } from "./accessibility-provider";
import { useAccessibility } from "./use-accessibility";

function Probe() {
  const { settings, updateSettings } = useAccessibility();
  return <button onClick={() => void updateSettings({ fontScale: "small" })}>{settings.fontScale}</button>;
}

function profileResponse() {
  return new Response(
    JSON.stringify({ id: "1", accessibilitySettings: { ...DEFAULT_ACCESSIBILITY_SETTINGS, fontScale: "extra-large" } }),
  );
}

function renderProvider() {
  render(
    <AccessibilityProvider>
      <Probe />
    </AccessibilityProvider>,
  );
}

describe("AccessibilityProvider", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("carrega as preferências salvas na conta em um dispositivo novo", async () => {
    window.localStorage.setItem("seniorease:token", "token");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(profileResponse()));

    renderProvider();

    await waitFor(() => expect(screen.getByRole("button").textContent).toBe("extra-large"));
    expect(document.documentElement.style.getPropertyValue("--font-scale")).toBe("2");
  });

  it("mantém as preferências locais quando a API falha", async () => {
    window.localStorage.setItem("seniorease:token", "token");
    window.localStorage.setItem(
      "seniorease:accessibility-settings",
      JSON.stringify({ ...DEFAULT_ACCESSIBILITY_SETTINGS, fontScale: "large" }),
    );
    const fetchMock = vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);

    renderProvider();

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.getByRole("button").textContent).toBe("large");
  });

  it("não sobrescreve uma mudança feita enquanto a conta carrega", async () => {
    window.localStorage.setItem("seniorease:token", "token");
    let resolveProfile: (response: Response) => void = () => undefined;
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(new Promise<Response>((resolve) => (resolveProfile = resolve)))
      .mockImplementation(async () => profileResponse());
    vi.stubGlobal("fetch", fetchMock);

    renderProvider();
    await act(async () => screen.getByRole("button").click());
    await act(async () => resolveProfile(profileResponse()));

    expect(screen.getByRole("button").textContent).toBe("small");
  });
});
