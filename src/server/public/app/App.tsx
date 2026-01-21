import { Suspense, Component, type ReactNode } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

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
 * Routes component that initializes auth data
 * Wrapped in Suspense to handle loading state
 */
function AppRoutes() {
  // This will suspend until auth data is loaded and populate Zustand store
  useAuthData();

  const isAdmin = useIsAdmin();

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/cards" element={<CardInventory />} />
      <Route path="/decks" element={<ManageDecks />} />
      <Route path="/partners" element={<ViewPartners />} />
      {isAdmin && <Route path="/admin" element={<Admin />} />}
      {isAdmin && <Route path="/admin/cards" element={<CardDatabase />} />}
      {isAdmin && <Route path="/admin/give-cards" element={<GiveCards />} />}
      {isAdmin && <Route path="/admin/player-tools" element={<PlayerTools />} />}
      {isAdmin && <Route path="/admin/partners" element={<ManagePartners />} />}
    </Routes>
  );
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

function App() {
  return (
    <BrowserRouter basename="/game">
      <AuthErrorBoundary>
        <Suspense fallback={<LoadingFallback />}>
          <AppRoutes />
        </Suspense>
      </AuthErrorBoundary>
    </BrowserRouter>
  );
}

export default App;
