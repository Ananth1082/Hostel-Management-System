/**
 * Fee helpers.
 *
 * The instalment status the Fee Payments screen shows is derived, never
 * stored. Only "Paid" is a fact about the row (paidOn is set); "Overdue",
 * "Due soon" and "Upcoming" are statements about where today sits relative
 * to the due date, so a stored column would be wrong by morning.
 */

const FEE_STATUSES = ["Paid", "Overdue", "Due soon", "Upcoming"];

/**
 * How many days before the due date an unpaid instalment starts reading
 * "Due soon" rather than "Upcoming".
 */
const DUE_SOON_DAYS = 30;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Strips the time part so comparisons are day-to-day, not instant-to-instant. */
function startOfUtcDay(value) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/**
 * Whole days from `from` to `to`. Negative when `to` is in the past.
 */
function daysBetween(from, to) {
  const a = startOfUtcDay(from);
  const b = startOfUtcDay(to);
  if (!a || !b) return null;
  return Math.round((b - a) / MS_PER_DAY);
}

/**
 * The status one instalment should display today.
 *
 * `today` is injectable so the behaviour can be tested at a fixed date
 * instead of depending on when the suite happens to run.
 */
function instalmentStatus(instalment, today = new Date()) {
  if (instalment.paidOn) return "Paid";

  const days = daysBetween(today, instalment.dueDate);
  if (days === null) return "Upcoming";
  if (days < 0) return "Overdue";
  if (days <= DUE_SOON_DAYS) return "Due soon";
  return "Upcoming";
}

/**
 * Prisma returns DECIMAL columns as Decimal objects, which JSON.stringify
 * would render as strings and break arithmetic in the browser. Money here is
 * whole cedis and pesewas well inside the range a double represents exactly,
 * so the API sends numbers.
 */
function toAmount(value) {
  if (value === null || value === undefined) return 0;
  const n = typeof value === "object" && typeof value.toNumber === "function"
    ? value.toNumber()
    : Number(value);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/**
 * The three KPI tiles and the progress bar, computed from one account's
 * instalments. `paid` sums what has actually been received rather than
 * trusting a running total, so the figures cannot drift apart.
 */
function summarise(totalFee, instalments, today = new Date()) {
  const total = toAmount(totalFee);
  const paid = instalments
    .filter((i) => i.paidOn)
    .reduce((sum, i) => sum + toAmount(i.amount), 0);

  const balance = Math.round((total - paid) * 100) / 100;

  // Guard the divide: a zero total would otherwise produce NaN in the bar.
  const percentPaid = total > 0 ? Math.round((paid / total) * 100) : 0;

  const next = instalments
    .filter((i) => !i.paidOn)
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))[0] || null;

  const overdueCount = instalments.filter(
    (i) => instalmentStatus(i, today) === "Overdue"
  ).length;

  return {
    totalFee: total,
    amountPaid: Math.round(paid * 100) / 100,
    balance,
    percentPaid,
    overdueCount,
    nextInstalment: next
      ? { sequence: next.sequence, amount: toAmount(next.amount), dueDate: next.dueDate }
      : null,
  };
}

module.exports = {
  FEE_STATUSES,
  DUE_SOON_DAYS,
  daysBetween,
  instalmentStatus,
  toAmount,
  summarise,
};
