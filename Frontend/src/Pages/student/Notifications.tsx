import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, MailOpen, RefreshCw, Trash2 } from "lucide-react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

interface Notification {
  id: number;
  title: string;
  message: string;
  senderId: string;
  senderName: string | null;
  senderEmail: string | null;
  isRead: boolean;
  createdAt: string;
}

type Filter = "all" | "unread";

/** The portal prints dates as "24 Nov 2026". */
function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function Notifications() {
  const studentId = useMemo(() => {
    try {
      const raw = localStorage.getItem("user");
      return raw ? String(JSON.parse(raw)?.id ?? "") : "";
    } catch {
      return "";
    }
  }, []);

  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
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
      const res = await fetch(`${API_BASE_URL}/notification/get/${studentId}`);
      if (!res.ok) throw new Error("Could not load your notifications");
      const data = await res.json();
      setItems(
        Array.isArray(data?.userNotifications) ? data.userNotifications : []
      );
    } catch (error) {
      setFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Could not load your notifications",
      });
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  // POST, not the older GET form: a read should never be able to write, and
  // a link prefetcher would otherwise empty the inbox.
  const post = async (path: string, body: unknown) => {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || "That did not work");
    return data;
  };

  const markRead = async (id: number) => {
    setBusyId(id);
    setFeedback(null);
    try {
      await post("/notification/markRead", { id });
      // Patch in place rather than refetching the whole list, so the row
      // does not jump while being read.
      setItems((current) =>
        current.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    } catch (error) {
      setFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "That did not work",
      });
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (id: number) => {
    setBusyId(id);
    setFeedback(null);
    try {
      await post("/notification/delete", { id });
      setItems((current) => current.filter((n) => n.id !== id));
      setFeedback({ type: "success", message: "Notification deleted" });
    } catch (error) {
      setFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "That did not work",
      });
    } finally {
      setBusyId(null);
    }
  };

  const markAllRead = async () => {
    setBulkBusy(true);
    setFeedback(null);
    try {
      const data = await post("/notification/markAllRead", {
        recipientId: studentId,
      });
      setItems((current) => current.map((n) => ({ ...n, isRead: true })));
      setFeedback({ type: "success", message: data.message });
    } catch (error) {
      setFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "That did not work",
      });
    } finally {
      setBulkBusy(false);
    }
  };

  const unread = items.filter((n) => !n.isRead).length;
  const shown = filter === "unread" ? items.filter((n) => !n.isRead) : items;

  return (
    <div className="min-h-full bg-[#f5f7fa] px-8 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#263238]">Notifications</h1>
          <p className="mt-0.5 text-sm text-[#5b6b77]">
            Messages from the hostel office.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={markAllRead}
            disabled={bulkBusy || unread === 0}
            className="inline-flex items-center gap-1.5 rounded border border-[#dde3ea] bg-white px-3 py-1.5 text-xs font-medium text-[#5b6b77] transition-colors hover:bg-[#eaf2f8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <MailOpen className="h-3.5 w-3.5" />
            {bulkBusy ? "Marking…" : "Mark all as read"}
          </button>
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
          Sign in to see your notifications.
        </p>
      )}

      {studentId && (
        <div className="flex flex-col gap-4 pt-[18px]">
          <div className="flex flex-wrap items-center gap-2">
            {(["all", "unread"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                  filter === f
                    ? "border-[#17365d] bg-[#17365d] text-white"
                    : "border-[#dde3ea] bg-white text-[#5b6b77] hover:bg-[#eaf2f8]"
                }`}
              >
                {f === "all" ? `All (${items.length})` : `Unread (${unread})`}
              </button>
            ))}
          </div>

          {loading && (
            <p className="rounded-md border border-[#dde3ea] bg-white p-[18px] text-sm text-[#5b6b77]">
              Loading your notifications…
            </p>
          )}

          {!loading && shown.length === 0 && (
            <p className="rounded-md border border-[#dde3ea] bg-white p-[18px] text-sm text-[#5b6b77]">
              {filter === "unread"
                ? "Nothing unread. You are all caught up."
                : "You have no notifications."}
            </p>
          )}

          {!loading &&
            shown.map((n) => (
              <article
                key={n.id}
                className={`rounded-md border bg-white p-[18px] ${
                  n.isRead ? "border-[#dde3ea]" : "border-l-4 border-[#dde3ea] border-l-[#17365d]"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-px flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[15px] font-semibold text-[#263238]">
                        {n.title}
                      </h2>
                      {!n.isRead && (
                        <span className="inline-flex shrink-0 rounded-[3px] bg-[#eaf2f8] px-2 py-0.5 text-xs font-semibold text-[#17365d]">
                          New
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[#5b6b77]">
                      {n.senderName || n.senderId} · {formatDate(n.createdAt)}
                    </p>
                    <p className="mt-2 whitespace-pre-line text-sm text-[#263238]">
                      {n.message}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markRead(n.id)}
                        disabled={busyId === n.id}
                        className="rounded border border-[#dde3ea] bg-white px-3 py-1.5 text-xs font-medium text-[#5b6b77] transition-colors hover:bg-[#eaf2f8] disabled:opacity-50"
                      >
                        Mark as read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => remove(n.id)}
                      disabled={busyId === n.id}
                      aria-label={`Delete notification: ${n.title}`}
                      className="inline-flex items-center gap-1.5 rounded border border-[#9b1c1c] px-3 py-1.5 text-xs font-medium text-[#9b1c1c] transition-colors hover:bg-[#fbdada] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            ))}
        </div>
      )}
    </div>
  );
}
