const { randomUUID } = require("node:crypto");

process.env.NEXT_PUBLIC_APP_VERSION ??= randomUUID();

/** @type {import('next').NextConfig} */
const nextConfig = {
  // "standalone" gera um bundle mínimo com só o necessário para rodar em
  // produção — é o que o Dockerfile copia para a imagem final.
  output: "standalone",
  generateBuildId: () => process.env.NEXT_PUBLIC_APP_VERSION,
  reactStrictMode: true,
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(), payment=(), usb=()" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
      ],
    },
    {
      source: "/:file(sw.js|offline.html|offline.js)",
      headers: [{ key: "Cache-Control", value: "no-cache" }],
    },
  ],
};

module.exports = nextConfig;
