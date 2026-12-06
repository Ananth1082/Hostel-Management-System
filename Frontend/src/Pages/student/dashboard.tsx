import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

interface Inmate {
  id: string;
  username: string;
  email?: string;
}

interface RoomItem {
  id: number;
  block: string;
  type: string;
  capacity: number;
  inmates: Inmate[];
}

interface UserProfile {
  id: string;
  username: string;
  email: string;
  programme?: string;
  level?: string;
}

interface MaintenanceItem {
  reference: string;
  title: string | null;
  description: string;
  category: string;
  status: "Open" | "In Progress" | "Resolved" | "Cancelled";
  roomLabel: string | null;
  createdAt: string;
}

interface FeeSummary {
  totalFee: number;
  amountPaid: number;
  balance: number;
  percentPaid: number;
}

interface NotificationItem {
  id: number;
  title: string;
  message: string;
  isRead?: boolean;
  createdAt?: string;
}

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080";

function getInitialUserId(): string {
  try {
    const raw = localStorage.getItem("user");
    if (!raw) return "";
    const parsed = JSON.parse(raw);
    return parsed?.id ? String(parsed.id) : "";
  } catch {
    return "";
  }
}

export function Dashboard() {
  const navigate = useNavigate();

  // Whoever is signed in, and nobody else. This used to fall back to
  // GET /api/admin/allUsers and adopt the first account in the list, so a
  // signed-out visitor was shown a real student's dashboard.
  const studentId = useMemo<string>(() => getInitialUserId(), []);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceItem[]>([]);
  const [fees, setFees] = useState<FeeSummary | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch live dashboard data for the active student
  useEffect(() => {
    let isMounted = true;

    async function loadDashboardData() {
      setLoading(true);
      setError(null);

      try {
        const roomsRes = await fetch(`${API_BASE_URL}/room`);

        if (roomsRes.ok) {
          const roomData = await roomsRes.json();
          if (isMounted) {
            setRooms(Array.isArray(roomData) ? roomData : []);
          }
        }

        if (studentId) {
          const [userRes, notifRes, maintRes, feeRes] = await Promise.all([
            fetch(`${API_BASE_URL}/api/get/user/${studentId}`),
            fetch(`${API_BASE_URL}/notification/get/${studentId}`),
            // The real maintenance feed. This card used to read
            // /clean-admin/roomservice -- cleaning bookings -- and invent a
            // status from the date, so it never showed a maintenance request.
            fetch(`${API_BASE_URL}/maintenance/user/${studentId}`),
            // Real fees, rather than a hardcoded price list with paid
            // assumed to be two thirds of it.
            fetch(`${API_BASE_URL}/fees/user/${studentId}`),
          ]);

          if (maintRes.ok) {
            const list = await maintRes.json();
            if (isMounted) setMaintenance(Array.isArray(list) ? list : []);
          }

          if (feeRes.ok) {
            const feeData = await feeRes.json();
            if (isMounted) setFees(feeData);
          }

          if (userRes.ok) {
            const userData = await userRes.json();
            if (isMounted && userData?.user) {
              setProfile(userData.user);
            }
          }

          if (notifRes.ok) {
            const notifData = await notifRes.json();
            if (isMounted && Array.isArray(notifData?.userNotifications)) {
              setNotifications(notifData.userNotifications);
            }
          }
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load dashboard data."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, [studentId]);

  const firstName = useMemo(() => {
    const name = profile?.username || "";
    return name.trim().split(/\s+/)[0] || "Student";
  }, [profile]);

  const allocation = useMemo(() => {
    if (!studentId) return null;

    for (const room of rooms) {
      const inmates = Array.isArray(room.inmates) ? room.inmates : [];
      const bedIndex = inmates.findIndex(
        (inmate) => String(inmate.id) === String(studentId)
      );

      if (bedIndex !== -1) {
        return {
          roomId: room.id,
          block: room.block,
          roomLabel: `Room ${room.block}-${room.id}`,
          bedLabel: `Bed ${bedIndex + 1}`,
          roomType: room.type || `${room.capacity}-in-a-room`,
          capacity: Number(room.capacity) || 4,
          status: "Approved",
        };
      }
    }

    return null;
  }, [rooms, studentId]);

  // Straight from /fees/user/:userId. A student with nothing billed gets
  // zeroes rather than a guess.
  const feeSummary = useMemo(
    () => ({
      paidAmount: fees?.amountPaid ?? 0,
      balanceAmount: fees?.balance ?? 0,
      paidPercentage: Math.min(100, Math.max(0, fees?.percentPaid ?? 0)),
    }),
    [fees]
  );

  // The design shows the three most recent, newest first. The API already
  // orders them, and the status is the stored one rather than a guess.
  const studentMaintenanceRequests = useMemo(
    () =>
      maintenance.slice(0, 3).map((req) => ({
        id: req.reference,
        // The design prints "Leaking tap (Plumbing)".
        issue: `${req.title || req.description} (${req.category})`,
        status: req.status,
      })),
    [maintenance]
  );

  const getStatusBadgeClasses = (status: MaintenanceItem["status"]) => {
    switch (status) {
      case "In Progress":
        return "bg-amber-100/80 text-amber-800";
      case "Resolved":
        return "bg-emerald-100/80 text-emerald-800";
      case "Cancelled":
        return "bg-slate-200 text-slate-600";
      case "Open":
      default:
        return "bg-rose-100/80 text-rose-800";
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f7fa] p-6 md:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
          Student Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Welcome back, {firstName}. Here is your hostel summary for the
          2026/27 academic year.
        </p>
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Top 3 Summary Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Student profile */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <h2 className="text-sm font-semibold text-slate-800">
            Student profile
          </h2>
          {loading && !profile ? (
            <p className="mt-3 text-xs text-slate-400">Loading profile...</p>
          ) : profile ? (
            <>
              <p className="mt-3 text-base font-bold text-slate-900">
                {profile.username}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                ID {profile.id}
                {profile.programme ? ` · ${profile.programme}` : ""}
                {profile.level ? `, ${profile.level}` : ""}
              </p>
              <p className="mt-3 text-xs text-slate-500">{profile.email}</p>
            </>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              {studentId
                ? "No student profile found in database."
                : "Sign in to see your hostel summary."}
            </p>
          )}
        </div>

        {/* Room allocation */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <h2 className="text-sm font-semibold text-slate-800">
            Room allocation
          </h2>
          {loading ? (
            <p className="mt-3 text-xs text-slate-400">Loading allocation...</p>
          ) : allocation ? (
            <>
              <p className="mt-3 text-2xl font-bold tracking-tight text-[#122e56]">
                Block {allocation.block} · {allocation.roomLabel}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {allocation.bedLabel} · {allocation.roomType}
              </p>
              <div className="mt-3">
                <span className="inline-flex items-center rounded-md bg-emerald-100/80 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  {allocation.status}
                </span>
              </div>
            </>
          ) : (
            <>
              <p className="mt-3 text-lg font-bold text-slate-800">
                No room assigned
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Book a bed to view your room allocation.
              </p>
              <button
                type="button"
                onClick={() => navigate("/user/book-bed")}
                className="mt-3 inline-flex h-8 items-center rounded-lg bg-[#122e56] px-3 text-xs font-semibold text-white hover:bg-[#0d2240]"
              >
                Book a bed
              </button>
            </>
          )}
        </div>

        {/* Hostel fees 2026/27 */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <h2 className="text-sm font-semibold text-slate-800">
            Hostel fees 2026/27
          </h2>

          <div className="mt-3 grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-slate-500">Paid</p>
              <p className="mt-0.5 text-2xl font-bold tracking-tight text-[#1b7a3d]">
                GH₵{feeSummary.paidAmount.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Balance</p>
              <p className="mt-0.5 text-2xl font-bold tracking-tight text-[#a61d24]">
                GH₵{feeSummary.balanceAmount.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-[#1b7a3d] transition-all"
              style={{ width: `${feeSummary.paidPercentage}%` }}
            />
          </div>

          <button
            type="button"
            onClick={() => navigate("/user/payments")}
            className="mt-4 inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
          >
            View instalments
          </button>
        </div>
      </div>

      {/* Bottom 2 Cards */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Recent maintenance requests */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] lg:col-span-7">
          <h2 className="text-sm font-semibold text-slate-800">
            Recent maintenance requests
          </h2>

          {studentMaintenanceRequests.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              You have not reported anything yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-2.5 pr-4 font-medium">ID</th>
                    <th className="pb-2.5 pr-4 font-medium">Issue</th>
                    <th className="pb-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentMaintenanceRequests.map((req) => (
                    <tr key={req.id}>
                      <td className="py-3 pr-4 font-medium text-slate-700">
                        {req.id}
                      </td>
                      <td className="py-3 pr-4 text-slate-700">{req.issue}</td>
                      <td className="py-3">
                        <span
                          className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                            req.status
                          )}`}
                        >
                          {req.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <button
            type="button"
            onClick={() => navigate("/user/maintenance")}
            className="mt-4 inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
          >
            Report a problem
          </button>
        </div>

        {/* Notifications and announcements */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] lg:col-span-5">
          <h2 className="text-sm font-semibold text-slate-800">
            Notifications and announcements
          </h2>

          {notifications.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              No notifications or announcements available yet.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {notifications.slice(0, 4).map((item) => (
                <div key={item.id}>
                  <p className="text-xs font-semibold text-slate-900">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    {item.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Dashboard;