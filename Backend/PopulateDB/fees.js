const prisma = require("../app/prisma");
const { toDateOnly } = require("../app/Helper/dates");

const ACADEMIC_YEAR = process.env.ACADEMIC_YEAR || "2026/27";

/**
 * Fee accounts for the Fee Payments screen.
 *
 * NNM22CS002 reproduces the design exactly: GH¢4,800 total, two instalments
 * paid, one falling due and one further out, which renders as 67% paid. The
 * other students give the screen some variety to sit against -- one fully
 * paid, one with an overdue instalment.
 *
 * Idempotent: keyed on (userId, academicYear) for the account and
 * (accountId, sequence) for each instalment, so re-running changes nothing.
 */
const sampleAccounts = [
  {
    userId: "NNM22CS002",
    totalFee: 4800,
    instalments: [
      { sequence: 1, dueDate: "2026-09-05", amount: 1600, paidOn: "2026-09-03", receipt: "RC-70231" },
      { sequence: 2, dueDate: "2026-10-10", amount: 1600, paidOn: "2026-10-09", receipt: "RC-70877" },
      { sequence: 3, dueDate: "2026-12-12", amount: 800 },
      { sequence: 4, dueDate: "2027-01-20", amount: 800 },
    ],
  },
  {
    // Settled in full: the progress bar reads 100% and the pay button hides.
    userId: "NNM22CS001",
    totalFee: 4800,
    instalments: [
      { sequence: 1, dueDate: "2026-09-05", amount: 2400, paidOn: "2026-09-01", receipt: "RC-70118" },
      { sequence: 2, dueDate: "2026-11-05", amount: 2400, paidOn: "2026-11-04", receipt: "RC-71002" },
    ],
  },
  {
    // One instalment past its due date, to exercise the Overdue badge.
    userId: "NNM22CS003",
    totalFee: 3600,
    instalments: [
      { sequence: 1, dueDate: "2026-09-05", amount: 1200, paidOn: "2026-09-05", receipt: "RC-70245" },
      { sequence: 2, dueDate: "2026-11-15", amount: 1200 },
      { sequence: 3, dueDate: "2027-02-10", amount: 1200 },
    ],
  },
];

async function generateFees() {
  for (const item of sampleAccounts) {
    const user = await prisma.user.findUnique({
      where: { id: item.userId },
      select: { id: true },
    });
    if (!user) {
      console.warn(`Skipping fees for ${item.userId}: not a seeded user`);
      continue;
    }

    const account = await prisma.feeAccount.upsert({
      where: {
        userId_academicYear: {
          userId: item.userId,
          academicYear: ACADEMIC_YEAR,
        },
      },
      create: {
        userId: item.userId,
        academicYear: ACADEMIC_YEAR,
        totalFee: item.totalFee,
      },
      update: {},
      select: { id: true },
    });

    for (const inst of item.instalments) {
      await prisma.feeInstalment.upsert({
        where: {
          accountId_sequence: { accountId: account.id, sequence: inst.sequence },
        },
        create: {
          accountId: account.id,
          sequence: inst.sequence,
          dueDate: toDateOnly(inst.dueDate),
          amount: inst.amount,
          paidOn: inst.paidOn ? toDateOnly(inst.paidOn) : null,
          receipt: inst.receipt || null,
        },
        update: {},
      });
    }
  }
  console.log("Fee accounts initialized");
}

exports.generateFees = generateFees;
