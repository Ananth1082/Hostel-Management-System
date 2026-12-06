import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

// Mirrors FEE_STATUSES in Backend/app/Helper/fees.js. The backend derives
// these from the due date on every read, so they are never stale.
type FeeStatus = "Paid" | "Overdue" | "Due soon" | "Upcoming";

interface Instalment {
  sequence: number;
  /** Pre-built by the API as "2 of 4", which is what the design prints. */
  label: string;
  dueDate: string;
  amount: number;
  paidOn: string | null;
  receipt: string | null;
  status: FeeStatus;
}

interface FeeAccount {
  academicYear: string;
  totalFee: number;
  amountPaid: number;
  balance: number;
  percentPaid: number;
  overdueCount: number;
  nextInstalment: { sequence: number; amount: number; dueDate: string } | null;
  instalments: Instalment[];
}

const STATUS_BADGE: Record<FeeStatus, string> = {
  Paid: "bg-[#ddf3e4] text-[#14602b]",
  "Due soon": "bg-[#ffe9cc] text-[#8a4b00]",
  Upcoming: "bg-[#eaf2f8] text-[#17365d]",
  // Not in the design, which only drew the three states above. An unpaid
  // instalment whose due date has passed is a real state though, and showing
  // it as "Due soon" would understate it, so it gets the red the rest of the
  // portal uses for attention.
  Overdue: "bg-[#fbdada] text-[#9b1c1c]",
};

