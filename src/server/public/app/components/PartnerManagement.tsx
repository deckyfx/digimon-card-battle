import { useState, useEffect } from "react";

/**
 * Partner Management Component
 * Admin interface for CRUD operations on player partners
 */

interface MasterCard {
  number: string;
  name: string;
  type: string;
  level: string;
  specialty: string;
  hp: number;
  dpr: number;
  dpb: number;
  cPow: number;
  tPow: number;
  xPow: number;
  xEffect: string;
  xEffectSpeed: number;
  support: string;
  supportSpeed: number;
}

interface Partner {
  id: string;
  playerId: string;
  cardId: string;
  slotIndex: number;
  obtainedAt: string;
  updatedAt: string;
  level: number;
  exp: number;
  hp: number;
  dpr: number;
  dpb: number;
  cPow: number;
  tPow: number;
  xPow: number;
  xEffect: string;
  xEffectSpeed: number;
  support: string;
  supportSpeed: number;
  activeArmorId: string | null;
  baseCard: MasterCard | null;
  armorCard: MasterCard | null;
  availableArmors: string[];
  availableArmorCards: MasterCard[];
  expToNextLevel: number;
}

interface Player {
  id: string;
  name: string;
  displayName: string;
}

export function PartnerManagement() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [partnerCards, setPartnerCards] = useState<MasterCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>("");
  const [createMode, setCreateMode] = useState(false);
  const [createForm, setCreateForm] = useState({
    playerId: "",
    cardId: "",
    slotIndex: 0,
  });
  const [expandedPartnerId, setExpandedPartnerId] = useState<string | null>(null);
  const [armorEditingId, setArmorEditingId] = useState<string | null>(null);
  const [selectedArmorId, setSelectedArmorId] = useState<string | null>(null);
  const [expAmount, setExpAmount] = useState<number>(100);

  useEffect(() => {
    fetchPlayers();
    fetchPartnerCards();
  }, []);

  useEffect(() => {
    if (selectedPlayerId) {
      fetchPartners(selectedPlayerId);
    }
  }, [selectedPlayerId]);

  const fetchPlayers = async () => {
    try {
      const response = await fetch("/api/players", {
        credentials: "include",
      });
      const data = await response.json();

      if (data.success) {
        setPlayers(data.data);
        if (data.data.length > 0) {
          setSelectedPlayerId(data.data[0].id);
        }
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch players");
    }
  };

  const fetchPartnerCards = async () => {
    try {
      const response = await fetch("/api/master-cards", {
        credentials: "include",
      });
      const data = await response.json();

      if (data.success) {
        // Filter only partner cards
        const partners = data.data.filter((card: MasterCard) =>
          ["175", "183", "190", "184", "182", "187"].includes(card.number)
        );
        setPartnerCards(partners);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch partner cards");
    }
  };

  const fetchPartners = async (playerId: string) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/partners/player/${playerId}`, {
        credentials: "include",
      });
      const data = await response.json();

      if (data.success) {
        setPartners(data.data);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch partners");
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    try {
      const response = await fetch("/api/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(createForm),
      });
      const data = await response.json();

      if (data.success) {
        if (selectedPlayerId === createForm.playerId) {
          await fetchPartners(selectedPlayerId);
        }
        setCreateMode(false);
        setCreateForm({
          playerId: "",
          cardId: "",
          slotIndex: 0,
        });
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create partner");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this partner?")) {
      return;
    }

    try {
      const response = await fetch(`/api/partners/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await response.json();

      if (data.success) {
        setPartners(partners.filter((partner) => partner.id !== id));
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete partner");
    }
  };

  const handleArmorChange = async (partnerId: string) => {
    try {
      const response = await fetch(`/api/partners/${partnerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ activeArmorId: selectedArmorId }),
      });
      const data = await response.json();

      if (data.success) {
        await fetchPartners(selectedPlayerId);
        setArmorEditingId(null);
        setSelectedArmorId(null);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update armor");
    }
  };

  const handleAddExp = async (partnerId: string) => {
    try {
      const response = await fetch(`/api/partners/${partnerId}/exp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ amount: expAmount }),
      });
      const data = await response.json();

      if (data.success) {
        await fetchPartners(selectedPlayerId);
        alert(`Added ${expAmount} EXP. Levels gained: ${data.data.levelsGained}`);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add experience");
    }
  };

  const toggleExpandPartner = (partnerId: string) => {
    setExpandedPartnerId(expandedPartnerId === partnerId ? null : partnerId);
  };

  const startArmorEdit = (partner: Partner) => {
    setArmorEditingId(partner.id);
    setSelectedArmorId(partner.activeArmorId);
  };

  if (loading && partners.length === 0) {
    return <div>Loading partners...</div>;
  }

  return (
    <div>
      <h2>Partner Management</h2>

      {error && (
        <div
          style={{
            color: "red",
            padding: "1rem",
            background: "#ffebee",
            borderRadius: "4px",
            marginBottom: "1rem",
          }}
        >
          Error: {error}
          <button
            onClick={() => setError(null)}
            style={{ marginLeft: "1rem" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Player Selection */}
      <div style={{ marginBottom: "1rem" }}>
        <label>
          Select Player:{" "}
          <select
            value={selectedPlayerId}
            onChange={(e) => setSelectedPlayerId(e.target.value)}
            style={{ padding: "0.5rem", marginLeft: "0.5rem" }}
          >
            <option value="">-- Select Player --</option>
            {players.map((player) => (
              <option key={player.id} value={player.id}>
                {player.displayName} ({player.name})
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Create New Partner Button */}
      {!createMode && selectedPlayerId && partners.length < 3 && (
        <button
          onClick={() => setCreateMode(true)}
          style={{
            padding: "0.5rem 1rem",
            background: "#4CAF50",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
            marginBottom: "1rem",
          }}
        >
          + Register New Partner
        </button>
      )}

      {/* Create Form */}
      {createMode && (
        <div
          style={{
            background: "#e8f5e9",
            padding: "1rem",
            borderRadius: "4px",
            marginBottom: "1rem",
          }}
        >
          <h3>Register New Partner</h3>
          <div style={{ marginBottom: "0.5rem" }}>
            <label>
              Player:{" "}
              <select
                value={createForm.playerId}
                onChange={(e) =>
                  setCreateForm({ ...createForm, playerId: e.target.value })
                }
                style={{ padding: "0.25rem", marginLeft: "0.5rem" }}
              >
                <option value="">-- Select Player --</option>
                {players.map((player) => (
                  <option key={player.id} value={player.id}>
                    {player.displayName} ({player.name})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div style={{ marginBottom: "0.5rem" }}>
            <label>
              Partner Digimon:{" "}
              <select
                value={createForm.cardId}
                onChange={(e) =>
                  setCreateForm({ ...createForm, cardId: e.target.value })
                }
                style={{ padding: "0.25rem", marginLeft: "0.5rem" }}
              >
                <option value="">-- Select Partner --</option>
                {partnerCards.map((card) => (
                  <option key={card.number} value={card.number}>
                    {card.name} (#{card.number})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div style={{ marginBottom: "0.5rem" }}>
            <label>
              Slot:{" "}
              <select
                value={createForm.slotIndex}
                onChange={(e) =>
                  setCreateForm({
                    ...createForm,
                    slotIndex: parseInt(e.target.value),
                  })
                }
                style={{ padding: "0.25rem", marginLeft: "0.5rem" }}
              >
                <option value={0}>Slot 1</option>
                <option value={1}>Slot 2</option>
                <option value={2}>Slot 3</option>
              </select>
            </label>
          </div>
          <button
            onClick={handleCreate}
            style={{
              padding: "0.5rem 1rem",
              background: "#4CAF50",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              marginRight: "0.5rem",
            }}
          >
            Register
          </button>
          <button
            onClick={() => {
              setCreateMode(false);
              setCreateForm({ playerId: "", cardId: "", slotIndex: 0 });
            }}
            style={{
              padding: "0.5rem 1rem",
              background: "#757575",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
        </div>
      )}

      {/* Partners Table */}
      {selectedPlayerId && (
        <div>
          <h3>
            Partners for {players.find((p) => p.id === selectedPlayerId)?.displayName} ({partners.length}/3)
          </h3>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              background: "white",
            }}
          >
            <thead>
              <tr style={{ background: "#e0e0e0" }}>
                <th style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                  Slot
                </th>
                <th style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                  Partner
                </th>
                <th style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                  Level
                </th>
                <th style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                  EXP
                </th>
                <th style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                  Armor
                </th>
                <th style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                  HP
                </th>
                <th style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {partners.map((partner) => (
                <>
                  <tr key={partner.id}>
                    <td style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                      {partner.slotIndex + 1}
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                      <span
                        onClick={() => toggleExpandPartner(partner.id)}
                        style={{ cursor: "pointer", color: "#2196F3" }}
                      >
                        {expandedPartnerId === partner.id ? "▼ " : "► "}
                        {partner.baseCard?.name || `Card #${partner.cardId}`}
                      </span>
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                      {partner.level}
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                      {partner.exp}/{partner.expToNextLevel}
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                      {armorEditingId === partner.id ? (
                        <div>
                          <select
                            value={selectedArmorId || ""}
                            onChange={(e) =>
                              setSelectedArmorId(e.target.value || null)
                            }
                            style={{ padding: "0.25rem" }}
                          >
                            <option value="">Base Form</option>
                            {partner.availableArmorCards.map((armor) => (
                              <option key={armor.number} value={armor.number}>
                                {armor.name}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => handleArmorChange(partner.id)}
                            style={{
                              padding: "0.25rem 0.5rem",
                              background: "#4CAF50",
                              color: "white",
                              border: "none",
                              borderRadius: "4px",
                              cursor: "pointer",
                              marginLeft: "0.25rem",
                            }}
                          >
                            Save
                          </button>
                          <button
                            onClick={() => {
                              setArmorEditingId(null);
                              setSelectedArmorId(null);
                            }}
                            style={{
                              padding: "0.25rem 0.5rem",
                              background: "#757575",
                              color: "white",
                              border: "none",
                              borderRadius: "4px",
                              cursor: "pointer",
                              marginLeft: "0.25rem",
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <span
                          onClick={() => startArmorEdit(partner)}
                          style={{ cursor: "pointer", color: "#2196F3" }}
                        >
                          {partner.armorCard?.name || "Base Form"} ✏️
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                      {partner.hp}
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                      <button
                        onClick={() => handleDelete(partner.id)}
                        style={{
                          padding: "0.25rem 0.5rem",
                          background: "#f44336",
                          color: "white",
                          border: "none",
                          borderRadius: "4px",
                          cursor: "pointer",
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                  {/* Expanded partner details */}
                  {expandedPartnerId === partner.id && (
                    <tr>
                      <td
                        colSpan={7}
                        style={{
                          padding: "1rem",
                          border: "1px solid #ccc",
                          background: "#f5f5f5",
                        }}
                      >
                        <div>
                          <h4>
                            {partner.baseCard?.name || `Partner #${partner.cardId}`} - Level {partner.level}
                          </h4>

                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                            <div>
                              <strong>Stats:</strong>
                              <ul style={{ listStyle: "none", padding: 0 }}>
                                <li>HP: {partner.hp}</li>
                                <li>DP Required: {partner.dpr}</li>
                                <li>DP Bonus: {partner.dpb}</li>
                              </ul>
                            </div>
                            <div>
                              <strong>Power:</strong>
                              <ul style={{ listStyle: "none", padding: 0 }}>
                                <li>Circle: {partner.cPow}</li>
                                <li>Triangle: {partner.tPow}</li>
                                <li>Cross: {partner.xPow}</li>
                              </ul>
                            </div>
                            <div>
                              <strong>Special:</strong>
                              <ul style={{ listStyle: "none", padding: 0 }}>
                                <li>X-Effect: {partner.xEffect || "None"} ({partner.xEffectSpeed})</li>
                                <li>Support: {partner.support || "None"} ({partner.supportSpeed})</li>
                              </ul>
                            </div>
                          </div>

                          <div style={{ marginBottom: "1rem" }}>
                            <strong>Available Armors ({partner.availableArmorCards.length}):</strong>
                            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.5rem" }}>
                              {partner.availableArmorCards.map((armor) => (
                                <div
                                  key={armor.number}
                                  style={{
                                    padding: "0.5rem",
                                    background: partner.activeArmorId === armor.number ? "#4CAF50" : "#e0e0e0",
                                    color: partner.activeArmorId === armor.number ? "white" : "black",
                                    borderRadius: "4px",
                                    fontSize: "0.875rem",
                                  }}
                                >
                                  {armor.name} (#{armor.number})
                                </div>
                              ))}
                            </div>
                          </div>

                          <div style={{ background: "#e3f2fd", padding: "0.5rem", borderRadius: "4px" }}>
                            <strong>Debug: Add Experience</strong>
                            <div style={{ marginTop: "0.5rem" }}>
                              <input
                                type="number"
                                value={expAmount}
                                onChange={(e) => setExpAmount(parseInt(e.target.value) || 0)}
                                style={{ padding: "0.25rem", marginRight: "0.5rem", width: "100px" }}
                                min="1"
                              />
                              <button
                                onClick={() => handleAddExp(partner.id)}
                                style={{
                                  padding: "0.25rem 0.5rem",
                                  background: "#2196F3",
                                  color: "white",
                                  border: "none",
                                  borderRadius: "4px",
                                  cursor: "pointer",
                                }}
                              >
                                Add {expAmount} EXP
                              </button>
                              <span style={{ marginLeft: "1rem", fontSize: "0.875rem", color: "#666" }}>
                                Next level: {partner.expToNextLevel - partner.exp} EXP
                              </span>
                            </div>
                          </div>

                          <div style={{ marginTop: "0.5rem", fontSize: "0.75rem", color: "#666" }}>
                            <div>Obtained: {new Date(partner.obtainedAt).toLocaleString()}</div>
                            <div>Last Updated: {new Date(partner.updatedAt).toLocaleString()}</div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
          {partners.length === 0 && (
            <p style={{ textAlign: "center", padding: "2rem", color: "#666" }}>
              No partners registered. Click "Register New Partner" to add one.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
