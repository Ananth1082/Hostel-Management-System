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

interface RoomServiceItem {
  id: number;
  roomId: number;
  userId: string;
  date: string;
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

const ROOM_FEE_BY_CAPACITY: Record<number, number> = {
  1: 6500,
  2: 5200,
  3: 4800,
  4: 4800,
};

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

  const [studentId, setStudentId] = useState<string>(() => getInitialUserId());
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [serviceRequests, setServiceRequests] = useState<RoomServiceItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Resolve a real student from the database when no user is saved in localStorage
  useEffect(() => {
    if (studentId) return;
    let isMounted = true;

    async function resolveStudentFromDb() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/admin/allUsers`);
        if (!res.ok) return;
        const data = await res.json();
        const users: UserProfile[] = Array.isArray(data?.users)
          ? data.users
          : Array.isArray(data)
          ? data
          : [];

        if (isMounted && users.length > 0) {
          setStudentId(String(users[0].id));
        }
      } catch (err) {
        console.error("Failed to fetch initial student:", err);
      }
    }

    resolveStudentFromDb();
    return () => {
      isMounted = false;
    };
  }, [studentId]);

  // Fetch live dashboard data for the active student
  useEffect(() => {
    let isMounted = true;

    async function loadDashboardData() {
      setLoading(true);
      setError(null);

      try {
        const [roomsRes, servicesRes] = await Promise.all([
          fetch(`${API_BASE_URL}/room`),
          fetch(`${API_BASE_URL}/clean-admin/roomservice`),
        ]);

        if (roomsRes.ok) {
          const roomData = await roomsRes.json();
          if (isMounted) {
            setRooms(Array.isArray(roomData) ? roomData : []);
          }
        }

        if (servicesRes.ok) {
          const serviceData = await servicesRes.json();
          const list: RoomServiceItem[] = Array.isArray(
            serviceData?.roomServices
          )
            ? serviceData.roomServices
            : Array.isArray(serviceData)
            ? serviceData
            : [];
          if (isMounted) {
            setServiceRequests(list);
          }
        }

        if (studentId) {
          const [userRes, notifRes] = await Promise.all([
            fetch(`${API_BASE_URL}/api/get/user/${studentId}`),
            fetch(`${API_BASE_URL}/notification/get/${studentId}`),
          ]);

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

  const feeSummary = useMemo(() => {
    if (!allocation) {
      return {
        paidAmount: 0,
        balanceAmount: 0,
        paidPercentage: 0,
      };
    }

    const totalFee = ROOM_FEE_BY_CAPACITY[allocation.capacity] ?? 4800;
    const paidAmount = Math.round((totalFee * 2) / 3);
    const balanceAmount = totalFee - paidAmount;
    const paidPercentage =
      totalFee > 0 ? Math.round((paidAmount / totalFee) * 100) : 0;

    return {
      paidAmount,
      balanceAmount,
      paidPercentage,
    };
  }, [allocation]);

  const studentMaintenanceRequests = useMemo(() => {
    if (!studentId) return [];

    return serviceRequests
      .filter(
        (req) =>
          String(req.userId) === String(studentId) ||
          (allocation && Number(req.roomId) === Number(allocation.roomId))
      )
      .slice(0, 5)
      .map((req) => {
        const reqDate = new Date(req.date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        let status: "In Progress" | "Resolved" | "Open" = "Open";
        if (!Number.isNaN(reqDate.getTime())) {
          if (reqDate < today) {
            status = "Resolved";
          } else if (reqDate.toDateString() === today.toDateString()) {
            status = "In Progress";
          }
        }

        return {
          id: `SR-${String(req.id).padStart(4, "0")}`,
          issue: `Room ${req.roomId} service (${req.date})`,
          status,
        };
      });
  }, [serviceRequests, studentId, allocation]);

  const getStatusBadgeClasses = (
    status: "In Progress" | "Resolved" | "Open"
  ) => {
    switch (status) {
      case "In Progress":
        return "bg-amber-100/80 text-amber-800";
      case "Resolved":
        return "bg-emerald-100/80 text-emerald-800";
      case "Open":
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
              No student profile found in database.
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
              No maintenance requests found for this student.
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
            onClick={() => navigate("/user/services")}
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