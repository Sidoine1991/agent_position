import { createBrowserRouter } from "react-router";
import { MainLayout } from "./components/layout/MainLayout";
import { Dashboard } from "./pages/Dashboard";
import { MapView } from "./pages/MapView";
import { CheckIns } from "./pages/CheckIns";
import { Planning } from "./pages/Planning";
import { Agents } from "./pages/Agents";
import { Settings } from "./pages/Settings";
import { Login } from "./pages/Login";
import { NotFound } from "./pages/NotFound";

export const router = createBrowserRouter([
  {
    path: "/login",
    Component: Login,
  },
  {
    path: "/",
    Component: MainLayout,
    children: [
      { index: true, Component: Dashboard },
      { path: "map", Component: MapView },
      { path: "check-ins", Component: CheckIns },
      { path: "planning", Component: Planning },
      { path: "agents", Component: Agents },
      { path: "settings", Component: Settings },
      { path: "*", Component: NotFound },
    ],
  },
]);
