import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Users,
  DoorOpen,
  BedDouble,
  BedSingle,
  ClipboardList,
  Wrench,
} from "lucide-react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

/* ---------------------------------------------------------------- types */

interface Stats {
  totalStudents: number;
  totalRooms: number;
  availableBeds: number;
  occupiedBeds: number;
  reservedBeds: number;
  pendingBookings: number;
  openMaintenance: number;
}

type BookingStatus = "Pending" | "Approved" | "Rejected" | "Cancelled";

interface BookingRequest {
  reference: string;
  status: BookingStatus;
  bedLabel: string | null;
  createdAt: string;
  student: { id: string; username: string | null } | null;
}

type MaintenanceStatus = "Open" | "In Progress" | "Resolved" | "Cancelled";

interface MaintenanceRequest {
  reference: string;
  status: MaintenanceStatus;
  issue: string;
  createdAt: string;
  student: { id: string; username: string | null } | null;
}

interface RoleSummary {
  id: number;
  name: string;
  accounts: number;
}

/* ------------------------------------------------- presentation mapping */

// The design names roles in human terms; the database stores the slugs.
const ROLE_COPY: Record<string, { label: string; access: string }> = {
  user: {
    label: "Student",
    access: "Rooms, bed booking, own fees, own maintenance requests",
  },
  admin: {
    label: "Hostel Administrator",
    access: "Bookings, bed assignment, fees, student accounts, roles",
  },
  "clean-admin": {
    label: "Cleaning Staff",
    access: "Cleaning and maintenance tickets only",
  },
  "mess-admin": {
    label: "Mess Administrator",
    access: "Mess lists and meal plan status only",
  },
};

const BOOKING_BADGE: Record<BookingStatus, string> = {
  Pending: "bg-[#ffe9cc] text-[#8a4b00]",
  Approved: "bg-[#ddf3e4] text-[#14602b]",
  Rejected: "bg-[#fbdada] text-[#9b1c1c]",
  Cancelled: "bg-slate-200 text-slate-600",
};

const MAINTENANCE_BADGE: Record<MaintenanceStatus, string> = {
  Open: "bg-[#fbdada] text-[#9b1c1c]",
  "In Progress": "bg-[#ffe9cc] text-[#8a4b00]",
  Resolved: "bg-[#ddf3e4] text-[#14602b]",
  Cancelled: "bg-slate-200 text-slate-600",
};

