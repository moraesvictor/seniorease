import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startSession, type Access } from "@/modules/care/session";
import { makeOverview, mockApi } from "@/modules/care/testing";
import AppLayout from "./layout";

const replace = vi.fn();
const router = { replace };
let pathname = "/today";
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => pathname }));

const links = () => screen.queryAllByRole("link").map((link) => link.textContent);

function open(path: string, access: Access | null) {
  pathname = path;
  if (access) startSession("token", access);
  render(<AppLayout>conteúdo</AppLayout>);
}

describe("AppLayout", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    replace.mockReset();
  });

  it("mostra no celular conectado só o nome e Ajustes", async () => {
    mockApi({ "GET /care/me": makeOverview() });
    open("/today", "device");
    expect(await screen.findByText("Lúcia Souza")).toBeInTheDocument();
    expect(links()).toEqual(["Ajustes"]);
    expect(screen.queryByRole("button", { name: "Sair" })).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it("tira o celular conectado das telas da rede de apoio", async () => {
    mockApi({ "GET /care/me": makeOverview() });
    open("/family", "device");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/today"));
    expect(screen.queryByText("conteúdo")).toBeNull();
  });

  it("mostra a navegação da rede de apoio e leva Hoje para Família", async () => {
    mockApi({ "GET /care/me": makeOverview({ access: "account" }) });
    open("/today", "account");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/family"));
    expect(links()).toEqual(["Família", "Ajustes", "Perfil"]);
    expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument();
  });

  it("pede para conectar de novo quando a família removeu o celular", async () => {
    mockApi({ "GET /care/me": new Response("{}", { status: 401 }) });
    open("/today", "device");
    expect(await screen.findByRole("heading", { name: "Este celular precisa ser conectado de novo" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Digitar o código" })).toHaveAttribute("href", "/pair");
    expect(replace).not.toHaveBeenCalled();
    expect(window.localStorage.getItem("seniorease:token")).toBeNull();
  });

  it("leva a conta para o login quando a sessão acabou", async () => {
    mockApi({ "GET /care/me": new Response("{}", { status: 401 }) });
    open("/family", "account");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
  });
});
