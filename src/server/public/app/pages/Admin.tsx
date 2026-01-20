import { useUser } from "@react-app/store/authStore";

/**
 * Admin page component
 * Only accessible to admin users
 * TODO: Implement admin features
 */
function Admin() {
  const user = useUser();

  if (!user) {
    return null;
  }

  return (
    <main style={{ padding: "2rem" }}>
      <h1>Admin Dashboard</h1>
      <p>Welcome, {user.username}!</p>
      <p>Admin features coming soon...</p>

      <nav style={{ marginTop: "2rem" }}>
        <a
          href="/game"
          style={{
            padding: "0.5rem 1rem",
            background: "#666",
            color: "white",
            textDecoration: "none",
            borderRadius: "4px",
            display: "inline-block",
          }}
        >
          ← Back to Game
        </a>
      </nav>
    </main>
  );
}

export default Admin;
