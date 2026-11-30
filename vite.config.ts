import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');
  const apiPort = Number(env.PORT || process.env.PORT || 3002);
  const clientPort = Number(env.CLIENT_PORT || process.env.CLIENT_PORT || 5174);
  const useHttps = process.env.USE_HTTPS === '1';

  let httpsConfig: { key: Buffer; cert: Buffer } | undefined;
  if (useHttps) {
    const keyPath = path.join(__dirname, 'storage', 'certs', 'server.key');
    const certPath = path.join(__dirname, 'storage', 'certs', 'server.crt');
    if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
      httpsConfig = {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certPath),
      };
    }
  }

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@shared': path.resolve(__dirname, 'src/shared'),
        '@client': path.resolve(__dirname, 'src/client'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: clientPort,
      https: httpsConfig,
      proxy: {
        '/api': {
          target: `http://127.0.0.1:${apiPort}`,
          changeOrigin: true,
        },
        '/storage': {
          target: `http://127.0.0.1:${apiPort}`,
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
    },
  };
});
