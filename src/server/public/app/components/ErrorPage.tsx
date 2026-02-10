import { useRouteError, isRouteErrorResponse } from "react-router-dom";
import { useEffect } from "react";
import { invalidateAuthData } from "@react-app/hooks/useAuthData";
import type { AppError } from "@react-app/App";

/**
 * Error page component for React Router errorElement
 * Displays user-friendly error messages for different error types
 */
export default function ErrorPage() {
  const error = useRouteError() as AppError | Error;

  // Check if this is an authentication error
  const isAuthError = "authError" in error && error.authError === true;

  // Clear auth cache on mount for auth errors
  useEffect(() => {
    // Invalidate auth cache to prevent stale data on redirect
    if (isAuthError) {
      invalidateAuthData();
    }
  }, [isAuthError]);

  // Get error message
  let errorMessage = "An unexpected error occurred. Please try again.";
  let errorTitle = "Something went wrong";

  if (isRouteErrorResponse(error)) {
    // React Router error response (404, etc.)
    errorTitle = `Error ${error.status}`;
    errorMessage = error.statusText || error.data?.message || errorMessage;
  } else if (isAuthError) {
    // Authentication error
    errorTitle = "Authentication Error";
    errorMessage = error.message || "Please sign in to continue";
  } else if (error instanceof Error) {
    // Regular JavaScript error
    errorMessage = error.message;
  }

  const handleReload = () => {
    // Redirect to root - Elysia will handle auth redirect
    // Note: Must use window.location because we're navigating from /game to /
    // and Elysia will redirect to /u/signin (different React app)
    window.location.href = "/";
  };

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
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <h1 style={{ color: "#dc3545", fontSize: "2rem", margin: 0 }}>
        {errorTitle}
      </h1>
      <p style={{ maxWidth: "500px", fontSize: "1rem", color: "#333" }}>
        {errorMessage}
      </p>
      {isAuthError && (
        <p style={{ color: "#6c757d", fontSize: "0.875rem", maxWidth: "500px" }}>
          Your session may have expired or you need to sign in. Please log in to continue.
        </p>
      )}
      <button
        onClick={handleReload}
        style={{
          padding: "0.75rem 1.5rem",
          backgroundColor: "#007bff",
          color: "white",
          border: "none",
          borderRadius: "4px",
          cursor: "pointer",
          fontSize: "1rem",
          fontWeight: 500,
        }}
        onMouseOver={(e) => {
          e.currentTarget.style.backgroundColor = "#0056b3";
        }}
        onMouseOut={(e) => {
          e.currentTarget.style.backgroundColor = "#007bff";
        }}
      >
        Return To Home
      </button>

      {/* Show stack trace in development */}
      {import.meta.env.DEV && error instanceof Error && error.stack && (
        <details style={{ marginTop: "2rem", maxWidth: "800px", width: "100%" }}>
          <summary style={{ cursor: "pointer", color: "#6c757d", fontSize: "0.875rem" }}>
            Show error details (development only)
          </summary>
          <pre
            style={{
              marginTop: "1rem",
              padding: "1rem",
              backgroundColor: "#f8f9fa",
              borderRadius: "4px",
              textAlign: "left",
              fontSize: "0.75rem",
              overflow: "auto",
              maxHeight: "300px",
            }}
          >
            {error.stack}
          </pre>
        </details>
      )}
    </div>
  );
}
