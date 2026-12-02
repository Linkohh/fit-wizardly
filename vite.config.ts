import { defineConfig, loadEnv } from "vite";
import type { ViteDevServer } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { readFileSync } from "fs";
import { visualizer } from "rollup-plugin-visualizer";
import { VitePWA } from "vite-plugin-pwa";
import tailwindcss from "@tailwindcss/vite";
import { handleMotivationQuoteRequest } from "./src/lib/motivation/motivationQuoteEndpoint";
import { handleApiNinjasExerciseSearchRequest } from "./src/lib/services/api/apiNinjasExerciseEndpoint";

const wgerProxyPlugin = () => ({
  name: 'wger-proxy-plugin',
  configureServer(server: ViteDevServer) {
    server.middlewares.use(async (req, res, next) => {
      if (req.url && req.url.startsWith('/api/exercise-search-ninjas')) {
        const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
        await handleApiNinjasExerciseSearchRequest(
          {
            method: req.method,
            query: Object.fromEntries(url.searchParams.entries()),
          },
          {
            setHeader: (key, value) => res.setHeader(key, value),
            status(code) {
              res.statusCode = code;
              return this;
            },
            json(body) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(body));
            },
            end() {
              res.end();
            },
          }
        );
        return;
      }

      if (req.url && req.url.startsWith('/api/motivation-quote')) {
        await handleMotivationQuoteRequest(
          { method: req.method },
          {
            setHeader: (key, value) => res.setHeader(key, value),
            status(code) {
              res.statusCode = code;
              return this;
            },
            json(body) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(body));
            },
            end() {
              res.end();
            },
          }
        );
        return;
      }

      if (req.url && req.url.startsWith('/api/proxy-wger')) {
        try {
          const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
          const targetUrl = urlObj.searchParams.get('url');
          if (!targetUrl) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Missing url parameter' }));
            return;
          }

          const targetUrlParsed = new URL(targetUrl);
          const allowedHosts = ['wger.de', 'www.wger.de'];
          if (targetUrlParsed.protocol !== 'https:' || !allowedHosts.includes(targetUrlParsed.hostname)) {
            res.statusCode = 403;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Forbidden: Host not allowed' }));
            return;
          }

          // redirect: 'error' — the allowlist only checks the initial hostname,
          // so following a 3xx would let the upstream pivot this fetch elsewhere
          const response = await fetch(targetUrl, {
            headers: { 'Accept': 'application/json' },
            redirect: 'error'
          });

          if (!response.ok) {
            res.statusCode = response.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: `Wger API returned HTTP ${response.status}` }));
            return;
          }

          const data = await response.json();
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(data));
        } catch {
          // Same generic body as the production proxy (api/proxy-wger.ts): don't leak upstream error details.
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Upstream request failed' }));
        }
      } else {
        next();
      }
    });
  }
});

const appVersion: string = JSON.parse(
  readFileSync(path.resolve(__dirname, "package.json"), "utf-8")
).version;

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  if (env.API_NINJAS_API_KEY && !process.env.API_NINJAS_API_KEY) {
    process.env.API_NINJAS_API_KEY = env.API_NINJAS_API_KEY;
  }

  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
    },
    server: {
      // Localhost-only by default. `npm run ios:live` passes `--host ::` so LAN
      // devices can connect during Capacitor live reload. Vite's default host
      // check (localhost + direct IPs) stays active to block DNS rebinding.
      host: "localhost",
      // 8080 stays the default (ngrok, ios:live); PORT lets parallel worktrees run side by side.
      port: Number(process.env.PORT) || 8080,
    },
    plugins: [
      wgerProxyPlugin(),
    tailwindcss(),
    react(),
    visualizer({
      open: false,
      gzipSize: true,
      brotliSize: true,
    }),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'app-icon.png',
        'app-icon-192.png',
        'app-icon-512.png',
        'apple-touch-icon.png',
        'favicon.png',
        'brand/logo-header.webp',
        'logo.png',
        'robots.txt',
      ],
      workbox: {
        // The PostHog SDK (vendor-posthog) loads only with VITE_POSTHOG_KEY and
        // analytics consent, so it is never precached on install. The first
        // entry is workbox's default, kept because setting globIgnores replaces it.
        globIgnores: ['**/node_modules/**/*', '**/vendor-posthog-*.js'],
        // Exercise data (~3.3 MB) is fetched on demand and cached after the
        // first online load, instead of being precached on install. The files
        // carry a content hash in their name (scripts/exercise-data-assets.mjs),
        // so a cached copy is never out of date: cache-first, no revalidation.
        // maxEntries keeps the two current files plus a little headroom, so
        // copies of older versions are evicted.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/exercise-data/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'exercise-data',
              expiration: { maxEntries: 4 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
      manifest: {
        name: 'FitWizard',
        short_name: 'FitWizard',
        description: 'Science-based workout plans, built around you.',
        theme_color: '#8B5CF6',
        background_color: '#0a0a0a',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          {
            src: 'app-icon-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'app-icon-512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'app-icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      }
    }),
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
          if (
            id.includes("/src/features/exercise-library/") ||
            id.includes("/src/components/exercises/") ||
            id.includes("/src/lib/exerciseRepository.ts") ||
            id.includes("/src/lib/exercise-utils.ts") ||
            id.includes("/src/lib/suggestExercises.ts")
          ) {
            return "feature-exercises";
          }

          if (id.includes("node_modules")) {
            // Sentry (lazy, consent + DSN gated). First, so "/react/" in
            // @sentry/react paths can't pull it into vendor-react (DEBT-091).
            if (id.includes("/node_modules/@sentry/")) {
              return "vendor-sentry";
            }

            // PostHog (lazy, consent + key gated). Named so the service worker
            // can skip it (globIgnores above) and nothing preloads it.
            if (
              id.includes("/node_modules/posthog-js/") ||
              id.includes("/node_modules/@posthog/")
            ) {
              return "vendor-posthog";
            }

            // Core React ecosystem (Critical)
            if (
              id.includes("react-router") ||
              id.includes("/react/") ||
              id.includes("/react-dom/")
            ) {
              return "vendor-react";
            }

            // UI Libraries (Critical Path - Keep together for coherence)
            if (
              id.includes("@radix-ui") ||
              id.includes("lucide-react") ||
              id.includes("framer-motion") ||
              id.includes("class-variance-authority") ||
              id.includes("clsx") ||
              id.includes("tailwind-merge")
            ) {
              return "vendor-ui";
            }

            // Supabase (Auth - Semi-critical)
            if (id.includes("@supabase")) {
              return "vendor-auth";
            }

            // Charts (Heavy - Lazy Load)
            if (id.includes("recharts")) {
              return "vendor-charts";
            }

            // PDF/Export (Heavy - Lazy Load)
            if (id.includes("jspdf") || id.includes("html2canvas")) {
              return "vendor-pdf";
            }

            // Data & State (Critical-ish)
            if (
              id.includes("@tanstack") ||
              id.includes("zustand") ||
              id.includes("react-hook-form") ||
              id.includes("zod")
            ) {
              return "vendor-data";
            }
          }
          },
        },
      },
      modulePreload: {
        resolveDependencies: (filename, deps, { hostId, hostType }) => {
          // Don't preload heavy/lazy chunks
          return deps.filter((dep) => {
            return (
              !dep.includes("vendor-pdf") &&
              !dep.includes("vendor-charts") &&
              !dep.includes("vendor-auth") &&
              !dep.includes("vendor-sentry") &&
              !dep.includes("vendor-posthog") &&
              !dep.includes("feature-exercises")
            );
          });
        },
      },
    },
  };
});
