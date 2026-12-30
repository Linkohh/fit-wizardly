import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import { HydrationGate } from "./components/HydrationGate";
import "./styles/fonts.css";
import "./index.css";
import "./lib/i18n"; // Initialize i18n
import { initFoldableRuntime } from "./lib/foldable/initFoldableRuntime";
import { followReduceTransparency } from "./lib/reduceTransparency";
import { startInstallPromptCapture } from "./lib/install-prompt-capture";
import { initMonitoring } from "./lib/monitoring";
import { markPlatform } from "./lib/platform";
import { initWindowSync } from "./lib/initWindowSync";

// Catch the browser's install offer before React mounts; it fires once per load.
startInstallPromptCapture();

function applyInitialTheme() {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const storage = window.localStorage.getItem("fitwizard-theme") || window.localStorage.getItem("theme-storage");
    if (storage) {
      const theme = JSON.parse(storage).state?.mode;
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const isDark = theme === "dark" || (theme === "system" && prefersDark);
      document.documentElement.classList.toggle("dark", Boolean(isDark));
      return;
    }
  } catch {
    // Fall back to the system theme when storage is unavailable or malformed.
  }

  document.documentElement.classList.toggle(
    "dark",
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

function registerAppServiceWorker() {
  const updateServiceWorker = registerSW({
    immediate: true,
    onNeedRefresh() {
      void updateServiceWorker(true);
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) {
        return;
      }

      const refreshRegistration = () => {
        if (document.visibilityState === "visible") {
          void registration.update();
        }
      };

      window.addEventListener("focus", refreshRegistration);
      window.addEventListener("pageshow", refreshRegistration);
      document.addEventListener("visibilitychange", refreshRegistration);
    },
  });
}

if (import.meta.env.PROD) {
  registerAppServiceWorker();
}

applyInitialTheme();
markPlatform();
initWindowSync();

// Crash reporting: no-op without VITE_SENTRY_DSN and consent; the SDK loads lazily.
initMonitoring();

// Not awaited: the native splash screen covers the first fold reading.
void initFoldableRuntime();
void followReduceTransparency();

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <HydrationGate>
      <App />
    </HydrationGate>
  </BrowserRouter>
);