/** The design prints "GH₵4,800" -- cedi symbol, grouped, no decimals. */
function formatCedis(amount: number): string {
  const whole = Number.isFinite(amount) ? amount : 0;
  // Keep pesewas only when they are actually there, so round figures stay
  // clean the way the design shows them.
  const hasPesewas = Math.round(whole * 100) % 100 !== 0;
  return `GH₵${whole.toLocaleString("en-GH", {
    minimumFractionDigits: hasPesewas ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

/** The design prints "05 Sep 2026". */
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

function KpiCard({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass: string;
}) {
  return (
    <div className="flex min-w-px flex-1 flex-col gap-2.5 rounded-md border border-[#dde3ea] bg-white p-[18px]">
      <p className="text-sm text-[#5b6b77]">{label}</p>
      <p className={`text-[24px] font-bold ${valueClass}`}>{value}</p>
    </div>
  );
}

interface Session {
  id: string;
  /** As stored by signin: ["ROLE_USER", "ROLE_ADMIN", ...]. */
  roles: string[];
  accessToken: string;
}

export default function FeePayments() {
  const session = useMemo<Session>(() => {
    try {
      const raw = localStorage.getItem("user");
      const parsed = raw ? JSON.parse(raw) : null;
      return {
        id: String(parsed?.id ?? ""),
        roles: Array.isArray(parsed?.roles) ? parsed.roles.map(String) : [],
        accessToken: String(parsed?.accessToken ?? ""),
      };
    } catch {
      return { id: "", roles: [], accessToken: "" };
    }
  }, []);

  const studentId = session.id;
  // Recording a payment is a bursary action and the route is admin-only, so
  // the button is only offered to someone who can actually use it. Students
  // see where to go instead.
  const canRecordPayment = session.roles.includes("ROLE_ADMIN");

  const [account, setAccount] = useState<FeeAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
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
      const res = await fetch(`${API_BASE_URL}/fees/user/${studentId}`);
      if (!res.ok) throw new Error("Could not load your fee account");
      setAccount(await res.json());
    } catch (error) {
      setFeedback({
        type: "error",
        message:
          error instanceof Error ? error.message : "Could not load your fees",
      });
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  const pay = async () => {
    if (!account?.nextInstalment) return;
    setPaying(true);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/fees/pay`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-access-token": session.accessToken,
        },
        body: JSON.stringify({ userId: studentId }),
      });
      const data = await res.json();
      if (res.status === 401 || res.status === 403) {
        throw new Error(
          "Only the hostel office can record a payment. Please sign in as an administrator."
        );
      }
      if (!res.ok)
        throw new Error(
          data?.error || data?.message || "Payment could not be recorded"
        );
      setAccount(data.account);
      setFeedback({ type: "success", message: data.message });
    } catch (error) {
      setFeedback({
        type: "error",
        message:
          error instanceof Error ? error.message : "Payment could not be recorded",
      });
    } finally {
      setPaying(false);
    }
  };

  // Clamp so a credit balance or an overpayment cannot push the bar past its
  // track or invert it.
  const barWidth = Math.min(100, Math.max(0, account?.percentPaid ?? 0));

  return (
    <div className="min-h-full bg-[#f5f7fa] px-8 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#263238]">Fee Payments</h1>
          <p className="mt-0.5 text-sm text-[#5b6b77]">
            Track your hostel fee and instalments in Ghana Cedis.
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
          Sign in to see your fee account.
        </p>
      )}

      {studentId && (
        <div className="flex flex-col gap-4 pt-[18px]">
          {/* Fee summary */}
          <div className="flex flex-wrap items-start gap-4">
            <KpiCard
              label="Total hostel fee"
              value={formatCedis(account?.totalFee ?? 0)}
              valueClass="text-[#17365d]"
            />
            <KpiCard
              label="Amount paid"
              value={formatCedis(account?.amountPaid ?? 0)}
              valueClass="text-[#14602b]"
            />
            <KpiCard
              label="Remaining balance"
              value={formatCedis(account?.balance ?? 0)}
              valueClass="text-[#9b1c1c]"
            />
          </div>

          {/* Progress */}
          <section className="w-full rounded-md border border-[#dde3ea] bg-white p-[18px]">
            <h2 className="text-[15px] font-semibold text-[#263238]">
              Payment progress: {barWidth}% paid
            </h2>
            <div
              className="mt-2.5 h-2 w-full overflow-hidden rounded-[4px] bg-[#e6ebf0]"
              role="progressbar"
              aria-valuenow={barWidth}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Hostel fee paid"
            >
              <div
                className="h-2 rounded-[4px] bg-[#2e7d32] transition-[width] duration-300"
                style={{ width: `${barWidth}%` }}
              />
            </div>
          </section>

          {/* Instalments */}
          <section className="w-full rounded-md border border-[#dde3ea] bg-white p-[18px]">
            <h2 className="text-[15px] font-semibold text-[#263238]">
              Instalment schedule and payment history
            </h2>

            <div className="mt-2.5 overflow-x-auto">
              <table className="w-full min-w-[860px] table-auto border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#dde3ea]">
                    <th className="w-[150px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Instalment</th>
                    <th className="w-[170px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Due date</th>
                    <th className="w-[150px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Amount</th>
                    <th className="w-[170px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Paid on</th>
                    <th className="w-[150px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Receipt</th>
                    <th className="w-[170px] py-2.5 pr-2 text-xs font-semibold text-[#5b6b77]">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-sm text-[#5b6b77]">
                        Loading your fee account…
                      </td>
                    </tr>
                  )}
                  {!loading && (account?.instalments.length ?? 0) === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-sm text-[#5b6b77]">
                        No hostel fee has been billed to you yet.
                      </td>
                    </tr>
                  )}
                  {!loading &&
                    account?.instalments.map((i) => (
                      <tr key={i.sequence} className="border-b border-[#dde3ea]">
                        <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                          {i.label}
                        </td>
                        <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                          {formatDate(i.dueDate)}
                        </td>
                        <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                          {formatCedis(i.amount)}
                        </td>
                        <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                          {formatDate(i.paidOn)}
                        </td>
                        <td className="py-2.5 pr-2 align-middle text-sm text-[#263238]">
                          {i.receipt || "-"}
                        </td>
                        <td className="py-2.5 pr-2 align-middle">
                          <span
                            className={`inline-flex shrink-0 rounded-[3px] px-2 py-0.5 text-xs font-semibold ${STATUS_BADGE[i.status]}`}
                          >
                            {i.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            {/* Three distinct cases, kept separate so a student with money
                still owing can never fall through to the "fully paid" line. */}
            {!loading && account?.nextInstalment && canRecordPayment && (
              <button
                type="button"
                onClick={pay}
                disabled={paying}
                className="mt-2.5 rounded border border-[#17365d] bg-[#17365d] px-4 py-2.5 text-sm text-white transition-colors hover:bg-[#122c4b] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {paying
                  ? "Recording payment…"
                  : `Pay next instalment (${formatCedis(account.nextInstalment.amount)})`}
              </button>
            )}

            {!loading && account?.nextInstalment && !canRecordPayment && (
              <p className="mt-2.5 text-sm text-[#5b6b77]">
                {formatCedis(account.nextInstalment.amount)} is due by{" "}
                {formatDate(account.nextInstalment.dueDate)}. Pay at the hostel
                office — your receipt appears here once it is recorded.
              </p>
            )}

            {!loading &&
              !account?.nextInstalment &&
              (account?.instalments.length ?? 0) > 0 && (
                <p className="mt-2.5 text-sm font-medium text-[#14602b]">
                  Your hostel fee is fully paid. Thank you.
                </p>
              )}
          </section>
        </div>
      )}
    </div>
  );
}
