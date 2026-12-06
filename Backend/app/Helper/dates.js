/**
 * Date-only helpers.
 *
 * Sequelize's DATEONLY handed plain "YYYY-MM-DD" strings to and from the API.
 * Prisma types a `@db.Date` column as a JavaScript Date, which would serialize
 * as "2026-01-05T00:00:00.000Z" and change the wire format, so date-only
 * columns are parsed on the way in and formatted on the way out.
 *
 * Columns this applies to: attendances.date, leaves.fromDate, leaves.toDate,
 * tickets.date, roomservices.date.
 */

/**
 * Accepts "YYYY-MM-DD", an ISO timestamp or a Date; returns a Date pinned to
 * UTC midnight so the stored day never shifts with the server's timezone.
 * Returns null for anything unparseable.
 */
function toDateOnly(value) {
  if (value === null || value === undefined || value === "") return null;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return new Date(
      Date.UTC(
        value.getUTCFullYear(),
        value.getUTCMonth(),
        value.getUTCDate()
      )
    );
  }

  const text = String(value).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match) {
    const [, y, m, d] = match;
    return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  }

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return null;
  return toDateOnly(parsed);
}

/** Date -> "YYYY-MM-DD". Passes null/undefined through. */
function fromDateOnly(value) {
  if (value === null || value === undefined) return value;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

/** Today as "YYYY-MM-DD" in UTC. */
function todayDateOnly() {
  return new Date().toISOString().slice(0, 10);
}

module.exports = { toDateOnly, fromDateOnly, todayDateOnly };
