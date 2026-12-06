import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  BedDouble,
  CheckCircle2,
  AlertCircle,
  DoorOpen,
  Users,
  ArrowLeft,
} from "lucide-react";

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

interface BookingRow {
  reference: string;
  bedLabel: string | null;
  createdAt: string;
  status: "Pending" | "Approved" | "Rejected" | "Cancelled";
}

const BOOKING_BADGE: Record<BookingRow["status"], string> = {
  Approved: "bg-emerald-100/80 text-emerald-800",
  Pending: "bg-amber-100/80 text-amber-800",
  Rejected: "bg-rose-100/80 text-rose-800",
  Cancelled: "bg-slate-200 text-slate-600",
};

/** The design prints "14 Aug 2026". */
function formatBookingDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080";

export default function BookBed() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedRoomId = searchParams.get("roomId");

  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [selectedBlock, setSelectedBlock] = useState<string>("ALL");
  const [selectedRoomId, setSelectedRoomId] = useState<string>(
    preselectedRoomId || ""
  );
  const [selectedBedNumber, setSelectedBedNumber] = useState<number | null>(
    null
  );
  // Read once from the session and never editable. This used to be a text
  // box the student filled in, which let anyone book a bed under another
  // student's ID.
  const studentId = useMemo<string>(() => {
    try {
      const raw = localStorage.getItem("user");
      if (!raw) return "";
      const parsed = JSON.parse(raw);
      return parsed?.id ? String(parsed.id) : "";
    } catch {
      return "";
    }
  }, []);
  const [academicYear, setAcademicYear] = useState<string>("2026/2027");
  const [semester, setSemester] = useState<string>("First Semester");

  const [bookings, setBookings] = useState<BookingRow[]>([]);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // The design's third section. It was never built, so a student had no way
  // to see what they had already requested from this screen.
  const fetchBookings = useCallback(async () => {
    if (!studentId) return;
    try {
      const res = await fetch(`${API_BASE_URL}/booking/user/${studentId}`);
      if (!res.ok) return;
      const data = await res.json();
      setBookings(Array.isArray(data) ? data : []);
    } catch {
      // The table is secondary to booking; a failure here must not block it.
    }
  }, [studentId]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const fetchRooms = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/room`);
      if (!res.ok) throw new Error("Failed to load rooms");
      const data: RoomItem[] = await res.json();

      const normalized = data.map((room) => {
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

        return {
          ...room,
          inmates,
          capacity,
          occupiedCount,
          availableBeds,
        };
      });

      setRooms(normalized);

      if (preselectedRoomId) {
        setSelectedRoomId(String(preselectedRoomId));
      } else if (normalized.length > 0) {
        const firstOpen =
          normalized.find((r) => (r.availableBeds ?? 0) > 0) || normalized[0];
        setSelectedRoomId((currentRoomId) =>
          currentRoomId || String(firstOpen.id)
        );
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not load rooms from server.",
      });
    } finally {
      setLoading(false);
    }
  }, [preselectedRoomId]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const blockOptions = useMemo(() => {
    return Array.from(new Set(rooms.map((r) => r.block).filter(Boolean))).sort();
  }, [rooms]);

  const availableRooms = useMemo(() => {
    return rooms.filter((room) => {
      const matchesBlock =
        selectedBlock === "ALL" || room.block === selectedBlock;
      return matchesBlock && (room.availableBeds ?? 0) > 0;
    });
  }, [rooms, selectedBlock]);

  const activeRoom = useMemo(() => {
    return (
      rooms.find((r) => String(r.id) === String(selectedRoomId)) ||
      availableRooms[0] ||
      null
    );
  }, [rooms, selectedRoomId, availableRooms]);

  // Reset chosen bed slot whenever selected room changes
  useEffect(() => {
    if (!activeRoom) {
      setSelectedBedNumber(null);
      return;
    }
    const occupiedCount = activeRoom.inmates.length;
    if (occupiedCount < activeRoom.capacity) {
      setSelectedBedNumber(occupiedCount + 1);
    } else {
      setSelectedBedNumber(null);
    }
  }, [activeRoom]);

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!activeRoom) {
      setFeedback({
        type: "error",
        message: "Please select a room with available beds.",
      });
      return;
    }

    if (!studentId) {
      setFeedback({
        type: "error",
        message: "Sign in before booking a bed.",
      });
      return;
    }

    if ((activeRoom.availableBeds ?? 0) <= 0) {
      setFeedback({
        type: "error",
        message: "This room is already full. Please choose another room.",
      });
      return;
    }

    try {
      setSubmitting(true);
      const response = await fetch(`${API_BASE_URL}/room/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: Number(activeRoom.id),
          userId: studentId,
          bedNumber: selectedBedNumber,
          academicYear,
          semester,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to book bed.");
      }

      setFeedback({
        type: "success",
        message: `Bed ${selectedBedNumber ?? ""} in Room ${activeRoom.block}-${activeRoom.id} has been booked for ${studentId} (${semester}, ${academicYear}).`,
      });

      await Promise.all([fetchRooms(), fetchBookings()]);
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Unable to complete booking.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/70 p-6 md:p-8">
      {/* Top Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate("/user/rooms")}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Rooms
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Book a Bed
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Select an available room, choose an open bed slot, and confirm your
            semester allocation.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`mb-6 flex items-start gap-3 rounded-xl border p-4 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          )}
          <div className="flex-1">
            <p className="font-medium">{feedback.message}</p>
            {feedback.type === "success" && (
              <button
                type="button"
                onClick={() => navigate("/user/rooms")}
                className="mt-2 inline-flex items-center text-xs font-semibold underline"
              >
                View updated room occupants →
              </button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading available rooms...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left 2 Columns: Available Rooms & Bed Slot Selector */}
          <div className="space-y-6 lg:col-span-2">
            {/* Step 1: Choose an Available Room */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    1. Choose an Available Room
                  </h2>
                  <p className="text-xs text-slate-500">
                    Showing rooms with at least 1 free bed
                  </p>
                </div>

                <select
                  value={selectedBlock}
                  onChange={(e) => setSelectedBlock(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-[#122e56] focus:outline-none"
                >
                  <option value="ALL">All blocks</option>
                  {blockOptions.map((block) => (
                    <option key={block} value={block}>
                      Block {block}
                    </option>
                  ))}
                </select>
              </div>

              {availableRooms.length === 0 ? (
                <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50 p-6 text-center text-xs text-slate-500">
                  No open beds found in this block. Try selecting &ldquo;All
                  blocks&rdquo;.
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {availableRooms.map((room) => {
                    const isSelected =
                      activeRoom && String(activeRoom.id) === String(room.id);

                    return (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => {
                          setSelectedRoomId(String(room.id));
                          setFeedback(null);
                        }}
                        className={`flex items-start justify-between rounded-xl p-4 text-left transition-all ${
                          isSelected
                            ? "border-2 border-[#122e56] bg-blue-50/30 shadow-sm"
                            : "border border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            Room {room.block}-{room.id}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Block {room.block} · {room.type}
                          </p>
                          <p className="mt-2 text-xs font-medium text-emerald-700">
                            {room.availableBeds} of {room.capacity} bed(s) free
                          </p>
                        </div>
                        <DoorOpen
                          className={`h-4 w-4 ${
                            isSelected ? "text-[#122e56]" : "text-slate-400"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 2: Select a Bed Slot in Chosen Room */}
            {activeRoom && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">
                  2. Select Bed Slot in Room {activeRoom.block}-{activeRoom.id}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Occupied beds show current roommates; click any open bed to
                  select it.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {Array.from({ length: activeRoom.capacity }).map(
                    (_, index) => {
                      const bedNum = index + 1;
                      const occupant = activeRoom.inmates[index];
                      const isOccupied = Boolean(occupant);
                      const isChosen =
                        !isOccupied && selectedBedNumber === bedNum;

                      return (
                        <button
                          key={bedNum}
                          type="button"
                          disabled={isOccupied}
                          onClick={() => setSelectedBedNumber(bedNum)}
                          className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition-all ${
                            isOccupied
                              ? "cursor-not-allowed border-slate-200 bg-slate-100/80 opacity-75"
                              : isChosen
                              ? "border-2 border-[#122e56] bg-blue-50/40"
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                                isOccupied
                                  ? "bg-slate-200 text-slate-500"
                                  : isChosen
                                  ? "bg-[#122e56] text-white"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              <BedDouble className="h-4 w-4" />
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-slate-900">
                                Bed {bedNum}
                              </p>
                              <p className="text-xs text-slate-500">
                                {isOccupied
                                  ? `Occupied by ${occupant.username}`
                                  : "Available"}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                              isOccupied
                                ? "bg-slate-200 text-slate-600"
                                : isChosen
                                ? "bg-[#122e56] text-white"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {isOccupied
                              ? "Taken"
                              : isChosen
                              ? "Selected"
                              : "Open"}
                          </span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Booking Summary & Confirmation Form */}
          <div className="lg:col-span-1">
            <form
              onSubmit={handleConfirmBooking}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-base font-semibold text-slate-900">
                Booking Summary
              </h2>

              {activeRoom ? (
                <div className="mt-4 space-y-3 border-b border-slate-100 pb-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Selected Room</span>
                    <span className="font-semibold text-slate-900">
                      Room {activeRoom.block}-{activeRoom.id}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Room Type</span>
                    <span className="font-medium text-slate-800">
                      {activeRoom.type}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Selected Bed</span>
                    <span className="font-semibold text-[#122e56]">
                      {selectedBedNumber ? `Bed ${selectedBedNumber}` : "—"}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  Select a room on the left to review booking details.
                </p>
              )}

              <div className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Booking for
                  </label>
                  <p className="mt-1 flex h-9 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800">
                    {studentId || "Not signed in"}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Academic Year
                  </label>
                  <select
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-[#122e56] focus:outline-none"
                  >
                    <option value="2026/2027">2026/2027</option>
                    <option value="2027/2028">2027/2028</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Semester
                  </label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-[#122e56] focus:outline-none"
                  >
                    <option value="First Semester">First Semester</option>
                    <option value="Second Semester">Second Semester</option>
                  </select>
                </div>
              </div>

              {activeRoom && activeRoom.inmates.length > 0 && (
                <div className="mt-4 rounded-lg bg-slate-50 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                    <Users className="h-3.5 w-3.5 text-slate-500" />
                    Current Roommates ({activeRoom.inmates.length})
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {activeRoom.inmates.map((m) => m.username).join(", ")}
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  submitting ||
                  !studentId ||
                  !activeRoom ||
                  (activeRoom.availableBeds ?? 0) === 0
                }
                className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#122e56] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0d2240] disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {submitting ? "Confirming Booking..." : "Confirm Bed Booking"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* My bookings -- the design's full-width third section. */}
      {studentId && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            My bookings
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="w-[240px] pb-2.5 pr-4 font-medium">Reference</th>
                  <th className="w-[260px] pb-2.5 pr-4 font-medium">Room and bed</th>
                  <th className="w-[220px] pb-2.5 pr-4 font-medium">Date</th>
                  <th className="pb-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500">
                      You have not requested a bed yet.
                    </td>
                  </tr>
                )}
                {bookings.map((b) => (
                  <tr key={b.reference}>
                    <td className="py-3 pr-4 font-medium text-slate-700">
                      {b.reference}
                    </td>
                    <td className="py-3 pr-4 text-slate-700">
                      {b.bedLabel ?? "-"}
                    </td>
                    <td className="py-3 pr-4 text-slate-700">
                      {formatBookingDate(b.createdAt)}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${BOOKING_BADGE[b.status]}`}
                      >
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}