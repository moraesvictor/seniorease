import { test as base } from "@playwright/test";
import { World } from "./world";

interface Fixtures {
  startAt: string;
  world: World;
}

export const WEDNESDAY_10H05 = "2027-03-10T10:05:00-03:00";

export const test = base.extend<Fixtures>({
  startAt: [WEDNESDAY_10H05, { option: true }],
  world: async ({ browser, startAt }, use) => {
    const world = new World(browser, startAt);
    await use(world);
    await world.close();
  },
});

export { expect } from "@playwright/test";
