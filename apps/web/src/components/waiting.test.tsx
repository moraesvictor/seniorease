import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Waiting } from "./waiting";

const SLOW = /O servidor pode estar acordando/;
const wait = (milliseconds: number) => act(() => vi.advanceTimersByTime(milliseconds));
const shape = () => document.querySelector("[aria-hidden]");

describe("Waiting", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("não aparece em esperas curtas e avisa o leitor de tela depois", () => {
    render(<Waiting label="Carregando remédios" shape="list" />);
    expect(shape()).toHaveAttribute("data-phase", "quiet");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    wait(299);
    expect(shape()).toHaveAttribute("data-phase", "quiet");
    wait(1);
    expect(shape()).toHaveAttribute("data-phase", "visible");
    expect(screen.getByRole("status")).toHaveTextContent("Carregando remédios");
  });

  it("explica a demora só depois de 5 segundos", () => {
    render(<Waiting label="Carregando remédios" shape="list" />);
    wait(4_999);
    expect(screen.queryByText(SLOW)).toBeNull();
    wait(1);
    expect(screen.getByRole("status")).toHaveTextContent(/pode levar até 1 minuto/);
  });

  it("continua a contagem quando uma espera troca pela outra", () => {
    const { rerender } = render(<Waiting key="a" label="Carregando" shape="day" />);
    wait(4_000);
    rerender(<Waiting key="b" label="Carregando o dia" shape="day" />);
    expect(shape()).toHaveAttribute("data-phase", "visible");
    wait(1_000);
    expect(screen.getByText(SLOW)).toBeInTheDocument();
  });

  it("recomeça a contagem em uma espera nova", () => {
    const { rerender } = render(<Waiting label="Carregando" shape="day" />);
    wait(6_000);
    rerender(<p>pronto</p>);
    rerender(<Waiting label="Carregando" shape="day" />);
    expect(shape()).toHaveAttribute("data-phase", "quiet");
    expect(screen.queryByText(SLOW)).toBeNull();
  });
});
