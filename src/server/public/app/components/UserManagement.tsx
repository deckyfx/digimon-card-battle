import { useState, useEffect } from "react";
import type { User } from "@react-app/types/api";

/**
 * User management component for admin panel
 * Allows CRUD operations on users
 */
function UserManagement() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({ username: "", isAdmin: false });

  // Fetch users on mount
  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/users", { credentials: "include" });
      const data = await response.json();

      if (data.success) {
        setUsers(data.data);
        setError(null);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError("Failed to fetch users");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (user: User) => {
    setEditingId(user.id);
    setEditForm({ username: user.username, isAdmin: user.isAdmin });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditForm({ username: "", isAdmin: false });
  };

  const handleUpdate = async (id: number) => {
    try {
      const response = await fetch(`/api/users/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(editForm),
      });
      const data = await response.json();

      if (data.success) {
        await fetchUsers();
        setEditingId(null);
        setEditForm({ username: "", isAdmin: false });
      } else {
        alert(data.message);
      }
    } catch (err) {
      alert("Failed to update user");
    }
  };

  const handleDelete = async (id: number, username: string) => {
    if (!confirm(`Are you sure you want to delete user "${username}"?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/users/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await response.json();

      if (data.success) {
        await fetchUsers();
      } else {
        alert(data.message);
      }
    } catch (err) {
      alert("Failed to delete user");
    }
  };

  if (loading) {
    return <p>Loading users...</p>;
  }

  if (error) {
    return <p style={{ color: "red" }}>Error: {error}</p>;
  }

  return (
    <div>
      <h2>User Management</h2>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ borderBottom: "2px solid #333" }}>
            <th style={{ padding: "0.5rem", textAlign: "left" }}>ID</th>
            <th style={{ padding: "0.5rem", textAlign: "left" }}>Username</th>
            <th style={{ padding: "0.5rem", textAlign: "left" }}>Admin</th>
            <th style={{ padding: "0.5rem", textAlign: "left" }}>Created</th>
            <th style={{ padding: "0.5rem", textAlign: "left" }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id} style={{ borderBottom: "1px solid #ddd" }}>
              <td style={{ padding: "0.5rem" }}>{user.id}</td>
              <td style={{ padding: "0.5rem" }}>
                {editingId === user.id ? (
                  <input
                    type="text"
                    value={editForm.username}
                    onChange={(e) =>
                      setEditForm({ ...editForm, username: e.target.value })
                    }
                    style={{ padding: "0.25rem" }}
                  />
                ) : (
                  user.username
                )}
              </td>
              <td style={{ padding: "0.5rem" }}>
                {editingId === user.id ? (
                  <input
                    type="checkbox"
                    checked={editForm.isAdmin}
                    onChange={(e) =>
                      setEditForm({ ...editForm, isAdmin: e.target.checked })
                    }
                  />
                ) : user.isAdmin ? (
                  "Yes"
                ) : (
                  "No"
                )}
              </td>
              <td style={{ padding: "0.5rem" }}>
                {new Date(user.createdAt).toLocaleDateString()}
              </td>
              <td style={{ padding: "0.5rem", display: "flex", gap: "0.5rem" }}>
                {editingId === user.id ? (
                  <>
                    <button onClick={() => handleUpdate(user.id)}>Save</button>
                    <button onClick={handleCancelEdit}>Cancel</button>
                  </>
                ) : (
                  <>
                    <button onClick={() => handleEdit(user)}>Edit</button>
                    <button
                      onClick={() => handleDelete(user.id, user.username)}
                      style={{ background: "#f44336", color: "white" }}
                    >
                      Delete
                    </button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default UserManagement;
