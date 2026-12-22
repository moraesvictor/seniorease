"use client";

import Link from "next/link";
import { forgetUnlinkedDevice } from "@/modules/care/session";

export function BackToStart() {
  return (
    <Link href="/" className="pe-back" onClick={forgetUnlinkedDevice}>
      Voltar ao início
    </Link>
  );
}
