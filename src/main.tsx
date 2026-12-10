import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/global.css";
import App from "./App";
import { getState } from "./store/store";
import { applyTheme } from "./theme/themes";
import { registerServiceWorker } from "./lib/sw";
import { startSync } from "./sync/sync";

applyTheme(getState().settings.theme);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerServiceWorker();
startSync();
