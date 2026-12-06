import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

// Mirrors MAINTENANCE_CATEGORIES in Backend/app/constants.js.
const CATEGORIES = [
  "Plumbing",
  "Electrical",
  "Furniture",
  "Cleaning",
  "Wi-Fi",
  "Other",
] as const;

type Category = (typeof CATEGORIES)[number];
type Status = "Open" | "In Progress" | "Resolved" | "Cancelled";

interface MaintenanceRequest {
  reference: string;
  title: string | null;
  category: Category;
  description: string;
  status: Status;
  roomLabel: string | null;
  createdAt: string;
}

interface RoomOption {
  id: number;
  block: string;
  inmates: { id: string }[];
}

const STATUS_BADGE: Record<Status, string> = {
  Open: "bg-[#fbdada] text-[#9b1c1c]",
  "In Progress": "bg-[#ffe9cc] text-[#8a4b00]",
  Resolved: "bg-[#ddf3e4] text-[#14602b]",
  Cancelled: "bg-slate-200 text-slate-600",
};

/** The design prints "24 Nov 2026". */
function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const FIELD_CLASS =
  "w-full rounded border border-[#8fa0b0] bg-white px-2.5 py-2.5 text-sm text-[#263238] outline-none transition-colors placeholder:text-[#5b6b77] focus:border-[#17365d]";

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex w-full flex-col gap-1">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-[#263238]">
        {label}
      </label>
      {children}
    </div>
  );
}

export default function MaintenanceRequests() {
  const studentId = useMemo(() => {
    try {
      const raw = localStorage.getItem("user");
      return raw ? String(JSON.parse(raw)?.id ?? "") : "";
    } catch {
      return "";
    }
  }, []);

  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>("Plumbing");
  const [description, setDescription] = useState("");
  const [roomId, setRoomId] = useState<string>("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [roomRes, reqRes] = await Promise.all([
        fetch(`${API_BASE_URL}/room`),
        studentId
          ? fetch(`${API_BASE_URL}/maintenance/user/${studentId}`)
          : Promise.resolve(null),
      ]);

      if (!roomRes.ok) throw new Error("Could not load rooms");
      const roomList: RoomOption[] = await roomRes.json();
      setRooms(roomList);

      // Default the room to wherever this student actually lives.
      const own = roomList.find((r) =>
        (r.inmates || []).some((i) => String(i.id) === studentId)
      );
      setRoomId((current) => current || (own ? String(own.id) : ""));

      if (reqRes) {
        if (!reqRes.ok) throw new Error("Could not load your requests");
        setRequests(await reqRes.json());
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Something went wrong.",
      });
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFeedback(null);

    if (!studentId) {
      setFeedback({
        type: "error",
        message: "Sign in before reporting a problem.",
      });
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/maintenance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: studentId,
          roomId: roomId ? Number(roomId) : null,
          title: title.trim(),
          category,
          description: description.trim(),
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error || "Could not submit the request.");

      setFeedback({
        type: "success",
        message: `Request ${payload.request?.reference ?? ""} submitted.`.trim(),
      });
      setTitle("");
      setDescription("");
      await load();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Could not submit.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = title.trim() !== "" && description.trim() !== "" && !submitting;

  return (
    <div className="min-h-full bg-[#f5f7fa] px-8 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#263238]">
            Maintenance Requests
          </h1>
          <p className="mt-0.5 text-sm text-[#5b6b77]">
            Report a room problem and follow its progress.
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

      <div className="flex flex-col gap-4 pt-[18px]">
        {/* Report a problem */}
        <section className="w-full max-w-[640px] rounded-md border border-[#dde3ea] bg-white p-[18px]">
          <h2 className="text-[15px] font-semibold text-[#263238]">
            Report a problem
          </h2>
          <form onSubmit={submit} className="mt-2.5 flex flex-col gap-2.5">
            <Field label="Request title" htmlFor="mr-title">
              <input
                id="mr-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Blocked drain in bathroom"
                maxLength={120}
                className={FIELD_CLASS}
              />
            </Field>

            <Field label="Issue category" htmlFor="mr-category">
              <select
                id="mr-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className={FIELD_CLASS}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Description of the problem" htmlFor="mr-description">
              <textarea
                id="mr-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what is wrong and where"
                rows={3}
                className={`${FIELD_CLASS} resize-y`}
              />
            </Field>

            <Field label="Room number" htmlFor="mr-room">
              <select
                id="mr-room"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className={FIELD_CLASS}
              >
                <option value="">No specific room</option>
                {rooms.map((r) => (
                  <option key={r.id} value={String(r.id)}>
                    {r.block}-{r.id}
                  </option>
                ))}
              </select>
            </Field>

            <div>
              <button
                type="submit"
                disabled={!canSubmit}
                className="rounded border border-[#17365d] bg-[#17365d] px-4 py-2.5 text-sm text-white transition-colors hover:bg-[#122c4b] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Submitting…" : "Submit request"}
              </button>
            </div>
          </form>
        </section>

        {/* Submitted requests */}
        <section className="rounded-md border border-[#dde3ea] bg-white p-[18px]">
          <h2 className="text-[15px] font-semibold text-[#263238]">
            Submitted requests
          </h2>
          <div className="mt-2.5 overflow-x-auto">
            <table className="w-full min-w-[720px] table-auto border-collapse text-left">
              <thead>
                <tr className="border-b border-[#dde3ea]">
                  <th className="w-[130px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Request ID</th>
                  <th className="w-[130px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Category</th>
                  <th className="w-[160px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Date submitted</th>
                  <th className="py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Description</th>
                  <th className="w-[140px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Status</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-sm text-[#5b6b77]">
                      Loading your requests…
                    </td>
                  </tr>
                )}
                {!loading && !studentId && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-sm text-[#5b6b77]">
                      Sign in to see your requests.
                    </td>
                  </tr>
                )}
                {!loading && studentId && requests.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-sm text-[#5b6b77]">
                      You have not reported anything yet.
                    </td>
                  </tr>
                )}
                {!loading &&
                  requests.map((r) => (
                    <tr key={r.reference} className="border-b border-[#dde3ea]">
                      <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                        {r.reference}
                      </td>
                      <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                        {r.category}
                      </td>
                      <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                        {formatDate(r.createdAt)}
                      </td>
                      <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                        {r.description}
                        {r.roomLabel && (
                          <span className="ml-1 text-[#5b6b77]">({r.roomLabel})</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-2 align-middle">
                        <span
                          className={`inline-flex shrink-0 rounded-[3px] px-2 py-0.5 text-xs font-semibold ${STATUS_BADGE[r.status]}`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
