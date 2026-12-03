/** @type {import('next').NextConfig} */
const nextConfig = {
  // las fuentes y el logo se leen desde public/ dentro de la función de imágenes
  outputFileTracingIncludes: { "/api/tarjeta": ["./public/**/*"] },
  serverExternalPackages: ["@resvg/resvg-js", "sharp"],
};
export default nextConfig;
