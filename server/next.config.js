/** @type {import('next').NextConfig} */
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const nextConfig = {
  serverExternalPackages: ["mysql2"],
  outputFileTracingRoot: path.join(__dirname, ".."),
  async rewrites() {
    return [
      {
        source: '/uploads/:path*',
        destination: '/api/uploads/:path*',
      },
      {
        source: '/pcloud/:path*',
        destination: '/api/pcloud/:path*',
      },
      {
        source: '/auth/:path*',
        destination: '/api/auth/:path*',
      },
      {
        source: '/users/:path*',
        destination: '/api/users/:path*',
      },
      {
        source: '/admin/:path*',
        destination: '/api/admin/:path*',
      },
      {
        source: '/movies/:path*',
        destination: '/api/movies/:path*',
      },
      {
        source: '/notifications/:path*',
        destination: '/api/notifications/:path*',
      },
      {
        source: '/categories',
        destination: '/api/categories',
      },
      {
        source: '/resolve-url',
        destination: '/api/resolve-url',
      },
      {
        source: '/media-proxy',
        destination: '/api/media-proxy',
      },
      {
        source: '/api/thumbnails/:path*',
        destination: '/api/thumbnails/:path*',
      },
    ];
  },
};

export default nextConfig;
