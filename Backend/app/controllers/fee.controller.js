const prisma = require("../prisma");
const { fromDateOnly, todayDateOnly } = require("../Helper/dates");
const { instalmentStatus, toAmount, summarise } = require("../Helper/fees");
const { nextAfter } = require("../Helper/bookingReference");

const DEFAULT_ACADEMIC_YEAR = process.env.ACADEMIC_YEAR || "2026/27";

const ACCOUNT_RELATIONS = {
  instalments: { orderBy: { sequence: "asc" } },
};

/**
 * Shapes one account for the Fee Payments screen: the three KPI tiles, the
 * progress bar and the instalment table, in a single response so the page
 * does not have to stitch several calls together.
 */
function formatAccount(account) {
  const instalments = account.instalments || [];
  const total = instalments.length;

  return {
    academicYear: account.academicYear,
    ...summarise(account.totalFee, instalments),
    instalments: instalments.map((i) => ({
      sequence: i.sequence,
      // The design prints "2 of 4" rather than a bare number.
      label: `${i.sequence} of ${total}`,
      dueDate: fromDateOnly(i.dueDate),
      amount: toAmount(i.amount),
      paidOn: fromDateOnly(i.paidOn),
      receipt: i.receipt,
      status: instalmentStatus(i),
    })),
  };
}

/**
 * GET /fees/user/:userId
 *
 * Everything the student's Fee Payments screen renders. Answers 200 with a
 * null account when the student has no fee on record, rather than 404: a
 * student with nothing billed yet is a normal state, not an error, and the
 * page shows an empty schedule for it.
 */
exports.getFeesForUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const academicYear = req.query.academicYear || DEFAULT_ACADEMIC_YEAR;

    const user = await prisma.user.findUnique({
      where: { id: String(userId) },
      select: { id: true },
    });
    if (!user) {
      return res.status(404).json({ error: "Student not found" });
    }

    const account = await prisma.feeAccount.findUnique({
      where: { userId_academicYear: { userId: user.id, academicYear } },
      include: ACCOUNT_RELATIONS,
    });

    if (!account) {
      return res.status(200).json({
        academicYear,
        totalFee: 0,
        amountPaid: 0,
        balance: 0,
        percentPaid: 0,
        overdueCount: 0,
        nextInstalment: null,
        instalments: [],
      });
    }

    res.status(200).json(formatAccount(account));
  } catch (error) {
    console.error("Error fetching fees:", error);
    res.status(500).json({ error: "Failed to fetch fees" });
  }
};

/** Receipt numbers run RC-NNNNN, matching the design's "RC-70231". */
async function nextReceipt(client) {
  const prefix = "RC-";
  const rows = await client.feeInstalment.findMany({
    where: { receipt: { startsWith: prefix } },
    select: { receipt: true },
  });
  // nextAfter reads a `reference` field, so present the receipts as that.
  return nextAfter(
    rows.map((r) => ({ reference: r.receipt })),
    prefix,
    5
  );
}

/**
 * POST /fees/pay
 *
 * The "Pay next instalment" button. Settles the earliest unpaid instalment,
 * which is the one the button names.
 *
 * This records a payment; it does not take one. No money moves, so the route
 * is admin-only (see fee.routes.js) -- otherwise a student could clear their
 * own fees. A student-facing path belongs behind a real payment provider's
 * webhook, as a separate route rather than by widening this one.
 */
exports.payNextInstalment = async (req, res) => {
  try {
    const { userId, academicYear = DEFAULT_ACADEMIC_YEAR, sequence = null } = req.body;

    if (!userId) {
      return res.status(400).json({ error: "userId is required" });
    }

    const account = await prisma.feeAccount.findUnique({
      where: { userId_academicYear: { userId: String(userId), academicYear } },
      include: ACCOUNT_RELATIONS,
    });
    if (!account) {
      return res.status(404).json({ error: "No fee account for this student" });
    }

    // Default to the earliest unpaid instalment; honour an explicit sequence
    // so a bursar can settle one out of order.
    const target =
      sequence === null
        ? account.instalments.find((i) => !i.paidOn)
        : account.instalments.find((i) => i.sequence === Number(sequence));

    if (!target) {
      return res.status(sequence === null ? 409 : 404).json({
        error:
          sequence === null
            ? "Every instalment is already paid"
            : `No instalment ${sequence} on this account`,
      });
    }
    if (target.paidOn) {
      return res
        .status(409)
        .json({ error: `Instalment ${target.sequence} is already paid` });
    }

    // Reference generation is read-then-write, so retry once if another
    // payment claimed the same receipt in between.
    let updated = null;
    for (let attempt = 0; attempt < 2 && !updated; attempt += 1) {
      try {
        updated = await prisma.$transaction(async (tx) => {
          const receipt = await nextReceipt(tx);

          // updateMany with paidOn: null in the filter makes this a
          // compare-and-set -- count 0 means someone else just paid it.
          const claimed = await tx.feeInstalment.updateMany({
            where: { id: target.id, paidOn: null },
            data: { paidOn: new Date(todayDateOnly()), receipt },
          });
          if (claimed.count === 0) {
            const err = new Error(
              `Instalment ${target.sequence} is already paid`
            );
            err.statusCode = 409;
            throw err;
          }

          return tx.feeAccount.findUnique({
            where: { id: account.id },
            include: ACCOUNT_RELATIONS,
          });
        });
      } catch (error) {
        if (error.code === "P2002" && attempt === 0) continue;
        throw error;
      }
    }

    res.status(200).json({
      message: `Instalment ${target.sequence} paid`,
      account: formatAccount(updated),
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error("Error paying instalment:", error);
    res.status(500).json({ error: "Failed to record payment" });
  }
};
