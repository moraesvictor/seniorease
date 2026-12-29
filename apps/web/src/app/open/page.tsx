"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Brand } from "@/components/ui/Brand";
import { WaitNotice } from "@/components/waiting";
import { startPath } from "@/modules/care/session";

export default function OpenPage() {
  const router = useRouter();

  useEffect(() => router.replace(startPath()), [router]);

  return (
    <main className="se-opening">
      <h1>
        <Brand />
      </h1>
      <WaitNotice label="Abrindo o SeniorEase" />
    </main>
  );
}
