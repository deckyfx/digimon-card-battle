import { Suspense } from "react";
import { createBrowserRouter, RouterProvider, Outlet, Navigate } from "react-router-dom";

import { useAuthData } from "@react-app/hooks/useAuthData";
import { useIsAdmin } from "@react-app/store/authStore";
import ErrorPage from "@react-app/components/ErrorPage";
import Home from "@react-app/pages/Home";
import Admin from "@react-app/pages/Admin";
import CardDatabase from "@react-app/pages/CardDatabase";
import GiveCards from "@react-app/pages/GiveCards";
import PlayerTools from "@react-app/pages/PlayerTools";
import CardInventory from "@react-app/pages/CardInventory";
import ManageDecks from "@react-app/pages/ManageDecks";
import ManagePartners from "@react-app/pages/ManagePartners";
import ViewPartners from "@react-app/pages/ViewPartners";
import BattleArena, { battleArenaLoader } from "@react-app/pages/BattleArena";
import BattleLobby from "@react-app/pages/BattleLobby";

/**
 * Application error type with optional auth error flag
 */
export interface AppError extends Error {
  authError?: boolean;
}

/**
 * Root layout component that initializes auth data
 * All routes render through this layout
 */
function RootLayout() {
  // This will suspend until auth data is loaded and populate Zustand store
  useAuthData();

  // Render child routes
  return <Outlet />;
}

/**
 * Admin route guard component
 * Checks if user is admin before rendering admin routes
 */
function AdminGuard() {
  const isAdmin = useIsAdmin();

  if (!isAdmin) {
    // Redirect non-admin users to home using React Router
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

/**
 * Loading fallback component
 */
function LoadingFallback() {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        height: "100vh",
      }}
    >
      <p>Loading user data...</p>
    </div>
  );
}

/**
 * Data router configuration
 * Using React Router v6.4+ data APIs with errorElement
 */
const router = createBrowserRouter([
  {
    path: "/",
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <RootLayout />
      </Suspense>
    ),
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <Home />,
      },
      {
        path: "cards",
        element: <CardInventory />,
      },
      {
        path: "decks",
        element: <ManageDecks />,
      },
      {
        path: "partners",
        element: <ViewPartners />,
      },
      {
        path: "lobby",
        element: <BattleLobby />,
      },
      {
        path: "battle",
        element: <BattleArena />,
        loader: battleArenaLoader,
      },
      // Admin routes with guard
      {
        path: "admin",
        element: <AdminGuard />,
        children: [
          {
            index: true,
            element: <Admin />,
          },
          {
            path: "cards",
            element: <CardDatabase />,
          },
          {
            path: "give-cards",
            element: <GiveCards />,
          },
          {
            path: "player-tools",
            element: <PlayerTools />,
          },
          {
            path: "partners",
            element: <ManagePartners />,
          },
        ],
      },
    ],
  },
], {
  basename: "/game"
});

function App() {
  return <RouterProvider router={router} />;
}

export default App;
