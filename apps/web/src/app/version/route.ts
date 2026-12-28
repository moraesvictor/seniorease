import { APP_VERSION } from "@/modules/updates/version";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ version: APP_VERSION }, { headers: { "Cache-Control": "no-store" } });
}
