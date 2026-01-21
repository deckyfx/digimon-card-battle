import { Suspense, Component, type ReactNode } from "react";
import { createBrowserRouter, RouterProvider, Outlet } from "react-router-dom";

import { useAuthData } from "@react-app/hooks/useAuthData";
import { useIsAdmin } from "@react-app/store/authStore";
import Home from "@react-app/pages/Home";
import Admin from "@react-app/pages/Admin";
import CardDatabase from "@react-app/pages/CardDatabase";
import GiveCards from "@react-app/pages/GiveCards";
import PlayerTools from "@react-app/pages/PlayerTools";
import CardInventory from "@react-app/pages/CardInventory";
import ManageDecks from "@react-app/pages/ManageDecks";
import ManagePartners from "@react-app/pages/ManagePartners";
import ViewPartners from "@react-app/pages/ViewPartners";
import Battle, { battleLoader } from "@react-app/pages/Battle";
import BattleLobby from "@react-app/pages/BattleLobby";

/**
 * Application error type with optional auth error flag
 */
export interface AppError extends Error {
  authError?: boolean;
}

/**
 * Error boundary for authentication errors
 */
class AuthErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; error: AppError | null }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error as AppError };
  }

  handleReload = () => {
    // Clear all auth state and reload the page
    window.location.href = "/";
  };

  override render() {
    if (this.state.hasError) {
      const isAuthError = this.state.error?.authError;

      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            height: "100vh",
            gap: "1rem",
            padding: "2rem",
            textAlign: "center",
          }}
        >
          <h1 style={{ color: "#dc3545" }}>
            {isAuthError ? "Authentication Error" : "Something went wrong"}
          </h1>
          <p style={{ maxWidth: "500px" }}>
            {this.state.error?.message ||
              "An unexpected error occurred. Please try again."}
          </p>
          {isAuthError && (
            <p style={{ color: "#6c757d", fontSize: "0.875rem" }}>
              Your session may have expired or the database was reset. Please
              log in again.
            </p>
          )}
          <button
            onClick={this.handleReload}
            style={{
              padding: "0.75rem 1.5rem",
              backgroundColor: "#007bff",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              fontSize: "1rem",
            }}
          >
            Go to Login
          </button>
        </div>
      );
    }

    return this.props.children;
  }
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
    // Redirect non-admin users to home
    window.location.href = "/game";
    return null;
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
 * Using React Router v6.4+ data APIs
 */
const router = createBrowserRouter([
  {
    path: "/",
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <RootLayout />
      </Suspense>
    ),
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
        element: <Battle />,
        loader: battleLoader,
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
  return (
    <AuthErrorBoundary>
      <RouterProvider router={router} />
    </AuthErrorBoundary>
  );
}

export default App;
