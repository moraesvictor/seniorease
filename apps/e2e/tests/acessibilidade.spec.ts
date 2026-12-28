import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { addOtherTime, button } from "./support/screens";
import { expect, test } from "./support/test";
import { settled, type Session, type World } from "./support/world";

const SMALL = { width: 320, height: 640 };
const FAMILY_SCREENS = [
  "/family",
  "/family/medications",
  "/family/activities",
  "/family/network",
  "/family/history",
  "/family/days",
  "/family/time-zone",
  "/family/device",
  "/family/person",
  "/family/new-person",
  "/family/join",
  "/dashboard",
  "/profile",
];

async function problems(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  return violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target).join(" | ")}`);
}

function layout(page: Page) {
  return page.evaluate(() => {
    const visible = [...document.querySelectorAll<HTMLElement>("button, input:not([type=checkbox]), .se-button, main a")]
      .map((element) => ({ name: element.textContent || element.id, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0);
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      cut: [...document.querySelectorAll<HTMLElement>(".se-button")]
        .filter((element) => element.scrollWidth > element.clientWidth)
        .map((element) => element.textContent),
      small: visible.filter(({ box }) => box.height < 47.5).map(({ name, box }) => `${name}: ${box.height}`),
    };
  });
}

async function check(page: Page, path: string, large: boolean) {
  await expect(page.locator("html")).toHaveAttribute("data-contrast", large ? "maximum" : "normal");
  await settled(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  expect.soft(await problems(page), `axe em ${path}`).toEqual([]);
  expect.soft(await layout(page), `tamanhos em ${path}`).toEqual({ overflow: 0, cut: [], small: [] });
}

async function enlarge(session: Session) {
  const { accessibilitySettings } = await session.ok<{ accessibilitySettings: object }>("GET", "/profile");
  await session.ok("PATCH", "/profile/settings", {
    ...accessibilitySettings,
    fontScale: "extra-large",
    contrastLevel: "maximum",
    spacingScale: "spacious",
  });
}

async function busyFamily(world: World, medication = "Losartana potássica 50 mg") {
  const { ana, lucia } = await world.family("Maria Aparecida dos Santos");
  await (await world.account("Bianca Cavalcanti")).join(ana, lucia);
  await lucia.medication({ name: medication, times: ["08:00", "10:00", "20:00"] });
  await lucia.activity("Fisioterapia", ["Separar a roupa", "Fazer os exercícios"]);
  const phone = await lucia.phone();
  await phone.dose("snooze", lucia, (await ana.day(lucia)).doses[0]!);
  return { ana, phone };
}

const looks = [
  { name: "no visual padrão", viewport: undefined, large: false },
  { name: "em 320 px com letra muito grande e contraste máximo", viewport: SMALL, large: true },
];

for (const { name, viewport, large } of looks) {
  test.describe(name, () => {
    test("telas de entrada", async ({ world }) => {
      const page = await world.open(null, { viewport });
      if (large) {
        await page.evaluate(() =>
          localStorage.setItem(
            "seniorease:accessibility-settings",
            JSON.stringify({ fontScale: "extra-large", contrastLevel: "maximum", spacingScale: "spacious", interfaceMode: "basic" }),
          ),
        );
      }
      for (const path of ["/", "/login", "/register", "/pair", "/install"]) {
        await page.goto(path);
        await check(page, path, large);
      }
    });

    for (const half of [0, 1]) {
      test(`telas da família, parte ${half + 1}`, async ({ world }) => {
        const { ana } = await busyFamily(world);
        if (large) await enlarge(ana);
        const page = await world.open(ana, { viewport });
        for (const path of FAMILY_SCREENS.filter((_, index) => index % 2 === half)) {
          await page.goto(path);
          await check(page, path, large);
        }
      });
    }

    test("telas do celular da pessoa", async ({ world }) => {
      const { phone } = await busyFamily(world);
      if (large) await enlarge(phone);
      const page = await world.open(phone, { viewport });
      await expect(button(page, "Já tomei o das 8h")).toBeVisible();
      await check(page, "/today", large);
      await button(page, "Já tomei o das 8h").click();
      await expect(page.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
      await check(page, "/today confirmado", large);
      await page.goto("/dashboard");
      await check(page, "/dashboard", large);
    });

    test("formulário, código e janela de confirmação", async ({ world }) => {
      const { ana } = await busyFamily(world);
      if (large) await enlarge(ana);
      const page = await world.open(ana, { viewport, path: "/family/medications" });
      await button(page, /^Remover/).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await check(page, "janela de confirmação", large);
      await page.keyboard.press("Escape");
      await button(page, /^Mudar/).click();
      await button(page, "Escolher dias").click();
      await addOtherTime(page, "12:30");
      await button(page, "Outro horário").click();
      await page.getByLabel("Hora", { exact: true }).fill("23");
      await page.getByLabel("Minutos", { exact: true }).fill("45");
      await check(page, "formulário de remédio", large);
      await page.goto("/family/activities");
      await button(page, "Outro dia").click();
      await page.getByLabel("Dia", { exact: true }).fill("2027-03-12");
      await addOtherTime(page, "22:30");
      await check(page, "formulário de atividade", large);
      await page.goto("/family/time-zone");
      await button(page, "Não, em outro lugar").click();
      await page.getByLabel("Em que cidade, estado ou país?").fill("amazonas");
      await expect(page.getByRole("list", { name: "Lugares encontrados" })).toBeVisible();
      await check(page, "busca de lugares", large);
      await page.goto("/family/device");
      await button(page, /^Desconectar/).click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Desconectar" }).click();
      await button(page, "Criar código").click();
      await expect(page.locator(".fam-code")).toBeVisible();
      await check(page, "código do celular", large);
      await page.goto("/family/person");
      await expect(page.getByRole("link", { name: "Conectar celular", exact: true })).toBeVisible();
      await check(page, "cadastro sem celular", large);
    });
  });
}

test("nome de remédio comprido cabe em 320 px com letra muito grande", async ({ world }) => {
  const { ana, phone } = await busyFamily(world, "Hidroclorotiazida 25 mg");
  await Promise.all([enlarge(ana), enlarge(phone)]);
  const page = await world.open(phone, { viewport: SMALL });
  await button(page, "Já tomei o das 8h").click();
  await expect(page.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
  const confirmed = await layout(page);
  const history = await world.open(ana, { viewport: SMALL, path: "/family/history" });
  await expect(history.getByText(/pediu para lembrar daqui a pouco/)).toBeVisible();
  const events = await layout(history);
  expect([confirmed.overflow, events.overflow]).toEqual([0, 0]);
});
