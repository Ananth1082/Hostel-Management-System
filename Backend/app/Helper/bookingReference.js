/**
 * Builds the next human-facing booking reference for a year, e.g. "BK-2026-119".
 *
 * Reads the existing references for that year and takes the highest numeric
 * suffix, so it stays correct past 999 (where plain string ordering would not).
 *
 * Note: this is read-then-write, so two simultaneous requests can compute the
 * same reference. The unique constraint on bookings.reference will reject the
 * loser; callers should retry once on a P2002 (unique constraint) error.
 *
 * @param {import("@prisma/client").PrismaClient} client prisma, or a $transaction client
 */
async function nextBookingReference(client, year = new Date().getFullYear()) {
  const prefix = `BK-${year}-`;

  const rows = await client.booking.findMany({
    where: { reference: { startsWith: prefix } },
    select: { reference: true },
  });

  let highest = 0;
  for (const row of rows) {
    const suffix = String(row.reference).slice(prefix.length);
    const parsed = Number.parseInt(suffix, 10);
    if (Number.isFinite(parsed) && parsed > highest) {
      highest = parsed;
    }
  }

  return `${prefix}${String(highest + 1).padStart(3, "0")}`;
}

/**
 * Shared "highest numeric suffix + 1" logic.
 *
 * @param {Array<{reference: string}>} rows   existing references
 * @param {string} prefix                     e.g. "BK-2026-" or "MR-"
 * @param {number} pad                        zero-padding width
 */
function nextAfter(rows, prefix, pad) {
  let highest = 0;
  for (const row of rows) {
    const parsed = Number.parseInt(String(row.reference).slice(prefix.length), 10);
    if (Number.isFinite(parsed) && parsed > highest) highest = parsed;
  }
  return `${prefix}${String(highest + 1).padStart(pad, "0")}`;
}

/**
 * Next maintenance reference, e.g. "MR-0432". Same read-then-write caveat as
 * nextBookingReference: retry once on P2002.
 *
 * @param {import("@prisma/client").PrismaClient} client prisma, or a $transaction client
 */
async function nextMaintenanceReference(client) {
  const prefix = "MR-";
  const rows = await client.maintenanceRequest.findMany({
    where: { reference: { startsWith: prefix } },
    select: { reference: true },
  });
  return nextAfter(rows, prefix, 4);
}

module.exports = { nextBookingReference, nextMaintenanceReference, nextAfter };