/* ------------------------------------------------------------ fragments */

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 rounded-[3px] px-2 py-0.5 text-xs font-semibold ${className}`}
    >
      {children}
    </span>
  );
}

function KpiCard({
  label,
  value,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: number | string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "warn" | "alert";
}) {
  const valueTone =
    tone === "warn"
      ? "text-[#8a4b00]"
      : tone === "alert"
        ? "text-[#9b1c1c]"
        : "text-[#17365d]";

  return (
    <div className="flex flex-1 flex-col gap-2.5 rounded-md border border-[#dde3ea] bg-white p-[18px]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-[#5b6b77]">{label}</p>
        <Icon className="h-4 w-4 shrink-0 text-[#9aa7b2]" />
      </div>
      <p className={`text-2xl font-bold ${valueTone}`}>{value}</p>
    </div>
  );
}

function PrimaryButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="shrink-0 rounded border border-[#17365d] bg-[#17365d] px-2.5 py-1.5 text-[13px] text-white transition-colors hover:bg-[#122c4b] disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function GhostButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="shrink-0 rounded border border-[#17365d] bg-white px-2.5 py-1.5 text-[13px] text-[#17365d] transition-colors hover:bg-[#eaf2f8] disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-1 flex-col gap-2.5 rounded-md border border-[#dde3ea] bg-white p-[18px]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-[#263238]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function EmptyRow({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="py-6 text-center text-sm text-[#5b6b77]">
        {children}
      </td>
    </tr>
  );
}

/* ---------------------------------------------------------------- page */

export default function AdminManagement() {
  const navigate = useNavigate();

  const [stats, setStats] = useState<Stats | null>(null);
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRequest[]>([]);
  const [roles, setRoles] = useState<RoleSummary[]>([]);

  const [loading, setLoading] = useState(true);
  const [busyRef, setBusyRef] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const adminId = useMemo(() => {
    try {
      const raw = localStorage.getItem("user");
      return raw ? (JSON.parse(raw)?.id ?? null) : null;
    } catch {
      return null;
    }
  }, []);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [statsRes, bookingRes, maintRes, rolesRes] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/stats`),
        fetch(`${API_BASE_URL}/admin/booking/requests`),
        fetch(`${API_BASE_URL}/admin/maintenance`),
        fetch(`${API_BASE_URL}/admin/roles`),
      ]);

      if (!statsRes.ok || !bookingRes.ok || !maintRes.ok || !rolesRes.ok) {
        throw new Error("One or more admin endpoints failed");
      }

      setStats(await statsRes.json());
      setBookings(await bookingRes.json());
      setMaintenance(await maintRes.json());
      setRoles(await rolesRes.json());
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not load the admin overview.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const act = useCallback(
    async (reference: string, url: string, body: object, success: string) => {
      try {
        setBusyRef(reference);
        setFeedback(null);
        const res = await fetch(`${API_BASE_URL}${url}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(payload.error || "The request was rejected.");
        }
        setFeedback({ type: "success", message: success });
        await loadAll();
      } catch (err) {
        setFeedback({
          type: "error",
          message: err instanceof Error ? err.message : "Action failed.",
        });
      } finally {
        setBusyRef(null);
      }
    },
    [loadAll]
  );

  const pendingBookings = bookings.filter((b) => b.status === "Pending");
  const approvedBookings = bookings.filter((b) => b.status === "Approved");
  // Pending first, then currently-held beds; settled rows stay out of the way.
  const visibleBookings = [...pendingBookings, ...approvedBookings];

  const openMaintenance = maintenance.filter(
    (m) => m.status === "Open" || m.status === "In Progress"
  );

  return (
    <div className="min-h-full bg-[#f5f7fa] px-8 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#263238]">
            Admin Management
          </h1>
          <p className="mt-0.5 text-sm text-[#5b6b77]">
            Hostel office overview: bookings, maintenance, accounts and roles.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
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
        {/* KPIs */}
        <div className="flex flex-col gap-4 sm:flex-row">
          <KpiCard label="Total students" value={stats?.totalStudents ?? "—"} icon={Users} />
          <KpiCard label="Total rooms" value={stats?.totalRooms ?? "—"} icon={DoorOpen} />
          <KpiCard label="Available beds" value={stats?.availableBeds ?? "—"} icon={BedSingle} />
        </div>
        <div className="flex flex-col gap-4 sm:flex-row">
          <KpiCard label="Occupied beds" value={stats?.occupiedBeds ?? "—"} icon={BedDouble} />
          <KpiCard
            label="Pending bookings"
            value={stats?.pendingBookings ?? "—"}
            icon={ClipboardList}
            tone="warn"
          />
          <KpiCard
            label="Open maintenance requests"
            value={stats?.openMaintenance ?? "—"}
            icon={Wrench}
            tone="alert"
          />
        </div>

        {/* Booking requests + Maintenance requests */}
        <div className="flex flex-col gap-4 xl:flex-row">
          <Panel title="Booking requests">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] table-auto border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#dde3ea]">
                    <th className="py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Student</th>
                    <th className="py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Bed</th>
                    <th className="py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Status</th>
                    <th className="py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <EmptyRow colSpan={4}>Loading booking requests…</EmptyRow>
                  )}
                  {!loading && visibleBookings.length === 0 && (
                    <EmptyRow colSpan={4}>No open booking requests.</EmptyRow>
                  )}
                  {!loading &&
                    visibleBookings.map((b) => {
                      const busy = busyRef === b.reference;
                      return (
                        <tr key={b.reference} className="border-b border-[#dde3ea]">
                          <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                            {b.student?.username ?? b.student?.id ?? "—"}
                          </td>
                          <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                            {b.bedLabel ?? "—"}
                          </td>
                          <td className="py-2.5 pr-2 align-middle">
                            <Badge className={BOOKING_BADGE[b.status]}>{b.status}</Badge>
                          </td>
                          <td className="py-2.5 pr-2 align-middle">
                            <div className="flex flex-wrap gap-1.5">
                              {b.status === "Pending" ? (
                                <>
                                  <PrimaryButton
                                    disabled={busy}
                                    onClick={() =>
                                      act(
                                        b.reference,
                                        "/admin/booking/approve",
                                        { reference: b.reference, decidedBy: adminId },
                                        `${b.reference} approved.`
                                      )
                                    }
                                  >
                                    Approve
                                  </PrimaryButton>
                                  <GhostButton
                                    disabled={busy}
                                    onClick={() =>
                                      act(
                                        b.reference,
                                        "/admin/booking/reject",
                                        { reference: b.reference, decidedBy: adminId },
                                        `${b.reference} rejected.`
                                      )
                                    }
                                  >
                                    Reject
                                  </GhostButton>
                                </>
                              ) : (
                                <GhostButton
                                  disabled={busy}
                                  onClick={() =>
                                    act(
                                      b.reference,
                                      "/admin/booking/release",
                                      { reference: b.reference, decidedBy: adminId },
                                      `Bed released for ${b.reference}.`
                                    )
                                  }
                                >
                                  Release bed
                                </GhostButton>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="Maintenance requests">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] table-auto border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#dde3ea]">
                    <th className="py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">ID</th>
                    <th className="py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Issue</th>
                    <th className="py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Status</th>
                    <th className="py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Update</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && <EmptyRow colSpan={4}>Loading maintenance requests…</EmptyRow>}
                  {!loading && openMaintenance.length === 0 && (
                    <EmptyRow colSpan={4}>Nothing outstanding.</EmptyRow>
                  )}
                  {!loading &&
                    openMaintenance.map((m) => {
                      const busy = busyRef === m.reference;
                      const next = m.status === "Open" ? "In Progress" : "Resolved";
                      return (
                        <tr key={m.reference} className="border-b border-[#dde3ea]">
                          <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                            {m.reference}
                          </td>
                          <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                            {m.issue}
                          </td>
                          <td className="py-2.5 pr-2 align-middle">
                            <Badge className={MAINTENANCE_BADGE[m.status]}>{m.status}</Badge>
                          </td>
                          <td className="py-2.5 pr-2 align-middle">
                            <GhostButton
                              disabled={busy}
                              onClick={() =>
                                act(
                                  m.reference,
                                  "/admin/maintenance/status",
                                  {
                                    reference: m.reference,
                                    status: next,
                                    resolvedBy: adminId,
                                  },
                                  `${m.reference} marked ${next}.`
                                )
                              }
                            >
                              {next === "In Progress" ? "Mark In Progress" : "Mark Resolved"}
                            </GhostButton>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        {/* Roles */}
        <section className="flex flex-col gap-2.5 rounded-md border border-[#dde3ea] bg-white p-[18px]">
          <h2 className="text-[15px] font-semibold text-[#263238]">
            User roles and permissions
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] table-auto border-collapse text-left">
              <thead>
                <tr className="border-b border-[#dde3ea]">
                  <th className="w-[180px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Role</th>
                  <th className="py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Can access</th>
                  <th className="w-[100px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Accounts</th>
                  <th className="w-[200px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]" />
                </tr>
              </thead>
              <tbody>
                {loading && <EmptyRow colSpan={4}>Loading roles…</EmptyRow>}
                {!loading &&
                  roles.map((role) => {
                    const copy = ROLE_COPY[role.name] ?? {
                      label: role.name,
                      access: "—",
                    };
                    return (
                      <tr key={role.id} className="border-b border-[#dde3ea]">
                        <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                          {copy.label}
                        </td>
                        <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                          {copy.access}
                        </td>
                        <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                          {role.accounts.toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-2 align-middle">
                          <GhostButton
                            onClick={() =>
                              navigate(
                                `/hostel-admin/dashboard?role=${encodeURIComponent(role.name)}`
                              )
                            }
                          >
                            Manage
                          </GhostButton>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => navigate("/hostel-admin/dashboard")}
              className="rounded border border-[#17365d] bg-[#17365d] px-4 py-2.5 text-sm text-white transition-colors hover:bg-[#122c4b]"
            >
              Manage student accounts
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
