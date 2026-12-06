const prisma = require("../app/prisma");

/**
 * Creates "Bed 1".."Bed N" for every room (N = room.capacity), then reconciles
 * bed occupancy with the students already assigned through room_users.
 *
 * Safe to re-run: bed creation uses createMany/skipDuplicates against the
 * (roomId, bedNumber) unique constraint, and the reconciliation is
 * idempotent. Beds currently "Reserved" by a pending booking are left alone.
 */
async function generateBeds() {
  const rooms = await prisma.room.findMany({
    orderBy: { id: "asc" },
    include: { userLinks: { select: { userId: true } } },
  });

  for (const room of rooms) {
    const capacity = Number(room.capacity) || 0;

    // 1. Ensure a bed row exists for each slot in the room.
    const wanted = [];
    for (let bedNumber = 1; bedNumber <= capacity; bedNumber += 1) {
      wanted.push({
        roomId: room.id,
        bedNumber,
        status: "Available",
        occupantId: null,
      });
    }
    if (wanted.length > 0) {
      await prisma.bed.createMany({ data: wanted, skipDuplicates: true });
    }

    const occupantIds = room.userLinks.map((link) => String(link.userId));

    const beds = await prisma.bed.findMany({
      where: { roomId: room.id },
      orderBy: { bedNumber: "asc" },
    });

    // 2. Free any bed whose occupant is no longer assigned to this room.
    const stale = beds.filter(
      (bed) => bed.occupantId && !occupantIds.includes(String(bed.occupantId))
    );
    if (stale.length > 0) {
      await prisma.bed.updateMany({
        where: { id: { in: stale.map((bed) => bed.id) } },
        data: { occupantId: null, status: "Available" },
      });
      for (const bed of stale) {
        bed.occupantId = null;
        bed.status = "Available";
      }
    }

    // 3. Seat any assigned student who is not yet on a bed.
    const seated = beds
      .filter((bed) => bed.occupantId)
      .map((bed) => String(bed.occupantId));
    const unseated = occupantIds.filter((id) => !seated.includes(id));

    for (const userId of unseated) {
      const free = beds.find(
        (bed) => !bed.occupantId && bed.status !== "Reserved"
      );
      if (!free) break; // room is full; nothing sensible to do here
      await prisma.bed.update({
        where: { id: free.id },
        data: { occupantId: userId, status: "Occupied" },
      });
      free.occupantId = userId;
      free.status = "Occupied";
    }
  }

  console.log("Beds initialized");
}

exports.generateBeds = generateBeds;
