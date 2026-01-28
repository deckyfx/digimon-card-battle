import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eden } from "@react-app/lib/api";
import { CardView } from "../components/CardView";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import type { MasterCard } from "@db/schema";
import { tryEdenApi } from "@utils/tryEdenApi";
import {
  SortDirection,
  type SortDirection as SortDirectionType,
  CardSortBy,
  type CardSortBy as CardSortByType,
  CardType,
  FilterCardSpecialty,
  type FilterCardSpecialty as FilterCardSpecialtyType,
  FilterCardLevel,
  type FilterCardLevel as FilterCardLevelType,
} from "@src/types";
import { ComponentSize } from "@src/types/ui";

/**
 * Card Database page - Server-side pagination and filtering
 */
function CardDatabase() {
  const navigate = useNavigate();
  const [cards, setCards] = useState<MasterCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCard, setSelectedCard] = useState<MasterCard | null>(null);

  // Pagination state
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Filter state
  const [searchInput, setSearchInput] = useState(""); // Immediate input value
  const [search, setSearch] = useState(""); // Debounced search value
  const [specialty, setSpecialty] = useState<FilterCardSpecialtyType>(
    FilterCardSpecialty.All,
  );
  const [rank, setRank] = useState<FilterCardLevelType>(FilterCardLevel.All);
  const [optionType, setOptionType] = useState("all");

  // Sort state
  const [sortBy, setSortBy] = useState<CardSortByType>(CardSortBy.Number);
  const [sortOrder, setSortOrder] = useState<SortDirectionType>(
    SortDirection.Asc,
  );

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1); // Reset to page 1 when search changes
    }, 500);

    return () => clearTimeout(timer);
  }, [searchInput]);

  // Load cards when filters, page, or sort changes
  useEffect(() => {
    loadCards();
  }, [page, search, specialty, rank, optionType, sortBy, sortOrder]);

  const loadCards = async () => {
    setLoading(true);
    const [data, error] = await tryEdenApi(() =>
      Eden.api["master-cards"].get({
        query: {
          page,
          limit: 50,
          search: search || undefined,
          specialty: specialty !== FilterCardSpecialty.All ? specialty : undefined,
          rank: rank !== FilterCardLevel.All ? rank : undefined,
          optionType: optionType !== "all" ? optionType : undefined,
          sortBy,
          sortOrder,
        },
      }),
    );
    setLoading(false);

    if (error) {
      console.error("Failed to load cards:", error);
      return;
    }

    if (data) {
      setCards(data.data);
      setTotal(data.pagination.total);
      setTotalPages(data.pagination.totalPages);
    }
  };

  // Reset to page 1 when filters change
  const handleFilterChange = (filterType: string, value: string) => {
    setPage(1);

    switch (filterType) {
      case "specialty":
        setSpecialty(value as FilterCardSpecialtyType);
        break;
      case "rank":
        setRank(value as FilterCardLevelType);
        break;
      case "optionType":
        setOptionType(value);
        break;
    }
  };

  // Handle column header click for sorting
  const handleSort = (column: CardSortByType) => {
    if (sortBy === column) {
      // Toggle sort order if same column
      setSortOrder(
        sortOrder === SortDirection.Asc ? SortDirection.Desc : SortDirection.Asc,
      );
    } else {
      // Set new column with ascending order
      setSortBy(column);
      setSortOrder(SortDirection.Asc);
    }
  };

  // Get sort icon for column header
  const getSortIcon = (column: CardSortByType) => {
    if (sortBy !== column) {
      return <i className="fa-solid fa-sort opacity-30 ml-1"></i>;
    }
    return sortOrder === SortDirection.Asc ? (
      <i className="fa-solid fa-sort-up ml-1"></i>
    ) : (
      <i className="fa-solid fa-sort-down ml-1"></i>
    );
  };

  return (
    <main className="min-h-screen bg-base-100 p-8">
      {/* Theme Switcher */}
      <div className="fixed top-4 right-4 z-50">
        <ThemeSwitcher />
      </div>

      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold">
            <i className="fa-solid fa-layer-group mr-2"></i>
            Card Database
          </h1>
          <button onClick={() => navigate(-1)} className="btn btn-ghost">
            <i className="fa-solid fa-arrow-left mr-2"></i>
            Back to Admin
          </button>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <input
            type="text"
            placeholder="Search by name..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="input input-bordered"
          />

          {/* Digimon Filters */}
          <select
            value={specialty}
            onChange={(e) => handleFilterChange("specialty", e.target.value)}
            className="select select-bordered"
          >
            <option value={FilterCardSpecialty.All}>All Specialties</option>
            <option value={FilterCardSpecialty.Fire}>Fire</option>
            <option value={FilterCardSpecialty.Ice}>Ice</option>
            <option value={FilterCardSpecialty.Nature}>Nature</option>
            <option value={FilterCardSpecialty.Darkness}>Darkness</option>
            <option value={FilterCardSpecialty.Rare}>Rare</option>
          </select>

          <select
            value={rank}
            onChange={(e) => handleFilterChange("rank", e.target.value)}
            className="select select-bordered"
          >
            <option value={FilterCardLevel.All}>All Ranks</option>
            <option value={FilterCardLevel.Partner}>Partner</option>
            <option value={FilterCardLevel.R}>Rookie (R)</option>
            <option value={FilterCardLevel.C}>Champion (C)</option>
            <option value={FilterCardLevel.U}>Ultimate (U)</option>
            <option value={FilterCardLevel.A}>Armor (A)</option>
          </select>

          {/* Option Filters */}
          <select
            value={optionType}
            onChange={(e) => handleFilterChange("optionType", e.target.value)}
            className="select select-bordered"
          >
            <option value="all">All Options</option>
            <option value="regular">Regular Option</option>
            <option value="digivolve">Digivolve Option</option>
          </select>
        </div>

        {/* Card List */}
        <div className="relative">
          <div className="grid gap-2 mb-4">
            {/* Header Row */}
            <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-base-200 rounded-lg font-semibold text-sm">
              <span className="col-span-1">Preview</span>
              <button
                onClick={() => handleSort(CardSortBy.Number)}
                className="col-span-1 text-left hover:text-primary cursor-pointer transition-colors"
              >
                #{getSortIcon(CardSortBy.Number)}
              </button>
              <button
                onClick={() => handleSort(CardSortBy.Name)}
                className="col-span-2 text-left hover:text-primary cursor-pointer transition-colors"
              >
                Name{getSortIcon(CardSortBy.Name)}
              </button>
              <button
                onClick={() => handleSort(CardSortBy.Type)}
                className="col-span-1 text-left hover:text-primary cursor-pointer transition-colors"
              >
                Type{getSortIcon(CardSortBy.Type)}
              </button>
              <button
                onClick={() => handleSort(CardSortBy.Level)}
                className="col-span-1 text-left hover:text-primary cursor-pointer transition-colors"
              >
                Level{getSortIcon(CardSortBy.Level)}
              </button>
              <button
                onClick={() => handleSort(CardSortBy.Specialty)}
                className="col-span-1 text-left hover:text-primary cursor-pointer transition-colors"
              >
                Specialty{getSortIcon(CardSortBy.Specialty)}
              </button>
              <button
                onClick={() => handleSort(CardSortBy.Hp)}
                className="col-span-1 text-left hover:text-primary cursor-pointer transition-colors"
              >
                HP{getSortIcon(CardSortBy.Hp)}
              </button>
              <button
                onClick={() => handleSort(CardSortBy.Dpr)}
                className="col-span-1 text-left hover:text-primary cursor-pointer transition-colors"
              >
                DPR{getSortIcon(CardSortBy.Dpr)}
              </button>
              <span className="col-span-3 text-right">Actions</span>
            </div>

            {/* Loading Overlay */}
            {loading && (
              <div className="absolute inset-0 bg-base-100 bg-opacity-75 flex items-center justify-center rounded-lg z-10">
                <div className="text-center">
                  <span className="loading loading-spinner loading-lg"></span>
                  <p className="mt-4 opacity-70">Loading cards...</p>
                </div>
              </div>
            )}

            {/* Card Rows */}
            {cards.map((card) => (
              <div
                key={card.number}
                className="grid grid-cols-12 gap-2 px-4 py-2 bg-base-100 border border-base-300 rounded-lg hover:border-primary items-center transition-colors"
              >
                <span className="col-span-1">
                  <CardView card={card} size={ComponentSize.Sm} />
                </span>
                <span className="col-span-1 opacity-70">{card.number}</span>
                <span className="col-span-2 font-medium">{card.name}</span>
                <span className="col-span-1">
                  <span
                    className={`badge badge-sm ${
                      card.type === CardType.Digimon
                        ? "badge-primary"
                        : "badge-secondary"
                    }`}
                  >
                    {card.type}
                  </span>
                </span>
                <span className="col-span-1">{card.level || "-"}</span>
                <span className="col-span-1">{card.specialty || "-"}</span>
                <span className="col-span-1">{card.hp || "-"}</span>
                <span className="col-span-1">{card.dpr || "-"}</span>
                <span className="col-span-3 text-right">
                  <button
                    onClick={() => setSelectedCard(card)}
                    className="btn btn-ghost btn-sm"
                  >
                    <i className="fa-solid fa-eye mr-1"></i>
                    View Details
                  </button>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="text-sm opacity-70">
            Showing {cards.length === 0 ? 0 : (page - 1) * 50 + 1} -{" "}
            {Math.min(page * 50, total)} of {total} cards
          </div>

          <div className="join">
            <button
              className="join-item btn btn-sm"
              onClick={() => setPage(1)}
              disabled={page === 1 || loading}
            >
              <i className="fa-solid fa-angles-left"></i>
            </button>
            <button
              className="join-item btn btn-sm"
              onClick={() => setPage(page - 1)}
              disabled={page === 1 || loading}
            >
              <i className="fa-solid fa-angle-left"></i>
            </button>

            <button className="join-item btn btn-sm btn-disabled">
              Page {page} of {totalPages}
            </button>

            <button
              className="join-item btn btn-sm"
              onClick={() => setPage(page + 1)}
              disabled={page >= totalPages || loading}
            >
              <i className="fa-solid fa-angle-right"></i>
            </button>
            <button
              className="join-item btn btn-sm"
              onClick={() => setPage(totalPages)}
              disabled={page >= totalPages || loading}
            >
              <i className="fa-solid fa-angles-right"></i>
            </button>
          </div>
        </div>
      </div>

      {/* Card Detail Modal */}
      {selectedCard && (
        <div className="modal modal-open" onClick={() => setSelectedCard(null)}>
          <div
            className="modal-box max-w-4xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-2xl font-bold">{selectedCard.name}</h3>
                <span className="text-sm opacity-70">
                  Card #{selectedCard.number}
                </span>
              </div>
              <button
                onClick={() => setSelectedCard(null)}
                className="btn btn-ghost btn-sm btn-circle"
              >
                <i className="fa-solid fa-xmark text-xl"></i>
              </button>
            </div>

            <div className="flex gap-6">
              {/* Card Preview */}
              <div className="flex-shrink-0">
                <CardView
                  card={selectedCard}
                  size="xl"
                  className="shadow-2xl"
                />
              </div>

              {/* Card Details */}
              <div className="flex-1 space-y-4">
                {/* Basic Info */}
                <div>
                  <h4 className="font-semibold mb-2 flex items-center gap-2">
                    <i className="fa-solid fa-info-circle"></i>
                    Basic Info
                  </h4>
                  <div className="bg-base-200 p-3 rounded-lg space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="opacity-70">Type:</span>
                      <span className="font-medium">{selectedCard.type}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="opacity-70">Level:</span>
                      <span className="font-medium">
                        {selectedCard.level || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="opacity-70">Specialty:</span>
                      <span className="font-medium">
                        {selectedCard.specialty || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="opacity-70">HP:</span>
                      <span className="font-medium">
                        {selectedCard.hp || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="opacity-70">DPR:</span>
                      <span className="font-medium">
                        {selectedCard.dpr || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="opacity-70">DPB:</span>
                      <span className="font-medium">
                        {selectedCard.dpb || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="opacity-70">Partner:</span>
                      <span className="font-medium">
                        {selectedCard.isPartner ? "Yes" : "No"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Attacks */}
                <div>
                  <h4 className="font-semibold mb-2 flex items-center gap-2">
                    <i className="fa-solid fa-burst"></i>
                    Attacks
                  </h4>
                  <div className="bg-base-200 p-3 rounded-lg space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="opacity-70">Circle:</span>
                      <span className="font-medium">
                        {selectedCard.cAttack || "-"} ({selectedCard.cPow || 0})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="opacity-70">Triangle:</span>
                      <span className="font-medium">
                        {selectedCard.tAttack || "-"} ({selectedCard.tPow || 0})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="opacity-70">Cross:</span>
                      <span className="font-medium">
                        {selectedCard.xAttack || "-"} ({selectedCard.xPow || 0})
                      </span>
                    </div>
                  </div>
                </div>

                {/* X Effect */}
                {selectedCard.xEffect && (
                  <div>
                    <h4 className="font-semibold mb-2 flex items-center gap-2">
                      <i className="fa-solid fa-wand-magic-sparkles"></i>X
                      Effect
                    </h4>
                    <div className="bg-base-200 p-3 rounded-lg text-sm">
                      {selectedCard.xEffect}
                    </div>
                  </div>
                )}

                {/* Support */}
                {selectedCard.support && (
                  <div>
                    <h4 className="font-semibold mb-2 flex items-center gap-2">
                      <i className="fa-solid fa-hand-holding-heart"></i>
                      Support
                    </h4>
                    <div className="bg-base-200 p-3 rounded-lg text-sm">
                      {selectedCard.support}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default CardDatabase;
