/** @type {import('next').NextConfig} */
const nextConfig = {
  // "standalone" gera um bundle mínimo com só o necessário para rodar em
  // produção — é o que o Dockerfile copia para a imagem final.
  output: "standalone",
  reactStrictMode: true,
};

module.exports = nextConfig;
