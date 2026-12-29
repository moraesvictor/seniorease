import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/Button";

const PHONES = ["Android", "iPhone"] as const;

export type PhoneKind = (typeof PHONES)[number];

interface PhoneStepsProps {
  name: string;
  code: string;
  kind: PhoneKind;
  onChoose: (kind: PhoneKind) => void;
}

function QrCode({ path, title }: { path: string; title: string }) {
  return (
    <div className="fam-qr">
      <QRCodeSVG value={`${window.location.origin}${path}`} title={title} level="M" marginSize={4} size={240} />
    </div>
  );
}

function AndroidSteps({ name, code }: Pick<PhoneStepsProps, "name" | "code">) {
  return (
    <>
      <h3>Aponte a câmera</h3>
      <p>Aponte a câmera do celular de {name} para este QR code. Ele abre a tela com o código.</p>
      <QrCode path={`/pair#${code}`} title={`QR code que leva ao código ${code}`} />
      <h3>Ou digite o código</h3>
      <ol className="fam-steps">
        <li>
          No celular de {name}, abra o Chrome e digite este endereço:{" "}
          <strong className="fam-address">{window.location.host}</strong>
        </li>
        <li>Toque em &quot;Idoso&quot;.</li>
        <li>Digite o código acima.</li>
      </ol>
      <p>Quer o ícone na tela inicial? Depois de conectar, toque em &quot;Ajustes&quot;.</p>
      <h3>Se o celular tem o aplicativo com alarme</h3>
      <p>Abra o aplicativo, toque em &quot;Idoso&quot; e digite o código nele. O QR code abre no navegador, que não toca alarme.</p>
    </>
  );
}

function IphoneSteps({ name }: Pick<PhoneStepsProps, "name">) {
  return (
    <>
      <h3>Instale antes de digitar o código</h3>
      <ol className="fam-steps">
        <li>
          No iPhone de {name}, abra o Safari e digite este endereço:{" "}
          <strong className="fam-address">{window.location.host}/install</strong>
        </li>
        <li>Siga os passos da tela para instalar.</li>
        <li>Abra o SeniorEase pelo ícone novo.</li>
        <li>Toque em &quot;Idoso&quot; e digite o código acima.</li>
      </ol>
      <h3>Para não digitar o endereço</h3>
      <p>Aponte a câmera do iPhone para este QR code. Ele serve só para instalar e não conecta o celular.</p>
      <QrCode path="/install" title="QR code que abre a tela de instalar" />
    </>
  );
}

export function PhoneSteps({ name, code, kind, onChoose }: PhoneStepsProps) {
  return (
    <>
      <h3 id="phone-kind-heading">O celular de {name} é:</h3>
      <div role="group" aria-labelledby="phone-kind-heading" className="se-options">
        {PHONES.map((option) => (
          <Button key={option} pressed={option === kind} onClick={() => onChoose(option)}>
            {option}
          </Button>
        ))}
      </div>
      {kind === "Android" ? <AndroidSteps name={name} code={code} /> : <IphoneSteps name={name} />}
    </>
  );
}
