import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { SignOut } from "./login/SignOut";
import "./engine/look/look.css";
import "./login/login.css";

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root");
createRoot(root).render(
  <StrictMode>
    <App />
    <SignOut />
  </StrictMode>,
);
