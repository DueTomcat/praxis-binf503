import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: Number(process.env.KUSTOMIZE_WEB_PORT || 5173),
    proxy: { '/api': 'http://127.0.0.1:' + (process.env.KUSTOMIZE_API_PORT || 3000) },
  },
});
