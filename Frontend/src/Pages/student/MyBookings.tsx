import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

// Mirrors BOOKING_STATUSES in Backend/app/constants.js.
type BookingStatus =
  | "Pending"
  | "Approved"
  | "Rejected"
  | "Cancelled";

interface Booking {
  reference: string;
  status: BookingStatus;
  roomId: number;
  bedId: number;
  roomLabel: string | null;
  bedLabel: string | null;
  bedNumber: number | null;
  academicYear: string;
  semester: string | null;
  createdAt: string;
  decidedAt: string | null;
  decisionNote: string | null;
}

const STATUS_BADGE: Record<BookingStatus, string> = {
  Pending: "bg-[#ffe9cc] text-[#8a4b00]",
  Approved: "bg-[#ddf3e4] text-[#14602b]",
  Rejected: "bg-[#fbdada] text-[#9b1c1c]",
  Cancelled: "bg-slate-200 text-slate-600",
};

/** The portal prints dates as "24 Nov 2026". */
function formatDate(iso: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function MyBookings() {
  const studentId = useMemo(() => {
    try {
      const raw = localStorage.getItem("user");
      return raw ? String(JSON.parse(raw)?.id ?? "") : "";
    } catch {
      return "";
    }
  }, []);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyRef, setBusyRef] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const load = useCallback(async () => {
    if (!studentId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/booking/user/${studentId}`);
      if (!res.ok) throw new Error("Could not load your bookings");
      setBookings(await res.json());
    } catch (error) {
      setFeedback({
        type: "error",
        message:
          error instanceof Error ? error.message : "Could not load your bookings",
      });
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  const cancel = async (reference: string) => {
    setBusyRef(reference);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/booking/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Sending userId makes the backend refuse a reference that belongs
        // to somebody else, rather than trusting whatever is typed.
        body: JSON.stringify({ reference, userId: studentId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Could not cancel the request");
      setFeedback({ type: "success", message: data.message });
      await load();
    } catch (error) {
      setFeedback({
        type: "error",
        message:
          error instanceof Error ? error.message : "Could not cancel the request",
      });
    } finally {
      setBusyRef(null);
    }
  };

  const active = bookings.find((b) => b.status === "Approved") || null;
  const pending = bookings.filter((b) => b.status === "Pending").length;

  return (
    <div className="min-h-full bg-[#f5f7fa] px-8 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#263238]">My Bookings</h1>
          <p className="mt-0.5 text-sm text-[#5b6b77]">
            Your bed requests and where they stand.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded border border-[#dde3ea] bg-white px-3 py-1.5 text-xs font-medium text-[#5b6b77] transition-colors hover:bg-[#eaf2f8] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {feedback && (
        <div
          className={`mt-4 flex items-start gap-3 rounded-md border p-3 text-sm ${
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
          <p className="font-medium">{feedback.message}</p>
        </div>
      )}

      {!loading && !studentId && (
        <p className="mt-6 text-sm text-[#5b6b77]">
          Sign in to see your bookings.
        </p>
      )}

      {studentId && (
        <div className="flex flex-col gap-4 pt-[18px]">
          {/* Where you are now */}
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex min-w-px flex-1 flex-col gap-2.5 rounded-md border border-[#dde3ea] bg-white p-[18px]">
              <p className="text-sm text-[#5b6b77]">Current bed</p>
              <p className="text-[24px] font-bold text-[#17365d]">
                {active?.bedLabel ?? "None"}
              </p>
            </div>
            <div className="flex min-w-px flex-1 flex-col gap-2.5 rounded-md border border-[#dde3ea] bg-white p-[18px]">
              <p className="text-sm text-[#5b6b77]">Awaiting a decision</p>
              <p className="text-[24px] font-bold text-[#8a4b00]">{pending}</p>
            </div>
            <div className="flex min-w-px flex-1 flex-col gap-2.5 rounded-md border border-[#dde3ea] bg-white p-[18px]">
              <p className="text-sm text-[#5b6b77]">Requests made</p>
              <p className="text-[24px] font-bold text-[#263238]">
                {bookings.length}
              </p>
            </div>
          </div>

          {/* The requests themselves */}
          <section className="rounded-md border border-[#dde3ea] bg-white p-[18px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-[#263238]">
                Booking requests
              </h2>
              <Link
                to="/user/book-bed"
                className="rounded border border-[#17365d] bg-[#17365d] px-4 py-2 text-sm text-white transition-colors hover:bg-[#122c4b]"
              >
                Book a bed
              </Link>
            </div>

            <div className="mt-2.5 overflow-x-auto">
              <table className="w-full min-w-[840px] table-auto border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#dde3ea]">
                    <th className="w-[150px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Reference</th>
                    <th className="w-[180px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Bed</th>
                    <th className="w-[140px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Requested</th>
                    <th className="w-[140px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Decided</th>
                    <th className="w-[130px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Academic year</th>
                    <th className="w-[120px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Status</th>
                    <th className="w-[110px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-sm text-[#5b6b77]">
                        Loading your bookings…
                      </td>
                    </tr>
                  )}
                  {!loading && bookings.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-sm text-[#5b6b77]">
                        You have not requested a bed yet.
                      </td>
                    </tr>
                  )}
                  {!loading &&
                    bookings.map((b) => (
                      <tr key={b.reference} className="border-b border-[#dde3ea]">
                        <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                          {b.reference}
                        </td>
                        <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                          {b.bedLabel ?? "-"}
                        </td>
                        <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                          {formatDate(b.createdAt)}
                        </td>
                        <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                          {formatDate(b.decidedAt)}
                        </td>
                        <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                          {b.academicYear}
                          {b.semester ? `, ${b.semester}` : ""}
                        </td>
                        <td className="py-2.5 pr-2 align-middle">
                          <span
                            className={`inline-flex shrink-0 rounded-[3px] px-2 py-0.5 text-xs font-semibold ${STATUS_BADGE[b.status]}`}
                          >
                            {b.status}
                          </span>
                          {b.status === "Rejected" && b.decisionNote && (
                            <p className="mt-1 text-xs text-[#5b6b77]">
                              {b.decisionNote}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 pr-2 align-middle">
                          {/* Only a pending request can be withdrawn; the
                              backend enforces the same rule. */}
                          {b.status === "Pending" ? (
                            <button
                              type="button"
                              onClick={() => cancel(b.reference)}
                              disabled={busyRef === b.reference}
                              className="rounded border border-[#9b1c1c] px-3 py-1.5 text-xs font-medium text-[#9b1c1c] transition-colors hover:bg-[#fbdada] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {busyRef === b.reference ? "Cancelling…" : "Cancel"}
                            </button>
                          ) : (
                            <span className="text-xs text-[#5b6b77]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
