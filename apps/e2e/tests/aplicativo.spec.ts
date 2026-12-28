import { PNG } from "pngjs";
import { link } from "./support/screens";
import { expect, test } from "./support/test";
import { settled, WEB_URL } from "./support/world";

interface ManifestIcon {
  src: string;
  sizes: string;
  purpose: string;
}

const TEAL = [19, 90, 91, 255];

async function readImage(path: string) {
  const response = await fetch(new URL(path, WEB_URL));
  expect(response.headers.get("content-type"), path).toBe("image/png");
  return PNG.sync.read(Buffer.from(await response.arrayBuffer()));
}

test("o manifesto descreve o aplicativo e os ícones existem no tamanho certo", async ({ world }) => {
  const page = await world.open(null);
  const address = await page.locator("link[rel=manifest]").getAttribute("href");
  const response = await fetch(new URL(address!, WEB_URL));
  expect(response.headers.get("content-type")).toContain("application/manifest+json");
  const manifest = (await response.json()) as { icons: ManifestIcon[] };
  expect(manifest).toMatchObject({
    id: "/",
    name: "SeniorEase",
    lang: "pt-BR",
    display: "standalone",
    start_url: "/open",
    scope: "/",
    theme_color: "#135a5b",
    background_color: "#faf6ef",
  });
  expect(manifest.icons.map(({ sizes, purpose }) => `${sizes} ${purpose}`).sort()).toEqual([
    "192x192 any",
    "192x192 maskable",
    "512x512 any",
    "512x512 maskable",
  ]);
  for (const { src, sizes, purpose } of manifest.icons) {
    const image = await readImage(src);
    expect(`${image.width}x${image.height}`, src).toBe(sizes);
    expect([...image.data.subarray(0, 4)], src).toEqual(purpose === "maskable" ? TEAL : [0, 0, 0, 0]);
  }

  const appleIcon = await page.locator("link[rel=apple-touch-icon]").getAttribute("href");
  const image = await readImage(appleIcon!);
  expect([image.width, image.height, ...image.data.subarray(0, 4)]).toEqual([180, 180, ...TEAL]);
  await expect(page.locator("meta[name=theme-color]")).toHaveAttribute("content", "#135a5b");
  await expect(page.locator("meta[name=apple-mobile-web-app-title]")).toHaveAttribute("content", "SeniorEase");
  await expect(page.locator("meta[name=viewport]")).toHaveAttribute("content", /viewport-fit=cover/);
});

test("pelo ícone, o celular da pessoa idosa abre em Hoje", async ({ world }) => {
  const { lucia } = await world.family();
  const page = await world.open(await lucia.phone(), { path: "/open" });
  await expect(page).toHaveURL("/today");
  await expect(page.getByRole("heading", { level: 1, name: "Hoje" })).toBeVisible();
});

test("pelo ícone, quem já entrou na conta abre em Família", async ({ world }) => {
  const { ana } = await world.family();
  const page = await world.open(ana, { path: "/open" });
  await expect(page).toHaveURL("/family");
  await expect(page.getByRole("heading", { level: 1, name: "Lúcia" })).toBeVisible();
});

test("pelo ícone, sem ninguém conectado, aparece a primeira tela", async ({ world }) => {
  const page = await world.open(null, { path: "/open" });
  await expect(page).toHaveURL("/");
  await expect(link(page, /Rede de apoio/)).toHaveAttribute("href", "/login");
});

test("pelo navegador, quem já entrou na conta continua escolhendo na primeira tela", async ({ world }) => {
  const { ana } = await world.family();
  const page = await world.open(ana, { path: "/" });
  await expect(link(page, /Rede de apoio/)).toHaveAttribute("href", "/family");
  await expect(page).toHaveURL("/");
});

test("toda tela tem uma saída sem o botão voltar", async ({ world }) => {
  test.slow();
  const { ana, lucia } = await world.family();
  const visits = [
    { session: null, paths: ["/", "/login", "/register", "/pair", "/account-deleted", "/nao-existe"] },
    { session: await lucia.phone(), paths: ["/today", "/dashboard"] },
    {
      session: ana,
      paths: [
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
        "/family/delete-person",
        "/dashboard",
        "/tasks",
        "/profile",
        "/profile/delete",
      ],
    },
  ];
  for (const { session, paths } of visits) {
    const page = await world.open(session, { path: paths[0] });
    for (const path of paths) {
      await page.goto(path);
      await settled(page);
      const exits = await page
        .locator("a:visible")
        .evaluateAll((links) => links.map((item) => new URL((item as HTMLAnchorElement).href).pathname));
      expect(exits.filter((exit) => exit !== path), `saídas de ${path}`).not.toEqual([]);
    }
  }
});

test("a tela cheia respeita o recorte da câmera e a barra de baixo", async ({ world }) => {
  const page = await world.open(null);
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 47, bottom: 34, left: 0, right: 0 } });
  const measure = () =>
    page.evaluate(() => ({
      top: document.querySelector(".se-auth")!.getBoundingClientRect().top,
      padding: getComputedStyle(document.body).padding,
    }));
  await expect.poll(measure).toEqual({ top: 47, padding: "47px 0px 34px" });
});
