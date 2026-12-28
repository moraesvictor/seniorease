import { headers } from "next/headers";
import { CAPTURE_SCRIPT } from "./install-state";

export async function InstallCapture() {
  const policy = (await headers()).get("content-security-policy") ?? "";
  const nonce = /'nonce-([^']+)'/.exec(policy)?.[1];
  return <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: CAPTURE_SCRIPT }} />;
}
