import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

interface Profile {
  id: string;
  username: string | null;
  email: string | null;
  roles: string[];
  room: {
    id: number;
    block: string;
    label: string;
    capacity: number;
    type: string;
  } | null;
  bed: { id: number; bedNumber: number; status: string } | null;
  roommates: { id: string; username: string | null }[];
  activity: {
    bookings: number;
    maintenanceRequests: number;
    unreadNotifications: number;
  };
}

/** The role slugs the database stores, in the words the portal uses. */
const ROLE_LABEL: Record<string, string> = {
  user: "Student",
  admin: "Hostel administrator",
  "mess-admin": "Mess administrator",
  "clean-admin": "Cleaning administrator",
};

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-[#dde3ea] py-2.5 last:border-b-0">
      <span className="w-[160px] shrink-0 text-xs font-semibold text-[#5b6b77]">
        {label}
      </span>
      <span className="min-w-px flex-1 text-sm text-[#263238]">{value}</span>
    </div>
  );
}

export default function Profile() {
  const studentId = useMemo(() => {
    try {
      const raw = localStorage.getItem("user");
      return raw ? String(JSON.parse(raw)?.id ?? "") : "";
    } catch {
      return "";
    }
  }, []);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!studentId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`${API_BASE_URL}/profile/${studentId}`);
      if (!res.ok) throw new Error("Could not load your profile");
      setProfile(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your profile");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  // Two initials for the avatar; falls back to the student number when the
  // account has no name on it.
  const initials = useMemo(() => {
    const source = profile?.username || profile?.id || "";
    const parts = source.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return source.slice(0, 2).toUpperCase();
  }, [profile]);

  return (
    <div className="min-h-full bg-[#f5f7fa] px-8 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#263238]">Profile</h1>
          <p className="mt-0.5 text-sm text-[#5b6b77]">
            Your account details and where you are housed.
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

      {error && (
        <div className="mt-4 flex items-start gap-3 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p className="font-medium">{error}</p>
        </div>
      )}

      {!loading && !studentId && (
        <p className="mt-6 text-sm text-[#5b6b77]">Sign in to see your profile.</p>
      )}

      {loading && (
        <p className="mt-6 text-sm text-[#5b6b77]">Loading your profile…</p>
      )}

      {!loading && profile && (
        <div className="flex flex-col gap-4 pt-[18px]">
          {/* Identity */}
          <section className="rounded-md border border-[#dde3ea] bg-white p-[18px]">
            <div className="flex flex-wrap items-center gap-4">
              <div
                aria-hidden="true"
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#17365d] text-xl font-bold text-white"
              >
                {initials}
              </div>
              <div className="min-w-px flex-1">
                <p className="text-[18px] font-bold text-[#263238]">
                  {profile.username || profile.id}
                </p>
                <p className="text-sm text-[#5b6b77]">{profile.email || "No email on file"}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {profile.roles.length === 0 && (
                    <span className="inline-flex rounded-[3px] bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-600">
                      No role assigned
                    </span>
                  )}
                  {profile.roles.map((r) => (
                    <span
                      key={r}
                      className="inline-flex rounded-[3px] bg-[#eaf2f8] px-2 py-0.5 text-xs font-semibold text-[#17365d]"
                    >
                      {ROLE_LABEL[r] || r}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <Row label="Student number" value={profile.id} />
              <Row label="Full name" value={profile.username || "—"} />
              <Row label="Email" value={profile.email || "—"} />
            </div>

            <p className="mt-3 text-xs text-[#5b6b77]">
              To correct any of these, contact the hostel office — the portal
              has no endpoint for editing an account.
            </p>
          </section>

          {/* Accommodation */}
          <section className="rounded-md border border-[#dde3ea] bg-white p-[18px]">
            <h2 className="text-[15px] font-semibold text-[#263238]">
              Accommodation
            </h2>
            {profile.room ? (
              <div className="mt-2.5">
                <Row label="Room" value={profile.room.label} />
                <Row label="Block" value={profile.room.block} />
                <Row label="Room type" value={profile.room.type} />
                <Row
                  label="Bed"
                  value={
                    profile.bed ? `Bed ${profile.bed.bedNumber}` : "Not assigned"
                  }
                />
                <Row
                  label="Occupancy"
                  value={`${profile.roommates.length + 1} of ${profile.room.capacity}`}
                />
                <Row
                  label="Roommates"
                  value={
                    profile.roommates.length === 0
                      ? "You have the room to yourself"
                      : profile.roommates
                          .map((m) => m.username || m.id)
                          .join(", ")
                  }
                />
              </div>
            ) : (
              <div className="mt-2.5">
                <p className="text-sm text-[#5b6b77]">
                  You have not been allocated a room yet.
                </p>
                <Link
                  to="/user/book-bed"
                  className="mt-2.5 inline-block rounded border border-[#17365d] bg-[#17365d] px-4 py-2 text-sm text-white transition-colors hover:bg-[#122c4b]"
                >
                  Book a bed
                </Link>
              </div>
            )}
          </section>

          {/* Activity */}
          <section className="rounded-md border border-[#dde3ea] bg-white p-[18px]">
            <h2 className="text-[15px] font-semibold text-[#263238]">Activity</h2>
            <div className="mt-2.5 flex flex-wrap items-start gap-4">
              <Link
                to="/user/bookings"
                className="flex min-w-[180px] flex-1 flex-col gap-2.5 rounded-md border border-[#dde3ea] p-[18px] transition-colors hover:bg-[#eaf2f8]"
              >
                <span className="text-sm text-[#5b6b77]">Booking requests</span>
                <span className="text-[24px] font-bold text-[#17365d]">
                  {profile.activity.bookings}
                </span>
              </Link>
              <Link
                to="/user/maintenance"
                className="flex min-w-[180px] flex-1 flex-col gap-2.5 rounded-md border border-[#dde3ea] p-[18px] transition-colors hover:bg-[#eaf2f8]"
              >
                <span className="text-sm text-[#5b6b77]">Maintenance requests</span>
                <span className="text-[24px] font-bold text-[#17365d]">
                  {profile.activity.maintenanceRequests}
                </span>
              </Link>
              <Link
                to="/user/notifications"
                className="flex min-w-[180px] flex-1 flex-col gap-2.5 rounded-md border border-[#dde3ea] p-[18px] transition-colors hover:bg-[#eaf2f8]"
              >
                <span className="text-sm text-[#5b6b77]">Unread notifications</span>
                <span className="text-[24px] font-bold text-[#8a4b00]">
                  {profile.activity.unreadNotifications}
                </span>
              </Link>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
