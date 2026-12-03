import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";

interface Inmate {
  id: number | string;
  username: string;
  email?: string;
}

interface RoomItem {
  id: number | string;
  block: string;
  type: string;
  capacity: number;
  inmates: Inmate[];
  occupiedCount?: number;
  availableBeds?: number;
  status?: "Available" | "Partially occupied" | "Occupied";
}

type AvailabilityFilter = "All" | "Available" | "Occupied";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080";

export default function UserRooms() {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedBlock, setSelectedBlock] = useState<string>("ALL");
  const [selectedType, setSelectedType] = useState<string>("ALL");
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>("All");
  const [selectedRoomId, setSelectedRoomId] = useState<number | string | null>(
    null
  );

  useEffect(() => {
    let isMounted = true;

    async function fetchRooms() {
      try {
        setLoading(true);
        setError("");
        const response = await fetch(`${API_BASE_URL}/room`);
        if (!response.ok) {
          throw new Error(`Failed to fetch rooms (${response.status})`);
        }
        const data: RoomItem[] = await response.json();

        const normalized: RoomItem[] = data.map((room) => {
          const inmates = Array.isArray(room.inmates) ? room.inmates : [];
          const capacity = Number(room.capacity) || 0;
          const occupiedCount =
            typeof room.occupiedCount === "number"
              ? room.occupiedCount
              : inmates.length;
          const availableBeds =
            typeof room.availableBeds === "number"
              ? room.availableBeds
              : Math.max(capacity - occupiedCount, 0);

          let status: "Available" | "Partially occupied" | "Occupied" =
            "Available";
          if (room.status) {
            status = room.status;
          } else if (occupiedCount > 0 && availableBeds === 0) {
            status = "Occupied";
          } else if (occupiedCount > 0 && availableBeds > 0) {
            status = "Partially occupied";
          }

          return {
            ...room,
            inmates,
            capacity,
            occupiedCount,
            availableBeds,
            status,
          };
        });

        if (isMounted) {
          setRooms(normalized);
          if (normalized.length > 0) {
            setSelectedRoomId((prev) => prev ?? normalized[0].id);
          }
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load rooms from server."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchRooms();
    return () => {
      isMounted = false;
    };
  }, []);

  const blockOptions = useMemo(() => {
    const blocks = Array.from(
      new Set(rooms.map((r) => r.block).filter(Boolean))
    );
    return blocks.sort();
  }, [rooms]);

  const typeOptions = useMemo(() => {
    const types = Array.from(new Set(rooms.map((r) => r.type).filter(Boolean)));
    return types.sort();
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    return rooms.filter((room) => {
      const roomLabel = `Room ${room.block}-${room.id}`.toLowerCase();
      const query = searchQuery.trim().toLowerCase();

      const matchesSearch =
        !query ||
        roomLabel.includes(query) ||
        String(room.id).toLowerCase().includes(query) ||
        String(room.block).toLowerCase().includes(query) ||
        String(room.type).toLowerCase().includes(query);

      const matchesBlock =
        selectedBlock === "ALL" || room.block === selectedBlock;

      const matchesType = selectedType === "ALL" || room.type === selectedType;

      const availableBeds = room.availableBeds ?? 0;
      const matchesAvailability =
        availabilityFilter === "All" ||
        (availabilityFilter === "Available" && availableBeds > 0) ||
        (availabilityFilter === "Occupied" && availableBeds === 0);

      return (
        matchesSearch && matchesBlock && matchesType && matchesAvailability
      );
    });
  }, [rooms, searchQuery, selectedBlock, selectedType, availabilityFilter]);

  const selectedRoom = useMemo(() => {
    if (filteredRooms.length === 0) return null;
    return (
      filteredRooms.find((r) => String(r.id) === String(selectedRoomId)) ||
      filteredRooms[0]
    );
  }, [filteredRooms, selectedRoomId]);

  const getStatusBadgeClasses = (
    status?: "Available" | "Partially occupied" | "Occupied"
  ) => {
    switch (status) {
      case "Available":
        return "bg-emerald-50 text-emerald-700 border border-emerald-200";
      case "Partially occupied":
        return "bg-amber-50 text-amber-700 border border-amber-200";
      case "Occupied":
      default:
        return "bg-rose-50 text-rose-700 border border-rose-200";
    }
  };

  const formatRoomTitle = (room: RoomItem) => {
    const idStr = String(room.id);
    if (idStr.includes("-")) return `Room ${idStr}`;
    return room.block ? `Room ${room.block}-${idStr}` : `Room ${idStr}`;
  };

  return (
    <div className="min-h-screen bg-slate-50/70 p-6 md:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Rooms
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Browse rooms, filter by availability and open a room to see its
          occupants.
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative min-w-[210px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by room number or block"
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 focus:border-[#122e56] focus:outline-none"
          />
        </div>

        <select
          value={selectedBlock}
          onChange={(e) => setSelectedBlock(e.target.value)}
          aria-label="Filter by block"
          className="h-9 min-w-[140px] rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#122e56] focus:outline-none"
        >
          <option value="ALL">All blocks</option>
          {blockOptions.map((block) => (
            <option key={block} value={block}>
              Block {block}
            </option>
          ))}
        </select>

        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          aria-label="Filter by room type"
          className="h-9 min-w-[160px] rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#122e56] focus:outline-none"
        >
          <option value="ALL">All room types</option>
          {typeOptions.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          {(["All", "Available", "Occupied"] as AvailabilityFilter[]).map(
            (tab) => {
              const isActive = availabilityFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setAvailabilityFilter(tab)}
                  className={`h-9 rounded-lg px-3.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[#122e56] text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {tab}
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* Loading / Error States */}
      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading rooms...
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Main Content: Room Cards Grid + Right Details Panel */}
      {!loading && !error && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left 2 Columns: Room Cards */}
          <div className="lg:col-span-2">
            {filteredRooms.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                No rooms match your current filters.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {filteredRooms.map((room) => {
                  const isSelected =
                    selectedRoom &&
                    String(selectedRoom.id) === String(room.id);

                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setSelectedRoomId(room.id)}
                      className={`flex flex-col justify-between rounded-xl bg-white p-4 text-left transition-all ${
                        isSelected
                          ? "border-2 border-[#122e56] shadow-sm"
                          : "border border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-base font-semibold text-slate-900">
                            {formatRoomTitle(room)}
                          </h2>
                          <p className="mt-1 text-xs text-slate-500">
                            Block {room.block} · {room.type}
                          </p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-xs font-medium ${getStatusBadgeClasses(
                            room.status
                          )}`}
                        >
                          {room.status}
                        </span>
                      </div>

                      <p className="mt-3 text-xs font-medium text-slate-600">
                        Capacity {room.capacity} · {room.availableBeds ?? 0}{" "}
                        bed(s) free
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Selected Room Details */}
          <div className="lg:col-span-1">
            {selectedRoom ? (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">
                  {formatRoomTitle(selectedRoom)} details
                </h2>

                <div className="mt-2">
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${getStatusBadgeClasses(
                      selectedRoom.status
                    )}`}
                  >
                    {selectedRoom.status}
                  </span>
                </div>

                <div className="mt-3 space-y-1 text-xs text-slate-600">
                  <p>Capacity: {selectedRoom.capacity} beds</p>
                  <p>Available beds: {selectedRoom.availableBeds ?? 0}</p>
                </div>

                <div className="mt-4">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Current occupants
                  </h3>

                  {selectedRoom.inmates.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-400">
                      No occupants assigned yet.
                    </p>
                  ) : (
                    <ul className="mt-2 divide-y divide-slate-100">
                      {selectedRoom.inmates.map((inmate) => (
                        <li
                          key={inmate.id}
                          className="py-2 text-xs font-medium text-slate-700"
                        >
                          {inmate.username}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <button
                  type="button"
                  disabled={(selectedRoom.availableBeds ?? 0) === 0}
                  onClick={() =>
                    navigate(`/user/book-bed?roomId=${selectedRoom.id}`)
                  }
                  className="mt-5 inline-flex h-9 items-center justify-center rounded-lg bg-[#122e56] px-4 text-xs font-medium text-white transition-colors hover:bg-[#0d2240] disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {(selectedRoom.availableBeds ?? 0) === 0
                    ? "Room full"
                    : "Book a bed"}
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-500">
                Select a room to view details and occupants.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}