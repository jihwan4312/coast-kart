import type { RouteObject } from "react-router";
import App from "./App";
import Admin from "./pages/Admin";
import Home from "./pages/Home";
import Jump from "./pages/Jump";
import Stairs from "./pages/Stairs";
import StairsLayout from "./pages/StairsLayout";
import StairsMain from "./pages/StairsMain";
import Race from "./pages/Race";

// Every page of the app is listed here, and only here. main.tsx builds the router from this
// array and exposes it as window.__baze.routes so the BAZE preview can list the pages.
// App (src/App.tsx) is the shell around every page; it renders the current page in <Outlet />.
// A page only the owner opens carries handle: { owner: true }: the preview's page list groups it
// apart from the visitor pages. The owner layer is in src/owner/ (src/owner/OWNER.md).
export const routes: RouteObject[] = [
  {
    element: <App />,
    children: [
      { index: true, element: <Race /> },
      { path: "/admin", element: <Admin />, handle: { owner: true } },
      { path: "/reaction", element: <Home /> },
      { path: "/jump", element: <Jump /> },
      { path: "/stairs", element: <StairsLayout />, children: [
        { index: true, element: <Stairs /> },
        { path: "main", element: <StairsMain /> },
      ] },
      { path: "*", element: <Race /> },
    ],
  },
];
