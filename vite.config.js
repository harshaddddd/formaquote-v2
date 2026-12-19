// vite.config.js
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function readJsonBody(req, maxBytes = 12 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function localApiProxyPlugin(mode) {
  const initialShellKey = process.env.GEMINI_API_KEY || '';
  return {
    name: 'formaquote-local-api-proxy',
    configureServer(server) {
      server.middlewares.use('/api/ai', async (req, res) => {
        // Reload .env / .env.local dynamically so newly added keys work without a server restart.
        const env = loadEnv(mode, process.cwd(), '');
        const resolvedKey = env.GEMINI_API_KEY || initialShellKey;
        if (resolvedKey) process.env.GEMINI_API_KEY = resolvedKey;
        else delete process.env.GEMINI_API_KEY;

        const apiRes = {
          status(code) {
            res.statusCode = code;
            return this;
          },
          json(data) {
            if (!res.headersSent) {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
            }
            res.end(JSON.stringify(data));
          },
        };

        try {
          req.body = req.method === 'POST' ? await readJsonBody(req) : {};
          const handlerUrl = `${pathToFileURL(path.resolve(process.cwd(), 'api/ai.js')).href}?t=${Date.now()}`;
          const { default: handler } = await import(handlerUrl);
          await handler(req, apiRes);
        } catch (err) {
          apiRes.status(400).json({ ok: false, error: err?.message || 'Local AI proxy error' });
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), localApiProxyPlugin(mode)],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          firebase: ['firebase/app', 'firebase/firestore'],
        },
      },
    },
  },
}));
