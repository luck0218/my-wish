import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, createHashRouter, RouterProvider } from "react-router";
import { routes } from "./routes";
import "./styles.css";

const pages = import.meta.env.MODE === "pages";
if (pages && new URLSearchParams(location.search).has("code") && !location.hash) {
  history.replaceState(null, "", `${location.pathname}${location.search}#/admin`);
}
const router = pages ? createHashRouter(routes) : createBrowserRouter(routes);
// The BAZE preview reads the app's pages from here. Keep this line; add pages in routes.tsx.
(window as any).__baze = { ...(window as any).__baze, routes: router.routes };

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
