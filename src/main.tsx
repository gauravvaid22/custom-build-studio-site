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
if (root.children.length) hydrateRoot(root, app);
else createRoot(root).render(app);
