import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./App.js";

const isTrailerStudio =
  import.meta.env.VITE_ENABLE_DEBUG_TOOLS === "true" &&
  new URLSearchParams(window.location.search).get("trailerStudio") === "1";

const TrailerStudioStage = isTrailerStudio
  ? lazy(() => import("./debug/TrailerStudioStage.js"))
  : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {TrailerStudioStage ? (
      <Suspense fallback={null}>
        <TrailerStudioStage />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
