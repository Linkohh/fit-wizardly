import { defineConfig, loadEnv } from "vite";
import type { Connect, PreviewServer, ViteDevServer } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { readFileSync } from "fs";
import { visualizer } from "rollup-plugin-visualizer";
import { VitePWA } from "vite-plugin-pwa";
import tailwindcss from "@tailwindcss/vite";
import { createDevApiRouter } from "./scripts/devApi";

/** Serves the api/ functions, for both `npm run dev` and `npm run preview`. */
const devApiPlugin = (env: Record<string, string>) => {
  const mount = (middlewares: Connect.Server, protocol: 'http' | 'https') => {
    const route = createDevApiRouter(env, protocol);
    middlewares.use(async (req, res, next) => {
      try {
        const handled = await route(req, {
          setHeader: (key, value) => res.setHeader(key, value),
          status(code) {
            res.statusCode = code;
            return this;
          },
          json(body) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(body));
          },
          end(body) {
            res.end(body);
          },
        });
        if (!handled) next();
      } catch (error) {
        next(error);
      }
    });
  };

  return {
    name: 'dev-api-plugin',
    configureServer(server: ViteDevServer) {
      mount(server.middlewares, server.config.server.https ? 'https' : 'http');
    },
    configurePreviewServer(server: PreviewServer) {
      mount(server.middlewares, server.config.preview.https ? 'https' : 'http');
    },
  };
};

const appVersion: string = JSON.parse(
  readFileSync(path.resolve(__dirname, "package.json"), "utf-8")
).version;

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  if (env.CROSSFITOS_API_KEY) process.env.CROSSFITOS_API_KEY ??= env.CROSSFITOS_API_KEY;
  if (env.API_NINJAS_API_KEY && !process.env.API_NINJAS_API_KEY) {
    process.env.API_NINJAS_API_KEY = env.API_NINJAS_API_KEY;
  }

  if (env.EXERCISE_3D_UPSTREAM_URL) {
    process.env.EXERCISE_3D_UPSTREAM_URL ??= env.EXERCISE_3D_UPSTREAM_URL;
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
      devApiPlugin({ ALLOWED_ORIGINS: env.ALLOWED_ORIGINS }),
    tailwindcss(),
    react(),
    visualizer({
      open: false,
      gzipSize: true,
      brotliSize: true,
    }),
    VitePWA({
      // Android previews replace the whole bundle on install. A web cache can outlive the APK.
      disable: env.VITE_ANDROID_PREVIEW_UPDATES === 'true',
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
        // The PostHog SDK (vendor-posthog), Three.js (vendor-three) and the two 3D views
        // that use it load only on demand, so none of them is precached on install.
        // The first entry is workbox's default, kept because setting globIgnores replaces it.
        globIgnores: ['**/node_modules/**/*', '**/vendor-posthog-*.js', '**/Exercise3DViewer-*.js', '**/Anatomy3DCanvas-*.js', '**/vendor-three-*.js'],
        // Exercise data is fetched on demand and cached after the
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
          // The lazy 3D player chunk is not precached; keep it after the first
          // open so a viewed guide still works offline.
          {
            urlPattern: ({ url }) => /\/assets\/Exercise3DViewer-[^/]*\.js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'exercise-3d-player',
              expiration: { maxEntries: 2 },
              cacheableResponse: { statuses: [200] },
            },
          },
          // The 3D muscle map and Three.js, and the two body models, kept after the
          // first visit. The model file names are versioned.
          {
            urlPattern: ({ url }) => /\/assets\/(Anatomy3DCanvas|vendor-three)-[^/]*\.js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'anatomy-3d-view',
              expiration: { maxEntries: 4 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: ({ url }) => /^\/models\/anatomy-[^/]*\.glb$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'anatomy-3d-models',
              expiration: { maxEntries: 4 },
              cacheableResponse: { statuses: [200] },
            },
          },
          // 3D clips, rigs, skins and equipment, through our own /api/exercise-3d
          // proxy (or a custom asset host). The path is versioned, so a cached copy
          // is never out of date.
          {
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/api/exercise-3d/v2-f28f0b3/') ||
              url.pathname.startsWith('/v2-f28f0b3/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'exercise-3d-assets',
              expiration: { maxEntries: 80, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
          // Font files are hashed, emitted separately (see assetsInlineLimit) and
          // only the subsets a page uses are fetched, so cache them on first use.
          {
            urlPattern: ({ url }) => /\.woff2?$/i.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'fonts',
              expiration: { maxEntries: 40 },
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
        orientation: 'any',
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
      // Keep font files as real files. Inlined data: fonts are blocked by the
      // site's `font-src 'self'` Content-Security-Policy, so text fell back to system fonts.
      assetsInlineLimit: (filePath) => (/\.(woff2?|ttf|otf)$/i.test(filePath) ? false : undefined),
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
            // Shared by the two lazy 3D views; named so the service worker can skip it.
            if (id.includes("/node_modules/three/")) {
              return "vendor-three";
            }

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

            // Core React ecosystem (Critical). Radix is excluded: @radix-ui/utils
            // has a dist/react/ folder, and splitting it from the rest of Radix
            // makes vendor-react and vendor-ui import each other (blank page).
            if (
              !id.includes("@radix-ui") &&
              (id.includes("react-router") ||
                id.includes("/react/") ||
                id.includes("/react-dom/"))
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
