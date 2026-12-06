const prisma = require("../app/prisma");
const { nextBookingReference } = require("../app/Helper/bookingReference");

/**
 * Sample bed bookings so the Admin Management screen has requests to approve.
 *
 * Each one goes through the same state the controller would leave behind:
 * a Pending booking holds its bed as Reserved. Students who already have a
 * room or an open request are skipped, so this stays idempotent and never
 * contradicts the bed/room_users invariant.
 */
const samplePending = [
  { userId: "NNM22CS015", roomId: 206, bedNumber: 3 },
  { userId: "NNM22CS044", roomId: 301, bedNumber: 3 },
];

const ACADEMIC_YEAR = process.env.ACADEMIC_YEAR || "2026/27";

async function generateBookings() {
  for (const item of samplePending) {
    const existing = await prisma.booking.findFirst({
      where: { userId: item.userId },
      select: { id: true },
    });
    if (existing) continue;

    const housed = await prisma.roomUser.findFirst({
      where: { userId: item.userId },
      select: { userId: true },
    });
    if (housed) continue;

    const user = await prisma.user.findUnique({
      where: { id: item.userId },
      select: { id: true },
    });
    if (!user) continue;

    const bed = await prisma.bed.findUnique({
      where: {
        roomId_bedNumber: { roomId: item.roomId, bedNumber: item.bedNumber },
      },
    });
    if (!bed || bed.status !== "Available") continue;

    const reference = await nextBookingReference(prisma);
    await prisma.$transaction(async (tx) => {
      await tx.bed.update({
        where: { id: bed.id },
        data: { status: "Reserved" },
      });
      await tx.booking.create({
        data: {
          reference,
          userId: item.userId,
          roomId: item.roomId,
          bedId: bed.id,
          academicYear: ACADEMIC_YEAR,
          semester: "First Semester",
          status: "Pending",
        },
      });
    });
  }
  console.log("Sample bookings initialized");
}

exports.generateBookings = generateBookings;
