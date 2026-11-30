import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';
import solidSvg from 'vite-plugin-solid-svg';
import path from 'node:path';
import { handleImageProxyRequest } from './scripts/image-proxy-handler.mjs';
import { handleMoxfieldProxyRequest } from './scripts/moxfield-proxy-handler.mjs';
import { handleScryfallProxyRequest } from './scripts/scryfall-proxy-handler.mjs';
import { handleMtgplaymatsProxyRequest } from './scripts/mtgplaymats-proxy-handler.mjs';
import { handleMpcfillProxyRequest } from './scripts/mpcfill-proxy-handler.mjs';
import { handleCardBuilderGalleryRequest } from './scripts/mtgcardbuilder-proxy-handler.mjs';
import { bodyForNodeResponse } from './scripts/node-response-body.mjs';

function readRequestBody(req: NodeJS.ReadableStream): Promise<string | undefined> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', chunk => chunks.push(Buffer.from(chunk)));
    req.on('end', () => {
      if (!chunks.length) {
        resolve(undefined);
        return;
      }
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

function proxyDevPlugin() {
  return {
    name: 'proxy-dev',
    enforce: 'pre' as const,
    configureServer(server: { middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void } }) {
      server.middlewares.use(async (req, res, next) => {
        // Image proxy
        if (req.url?.startsWith('/image-proxy')) {
          const requestUrl = new URL(req.url, 'http://localhost');
          const result = await handleImageProxyRequest(requestUrl.searchParams.get('uri'));
          const headers = result.headers ?? { 'Content-Type': 'text/plain; charset=utf-8' };
          res.statusCode = result.status;
          for (const [key, value] of Object.entries(headers)) {
            res.setHeader(key, value);
          }
          res.end(bodyForNodeResponse(result.body));
          return;
        }

        // Moxfield proxy
        if (req.url?.startsWith('/api/moxfield')) {
          const result = await handleMoxfieldProxyRequest(req.url);
          res.statusCode = result.status;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.end(JSON.stringify(result.body));
          return;
        }

        // MTGPlaymats catalog (Shopify products.json)
        if (req.url?.startsWith('/api/mtgplaymats')) {
          const result = await handleMtgplaymatsProxyRequest(req.url);
          res.statusCode = result.status;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.end(JSON.stringify(result.body));
          return;
        }

        // mtgcardbuilder.com gallery search (custom card art)
        if (req.url?.startsWith('/api/card-builder-gallery')) {
          const result = await handleCardBuilderGalleryRequest(req.url);
          res.statusCode = result.status;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.end(JSON.stringify(result.body));
          return;
        }

        // MPC Autofill cardbacks (explore)
        if (req.url?.startsWith('/api/mpcfill')) {
          const result = await handleMpcfillProxyRequest(req.url);
          res.statusCode = result.status;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.end(JSON.stringify(result.body));
          return;
        }

        // Scryfall proxy
        if (req.url?.startsWith('/api/scryfall')) {
          const body =
            req.method !== 'GET' && req.method !== 'HEAD' ? await readRequestBody(req) : undefined;
          const result = await handleScryfallProxyRequest({
            url: req.url,
            method: req.method,
            body,
          });
          res.statusCode = result.status;
          if (result.headers) {
            for (const [key, value] of Object.entries(result.headers)) {
              res.setHeader(key, value);
            }
          } else {
            res.setHeader('Content-Type', result.contentType);
          }
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.end(bodyForNodeResponse(result.body));
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [proxyDevPlugin(), solid(), solidSvg()],
  publicDir: path.resolve(__dirname, './public'),
  resolve: {
    alias: {
      '~': path.resolve(__dirname, './src'),
      '@sentry/solidstart': path.resolve(__dirname, './src/lib/sentry-stub.ts'),
    },
    dedupe: ['yjs'],
  },
  server: {
    port: 3001,
    proxy: {
      '/api/commander-bracket': {
        target: 'https://mtg-assistant.up.railway.app',
        changeOrigin: true,
        rewrite: () => '/decks/analyze-complete',
      },
    },
  },
  build: { target: 'esnext' },
});
