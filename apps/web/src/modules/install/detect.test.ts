import { describe, expect, it } from "vitest";
import { detectPlace } from "./detect";
import { AGENTS } from "./testing";

const place = (agent: keyof typeof AGENTS, maxTouchPoints = 5) => {
  const { way, device } = detectPlace({ userAgent: AGENTS[agent], maxTouchPoints });
  return `${device} ${way}`;
};

describe("detectPlace", () => {
  it.each([
    ["androidChrome", "Android android-chrome"],
    ["androidSamsung", "Android android-other"],
    ["androidFirefox", "Android android-other"],
    ["androidInstagram", "Android in-app"],
    ["androidWindow", "Android in-app"],
    ["androidTablet", "Android android-chrome"],
    ["iphoneSafari", "iPhone ios-safari"],
    ["iphoneChrome", "iPhone ios-other"],
    ["iphoneWhatsApp", "iPhone in-app"],
    ["iphoneWindow", "iPhone in-app"],
  ] as const)("reconhece %s", (agent, expected) => expect(place(agent)).toBe(expected));

  it("separa o iPad, que se apresenta como Mac, do Mac de verdade", () => {
    expect(place("mac", 5)).toBe("iPad ios-safari");
    expect(place("mac", 0)).toBe("computer computer");
  });

  it("reconhece computador com e sem tela de toque", () => {
    expect(place("windows", 0)).toBe("computer computer");
    expect(place("windows", 10)).toBe("computer computer");
    expect(place("androidTablet", 0)).toBe("computer computer");
  });
});
