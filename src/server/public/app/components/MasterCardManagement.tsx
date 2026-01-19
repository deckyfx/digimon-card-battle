import { useState, useEffect } from "react";
import type { MasterCard } from "@react-app/types/api";

/**
 * Master Card Management Component
 * Admin interface for CRUD operations on master cards (game card templates)
 */
export function MasterCardManagement() {
  const [cards, setCards] = useState<MasterCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingNumber, setEditingNumber] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    type: "",
    level: "",
    specialty: "",
    hp: 0,
    dpr: 0,
    dpb: 0,
  });
  const [createMode, setCreateMode] = useState(false);
  const [createForm, setCreateForm] = useState({
    number: "",
    name: "",
    type: "",
    level: "",
    specialty: "",
    hp: 0,
    dpr: 0,
    dpb: 0,
    imgSrc: "",
  });

  useEffect(() => {
    fetchCards();
  }, []);

  const fetchCards = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/master-cards", {
        credentials: "include",
      });
      const data = await response.json();

      if (data.success) {
        setCards(data.data);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch cards");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (card: MasterCard) => {
    setEditingNumber(card.number);
    setEditForm({
      name: card.name,
      type: card.type,
      level: card.level,
      specialty: card.specialty,
      hp: card.hp,
      dpr: card.dpr,
      dpb: card.dpb,
    });
  };

  const handleCancelEdit = () => {
    setEditingNumber(null);
    setEditForm({
      name: "",
      type: "",
      level: "",
      specialty: "",
      hp: 0,
      dpr: 0,
      dpb: 0,
    });
  };

  const handleSaveEdit = async (number: string) => {
    try {
      const response = await fetch(`/api/master-cards/${number}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(editForm),
      });
      const data = await response.json();

      if (data.success) {
        setCards(
          cards.map((card) =>
            card.number === number ? { ...card, ...editForm } : card,
          ),
        );
        setEditingNumber(null);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update card");
    }
  };

  const handleDelete = async (number: string) => {
    if (
      !confirm(`Are you sure you want to delete card ${number}? This action cannot be undone.`)
    ) {
      return;
    }

    try {
      const response = await fetch(`/api/master-cards/${number}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await response.json();

      if (data.success) {
        setCards(cards.filter((card) => card.number !== number));
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete card");
    }
  };

  const handleCreate = async () => {
    try {
      const response = await fetch("/api/master-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(createForm),
      });
      const data = await response.json();

      if (data.success) {
        setCards([...cards, data.data]);
        setCreateMode(false);
        setCreateForm({
          number: "",
          name: "",
          type: "",
          level: "",
          specialty: "",
          hp: 0,
          dpr: 0,
          dpb: 0,
          imgSrc: "",
        });
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create card");
    }
  };

  if (loading) return <div>Loading master cards...</div>;
  if (error) return <div style={{ color: "red" }}>Error: {error}</div>;

  return (
    <div>
      <div style={{ marginBottom: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2>Master Cards ({cards.length})</h2>
        <button
          onClick={() => setCreateMode(!createMode)}
          style={{
            padding: "0.5rem 1rem",
            backgroundColor: createMode ? "#6c757d" : "#28a745",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
          }}
        >
          {createMode ? "Cancel" : "Create New Card"}
        </button>
      </div>

      {createMode && (
        <div style={{ marginBottom: "1rem", padding: "1rem", border: "1px solid #dee2e6", borderRadius: "4px" }}>
          <h3>Create New Card</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "0.5rem" }}>
            <input
              type="text"
              placeholder="Card Number"
              value={createForm.number}
              onChange={(e) => setCreateForm({ ...createForm, number: e.target.value })}
              style={{ padding: "0.25rem" }}
            />
            <input
              type="text"
              placeholder="Name"
              value={createForm.name}
              onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              style={{ padding: "0.25rem" }}
            />
            <input
              type="text"
              placeholder="Type"
              value={createForm.type}
              onChange={(e) => setCreateForm({ ...createForm, type: e.target.value })}
              style={{ padding: "0.25rem" }}
            />
            <input
              type="text"
              placeholder="Level"
              value={createForm.level}
              onChange={(e) => setCreateForm({ ...createForm, level: e.target.value })}
              style={{ padding: "0.25rem" }}
            />
            <input
              type="text"
              placeholder="Specialty"
              value={createForm.specialty}
              onChange={(e) => setCreateForm({ ...createForm, specialty: e.target.value })}
              style={{ padding: "0.25rem" }}
            />
            <input
              type="number"
              placeholder="HP"
              value={createForm.hp}
              onChange={(e) => setCreateForm({ ...createForm, hp: Number(e.target.value) })}
              style={{ padding: "0.25rem" }}
            />
            <input
              type="number"
              placeholder="DP Red"
              value={createForm.dpr}
              onChange={(e) => setCreateForm({ ...createForm, dpr: Number(e.target.value) })}
              style={{ padding: "0.25rem" }}
            />
            <input
              type="number"
              placeholder="DP Blue"
              value={createForm.dpb}
              onChange={(e) => setCreateForm({ ...createForm, dpb: Number(e.target.value) })}
              style={{ padding: "0.25rem" }}
            />
            <input
              type="text"
              placeholder="Image Source"
              value={createForm.imgSrc}
              onChange={(e) => setCreateForm({ ...createForm, imgSrc: e.target.value })}
              style={{ padding: "0.25rem", gridColumn: "1 / -1" }}
            />
          </div>
          <button
            onClick={handleCreate}
            style={{
              marginTop: "0.5rem",
              padding: "0.5rem 1rem",
              backgroundColor: "#28a745",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
            }}
          >
            Create Card
          </button>
        </div>
      )}

      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "0.875rem",
          }}
        >
          <thead>
            <tr style={{ backgroundColor: "#f8f9fa" }}>
              <th style={{ padding: "0.5rem", textAlign: "left", border: "1px solid #dee2e6" }}>Number</th>
              <th style={{ padding: "0.5rem", textAlign: "left", border: "1px solid #dee2e6" }}>Name</th>
              <th style={{ padding: "0.5rem", textAlign: "left", border: "1px solid #dee2e6" }}>Type</th>
              <th style={{ padding: "0.5rem", textAlign: "left", border: "1px solid #dee2e6" }}>Level</th>
              <th style={{ padding: "0.5rem", textAlign: "left", border: "1px solid #dee2e6" }}>Specialty</th>
              <th style={{ padding: "0.5rem", textAlign: "right", border: "1px solid #dee2e6" }}>HP</th>
              <th style={{ padding: "0.5rem", textAlign: "right", border: "1px solid #dee2e6" }}>DP Red</th>
              <th style={{ padding: "0.5rem", textAlign: "right", border: "1px solid #dee2e6" }}>DP Blue</th>
              <th style={{ padding: "0.5rem", textAlign: "center", border: "1px solid #dee2e6" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {cards.map((card) => (
              <tr key={card.number}>
                {editingNumber === card.number ? (
                  <>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6" }}>{card.number}</td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6" }}>
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        style={{ width: "100%", padding: "0.25rem" }}
                      />
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6" }}>
                      <input
                        type="text"
                        value={editForm.type}
                        onChange={(e) => setEditForm({ ...editForm, type: e.target.value })}
                        style={{ width: "100%", padding: "0.25rem" }}
                      />
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6" }}>
                      <input
                        type="text"
                        value={editForm.level}
                        onChange={(e) => setEditForm({ ...editForm, level: e.target.value })}
                        style={{ width: "100%", padding: "0.25rem" }}
                      />
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6" }}>
                      <input
                        type="text"
                        value={editForm.specialty}
                        onChange={(e) => setEditForm({ ...editForm, specialty: e.target.value })}
                        style={{ width: "100%", padding: "0.25rem" }}
                      />
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6" }}>
                      <input
                        type="number"
                        value={editForm.hp}
                        onChange={(e) => setEditForm({ ...editForm, hp: Number(e.target.value) })}
                        style={{ width: "100%", padding: "0.25rem", textAlign: "right" }}
                      />
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6" }}>
                      <input
                        type="number"
                        value={editForm.dpr}
                        onChange={(e) => setEditForm({ ...editForm, dpr: Number(e.target.value) })}
                        style={{ width: "100%", padding: "0.25rem", textAlign: "right" }}
                      />
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6" }}>
                      <input
                        type="number"
                        value={editForm.dpb}
                        onChange={(e) => setEditForm({ ...editForm, dpb: Number(e.target.value) })}
                        style={{ width: "100%", padding: "0.25rem", textAlign: "right" }}
                      />
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6", textAlign: "center" }}>
                      <button
                        onClick={() => handleSaveEdit(card.number)}
                        style={{
                          padding: "0.25rem 0.5rem",
                          marginRight: "0.25rem",
                          backgroundColor: "#28a745",
                          color: "white",
                          border: "none",
                          borderRadius: "3px",
                          cursor: "pointer",
                          fontSize: "0.75rem",
                        }}
                      >
                        Save
                      </button>
                      <button
                        onClick={handleCancelEdit}
                        style={{
                          padding: "0.25rem 0.5rem",
                          backgroundColor: "#6c757d",
                          color: "white",
                          border: "none",
                          borderRadius: "3px",
                          cursor: "pointer",
                          fontSize: "0.75rem",
                        }}
                      >
                        Cancel
                      </button>
                    </td>
                  </>
                ) : (
                  <>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6" }}>{card.number}</td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6" }}>{card.name}</td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6" }}>{card.type}</td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6" }}>{card.level}</td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6" }}>{card.specialty}</td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6", textAlign: "right" }}>{card.hp}</td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6", textAlign: "right" }}>{card.dpr}</td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6", textAlign: "right" }}>{card.dpb}</td>
                    <td style={{ padding: "0.5rem", border: "1px solid #dee2e6", textAlign: "center" }}>
                      <button
                        onClick={() => handleEdit(card)}
                        style={{
                          padding: "0.25rem 0.5rem",
                          marginRight: "0.25rem",
                          backgroundColor: "#007bff",
                          color: "white",
                          border: "none",
                          borderRadius: "3px",
                          cursor: "pointer",
                          fontSize: "0.75rem",
                        }}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(card.number)}
                        style={{
                          padding: "0.25rem 0.5rem",
                          backgroundColor: "#dc3545",
                          color: "white",
                          border: "none",
                          borderRadius: "3px",
                          cursor: "pointer",
                          fontSize: "0.75rem",
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
