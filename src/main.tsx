import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";
import "./typography.css";
import "./premium-rounded.css";
import "./mobile-apple.css";
import "./b2b-services.css";
const root = document.getElementById("root")!;
const app = (
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
const normPath = (p: string) => p.replace(/\/$/, "") || "/";
const prerenderedRoute = root.getAttribute("data-prerender-route");
const canHydrate =
  root.children.length > 0 &&
  (!prerenderedRoute || normPath(prerenderedRoute) === normPath(window.location.pathname));
if (canHydrate) hydrateRoot(root, app);
else createRoot(root).render(app);
