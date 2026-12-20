import "@platform-all-the-things/foundation-ui/styles.css";
import { applyTheme } from "@platform-all-the-things/foundation-ui";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { loadRuntimeConfig } from "./config";
import "./styles.css";

async function bootstrap() {
  const rootEl = document.getElementById("root");
  if (!rootEl) return;

  const defaultMock = import.meta.env.VITE_DEFAULT_MOCK === "true";
  const config = await loadRuntimeConfig(fetch, {
    search: window.location.search,
    defaultMock,
  });

  applyTheme(config.theme);

  createRoot(rootEl).render(
    <StrictMode>
      <App initialConfig={config} />
    </StrictMode>,
  );
}

void bootstrap();
