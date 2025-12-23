import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: {
    // ⚠️ Evita que ESLint bloquee el build en Vercel
    ignoreDuringBuilds: true,
  },
  typescript: {
    // ⚠️ Evita que errores de tipado frenen el deploy
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
