import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/global.css";
import { applyTheme } from "./theme/themes";
import { Gallery } from "./dev/Gallery";
import { CORE } from "./data/exercises/core";
import { CONDITIONING } from "./data/exercises/conditioning";
import { MOBILITY } from "./data/exercises/mobility";

applyTheme("crimson");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <div className="app">
      <div className="app-bg" />
      <Gallery items={[...CORE, ...CONDITIONING, ...MOBILITY].map((e) => ({ name: e.name, anim: e.anim, primary: e.primary, secondary: e.secondary }))} />
    </div>
  </StrictMode>,
);
