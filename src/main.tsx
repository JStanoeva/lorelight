import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./index.css";
import App from "./app/App.tsx";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error('index.html has no element with the id "root".');
}

createRoot(rootElement).render(
  <StrictMode>
    {/* useTransitions={false}: logout needs Home on screen before the session is cleared,
        or AuthGuard would send the user to /login. */}
    <BrowserRouter useTransitions={false}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
