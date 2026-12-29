import type { AlarmProblem } from "../modules/medication-alarm";

export interface AlarmCheck {
  problem: AlarmProblem;
  title: string;
  good: string;
  help: string;
  action: string;
}

export const ALARM_CHECKS: AlarmCheck[] = [
  {
    problem: "notifications",
    title: "Avisos do SeniorEase",
    good: "Permitidos",
    help: "Toque no botão e permita os avisos.",
    action: "Permitir avisos",
  },
  {
    problem: "volume",
    title: "Som do alarme",
    good: "Volume bom",
    help: "O som do alarme está baixo ou bloqueado. Aumente o volume de Alarme.",
    action: "Aumentar o som",
  },
  {
    problem: "battery",
    title: "Funcionar com a tela apagada",
    good: "Permitido",
    help: "Toque no botão e escolha Permitir.",
    action: "Permitir",
  },
  {
    problem: "fullScreen",
    title: "Aparecer com o celular bloqueado",
    good: "Permitido",
    help: "Toque no botão e ligue a chave do SeniorEase.",
    action: "Abrir esse ajuste",
  },
  {
    problem: "exact",
    title: "Tocar na hora certa",
    good: "Permitido",
    help: "Toque no botão e ligue a chave de alarmes.",
    action: "Abrir esse ajuste",
  },
];

export interface BrandTip {
  text: string;
  action: string;
}

export function brandTip(manufacturer: string): BrandTip | null {
  if (/xiaomi|redmi|poco/.test(manufacturer)) {
    return {
      text: "Neste celular, ligue o SeniorEase na lista de início automático. Sem isso, o alarme pode não tocar.",
      action: "Abrir início automático",
    };
  }
  if (/samsung|motorola|lenovo|huawei|honor|oppo|realme|vivo|oneplus|infinix|tecno/.test(manufacturer)) {
    return {
      text: "Neste celular, abra Bateria e escolha Sem restrição. Assim ele não fecha o SeniorEase.",
      action: "Abrir ajustes do SeniorEase",
    };
  }
  return null;
}
