"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { hasToken, readAccess } from "@/modules/care/session";
import { InstallInvite } from "@/modules/install/install-invite";

export default function FirstPage() {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const [networkHref, setNetworkHref] = useState("/login");

  useEffect(() => {
    if (readAccess() === "device") router.replace("/today");
    else if (hasToken()) setNetworkHref("/family");
  }, [router]);

  return (
    <AuthShell>
      <h1 ref={heading} tabIndex={-1} className="pe-focus">
        No celular de quem está sendo instalado o SeniorEase?
      </h1>
      <div className="pe-wide">
        <Link prefetch href={networkHref} className="pe-choice">
          <strong>Rede de apoio</strong>
          <span>Vou cadastrar e acompanhar a rotina de alguém.</span>
        </Link>
        <Link prefetch href="/pair" className="pe-choice">
          <strong>Idoso</strong>
          <span>Este celular vai mostrar o que tomar e fazer.</span>
        </Link>
      </div>
      <InstallInvite onDismiss={() => heading.current?.focus()} />
    </AuthShell>
  );
}
