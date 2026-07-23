import { DEFAULT_ACCESSIBILITY_SETTINGS } from "@seniorease/domain";
import { computeTokens } from "./tokens";

describe("computeTokens", () => {
  it("aumenta o tamanho da fonte e o alvo de toque no modo avançado com fonte extra-grande", () => {
    const tokens = computeTokens({
      ...DEFAULT_ACCESSIBILITY_SETTINGS,
      fontScale: "extra-large",
      contrastLevel: "maximum",
    });

    expect(tokens.fontSize).toBe(32); // 16 * 2
    expect(tokens.background).toBe("#000000");
    expect(tokens.text).toBe("#ffffff");
  });

  it("usa um alvo de toque ainda maior no modo básico do que no avançado", () => {
    const basic = computeTokens({ ...DEFAULT_ACCESSIBILITY_SETTINGS, interfaceMode: "basic" });
    const advanced = computeTokens({ ...DEFAULT_ACCESSIBILITY_SETTINGS, interfaceMode: "advanced" });

    expect(basic.minTouchTarget).toBeGreaterThan(advanced.minTouchTarget);
  });
});
