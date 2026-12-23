import { NextResponse, type NextRequest } from "next/server";
import { contentPolicy } from "./content-policy";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333";

export function middleware(request: NextRequest) {
  const policy = contentPolicy(btoa(crypto.randomUUID()), API_URL, process.env.NODE_ENV === "development");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = { matcher: "/((?!_next/static|_next/image|favicon.ico).*)" };
