import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BedDouble,
  Bell,
  CalendarCheck2,
  CreditCard,
  DoorOpen,
  Wrench,
  ArrowRight,
  CheckCircle2,
  Clock,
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

interface NotificationItem {
  id: number;
  title: string;
  message: string;
  senderId?: string;
  senderName?: string;
  isRead: boolean;
  createdAt: string;
}

interface StoredUser {
  id?: string;
  username?: string;
  email?: string;
}

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080";

export function Dashboard() {
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [selectedNotification, setSelectedNotification] =
    useState<NotificationItem | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const currentUser: StoredUser = useMemo(() => {
    try {
      const raw = localStorage.getItem("user");
      if (!raw) return { username: "Student" };
      return JSON.parse(raw);
    } catch {
      return { username: "Student" };
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadDashboardData() {
      setLoading(true);
      try {
        const roomsRes = await fetch(`${API_BASE_URL}/room`);
        if (roomsRes.ok) {
          const roomData: RoomItem[] = await roomsRes.json();
          if (isMounted) setRooms(Array.isArray(roomData) ? roomData : []);
        }
      } catch (err) {
        console.error("Failed to fetch rooms for dashboard:", err);
      }

      if (currentUser.id) {
        try {
          const notifRes = await fetch(
            `${API_BASE_URL}/notification/get/${currentUser.id}`
          );
          if (notifRes.ok) {
            const notifData = await notifRes.json();
            const list = Array.isArray(notifData.userNotifications)
              ? notifData.userNotifications
              : [];
            if (isMounted) {
              setNotifications(list);
              if (list.length > 0) {
                setSelectedNotification(list[0]);
              }
            }
          }
        } catch (err) {
          console.error("Failed to fetch notifications:", err);
        }
      }

      if (isMounted) setLoading(false);
    }

    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, [currentUser.id]);

  const stats = useMemo(() => {
    let totalBeds = 0;
    let availableBeds = 0;
    let assignedRoom: RoomItem | null = null;

    for (const room of rooms) {
      const capacity = Number(room.capacity) || 0;
      const inmates = Array.isArray(room.inmates) ? room.inmates : [];
      const free =
        typeof room.availableBeds === "number"
          ? room.availableBeds
          : Math.max(capacity - inmates.length, 0);

      totalBeds += capacity;
      availableBeds += free;

      if (
        currentUser.id &&
        inmates.some((m) => String(m.id) === String(currentUser.id))
      ) {
        assignedRoom = room;
      }
    }

    return {
      totalRooms: rooms.length,
      totalBeds,
      availableBeds,
      assignedRoom,
    };
  }, [rooms, currentUser.id]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  return (
    <div className="min-h-screen bg-slate-50/70 p-6 md:p-8">
      {/* Top Welcome Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Student Dashboard
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {currentUser.username || "Student"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {currentUser.id
              ? `Student ID: ${currentUser.id} · `
              : ""}
            Manage your room allocation, bed bookings, maintenance requests, and
            hostel fees.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/user/rooms"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            <DoorOpen className="h-4 w-4" />
            Browse Rooms
          </Link>
          <Link
            to="/user/book-bed"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#122e56] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0d2240]"
          >
            <BedDouble className="h-4 w-4" />
            Book a Bed
          </Link>
        </div>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              My Room Allocation
            </span>
            <div className="rounded-lg bg-blue-50 p-2 text-[#122e56]">
              <DoorOpen className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-xl font-bold text-slate-900">
            {loading
              ? "Loading..."
              : stats.assignedRoom
              ? `Room ${stats.assignedRoom.block}-${stats.assignedRoom.id}`
              : "Not Assigned"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.assignedRoom
              ? `Block ${stats.assignedRoom.block} · ${stats.assignedRoom.type}`
              : "Select an available room to book"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Available Beds
            </span>
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
              <BedDouble className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-xl font-bold text-slate-900">
            {loading
              ? "..."
              : `${stats.availableBeds} / ${stats.totalBeds} beds`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across {stats.totalRooms} hostel rooms
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Hostel Fee Status
            </span>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-700">
              <CreditCard className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-xl font-bold text-slate-900">GH₵ 2,400.00</p>
          <p className="mt-1 text-xs text-slate-500">
            Academic Year 2026/2027
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Notifications
            </span>
            <div className="rounded-lg bg-slate-100 p-2 text-slate-700">
              <Bell className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-xl font-bold text-slate-900">
            {unreadCount} unread
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {notifications.length} total messages
          </p>
        </div>
      </div>

      {/* Main Two-Column Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 Columns: Room Allocation & Quick Portal Actions */}
        <div className="space-y-6 lg:col-span-2">
          {/* Room & Roommates Summary Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Room & Roommate Details
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Your current residential assignment and roommates
                </p>
              </div>
              <Link
                to="/user/rooms"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#122e56] hover:underline"
              >
                View all rooms
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {stats.assignedRoom ? (
              <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Room {stats.assignedRoom.block}-{stats.assignedRoom.id}
                    </p>
                    <p className="text-xs text-slate-500">
                      Block {stats.assignedRoom.block} ·{" "}
                      {stats.assignedRoom.type} · Capacity{" "}
                      {stats.assignedRoom.capacity}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Assigned
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-semibold text-slate-700">
                    Roommates
                  </p>
                  <ul className="mt-2 divide-y divide-slate-200/70 rounded-lg border border-slate-200 bg-white px-3">
                    {stats.assignedRoom.inmates.map((inmate) => (
                      <li
                        key={inmate.id}
                        className="flex items-center justify-between py-2 text-xs"
                      >
                        <span className="font-medium text-slate-800">
                          {inmate.username}
                        </span>
                        <span className="text-slate-400">{inmate.id}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-col items-start justify-between gap-4 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-5 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    You do not have an active room booking yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Browse available rooms across Blocks A, B, and C and reserve
                    a bed for the semester.
                  </p>
                </div>
                <Link
                  to="/user/rooms"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#122e56] px-4 text-xs font-semibold text-white hover:bg-[#0d2240]"
                >
                  Choose a Room
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>

          {/* Quick Portal Actions Grid */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Quick Actions
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Jump directly to common student hostel services
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Link
                to="/user/book-bed"
                className="flex items-start gap-3 rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-[#122e56] hover:bg-slate-50"
              >
                <div className="rounded-lg bg-blue-50 p-2 text-[#122e56]">
                  <BedDouble className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Book a Bed
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Reserve an open bed in your preferred block
                  </p>
                </div>
              </Link>

              <Link
                to="/user/bookings"
                className="flex items-start gap-3 rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-[#122e56] hover:bg-slate-50"
              >
                <div className="rounded-lg bg-indigo-50 p-2 text-indigo-700">
                  <CalendarCheck2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    My Bookings
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Check reservation status and booking history
                  </p>
                </div>
              </Link>

              <Link
                to="/user/services"
                className="flex items-start gap-3 rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-[#122e56] hover:bg-slate-50"
              >
                <div className="rounded-lg bg-amber-50 p-2 text-amber-700">
                  <Wrench className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Maintenance Requests
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Report electrical, plumbing, or furniture issues
                  </p>
                </div>
              </Link>

              <Link
                to="/user/payments"
                className="flex items-start gap-3 rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-[#122e56] hover:bg-slate-50"
              >
                <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
                  <CreditCard className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Fee Payments
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    View hostel fee breakdown and payment receipts
                  </p>
                </div>
              </Link>
            </div>
          </div>
        </div>

        {/* Right Column: Recent Notifications */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Notifications
            </h2>
            <Link
              to="/user/notifications"
              className="text-xs font-semibold text-[#122e56] hover:underline"
            >
              See all
            </Link>
          </div>

          {notifications.length === 0 ? (
            <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/70 p-4 text-xs text-slate-500">
              <p className="font-medium text-slate-700">No announcements yet</p>
              <p className="mt-1">
                Hostel notices, booking updates, and maintenance alerts will
                appear here.
              </p>
            </div>
          ) : (
            <>
              <ul className="mt-3 divide-y divide-slate-100">
                {notifications.slice(0, 5).map((item) => {
                  const isSelected = selectedNotification?.id === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedNotification(item)}
                        className={`w-full rounded-lg px-2.5 py-2.5 text-left transition-colors ${
                          isSelected ? "bg-slate-100" : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {item.title}
                          </span>
                          {!item.isRead && (
                            <span className="h-2 w-2 rounded-full bg-[#122e56]" />
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                          {item.message}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
                          <Clock className="h-3 w-3" />
                          {new Date(item.createdAt).toLocaleDateString()}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {selectedNotification && (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                  <p className="text-xs font-semibold text-slate-900">
                    {selectedNotification.title}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {selectedNotification.message}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default Dashboard;