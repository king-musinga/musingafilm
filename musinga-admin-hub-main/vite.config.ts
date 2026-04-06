import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8082,
    proxy: {
      '/uploads': {
        target: 'http://localhost:4001',
        changeOrigin: true,
        secure: false,
      },
      '/notifications': {
        target: 'http://localhost:4001',
        changeOrigin: true,
        secure: false,
      },
      '/auth': {
        target: 'http://localhost:4001',
        changeOrigin: true,
        secure: false,
      },
      '/admin': {
        target: 'http://localhost:4001',
        changeOrigin: true,
        secure: false,
        bypass: (req) => {
          const accept = req.headers?.accept || '';
          if (typeof accept === 'string' && accept.includes('text/html')) {
            return '/index.html';
          }
          return null;
        },
      }
    }
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
