const prisma = require("../app/prisma");
const { nextMaintenanceReference } = require("../app/Helper/bookingReference");

/**
 * Sample maintenance requests, mirroring the rows in the Maintenance Requests
 * and Admin Management designs so both screens have something to work with.
 *
 * Idempotent: keyed on (userId, title). Also backfills the title on rows
 * seeded before the column existed, matching them by their description.
 */
const sampleRequests = [
  {
    userId: "NNM22CS004",
    roomId: 204,
    title: "ceiling light",
    category: "Electrical",
    description: "Ceiling light above Bed 2 not working.",
    status: "Open",
  },
  {
    userId: "NNM22CS005",
    roomId: 204,
    title: "leaking tap",
    category: "Plumbing",
    description: "Tap in the room basin leaks constantly.",
    status: "In_Progress",
  },
  {
    userId: "NNM22CS001",
    roomId: 101,
    title: "broken desk drawer",
    category: "Furniture",
    description: "Desk drawer runner has come away from the frame.",
    status: "Resolved",
  },
  {
    userId: "NNM22CS001",
    roomId: 101,
    title: "Wi-Fi keeps dropping",
    category: "Wi_Fi",
    description: "Wi-Fi disconnects every few minutes.",
    status: "Resolved",
  },
];

async function generateMaintenanceRequests() {
  for (const item of sampleRequests) {
    // An earlier seed stored the headline in `description` with no title.
    // Repair those in place rather than creating a duplicate.
    const legacy = await prisma.maintenanceRequest.findFirst({
      where: { userId: item.userId, description: item.title, title: null },
      select: { id: true },
    });
    if (legacy) {
      await prisma.maintenanceRequest.update({
        where: { id: legacy.id },
        data: { title: item.title, description: item.description },
      });
      continue;
    }

    const exists = await prisma.maintenanceRequest.findFirst({
      where: { userId: item.userId, title: item.title },
      select: { id: true },
    });
    if (exists) continue;

    const user = await prisma.user.findUnique({
      where: { id: item.userId },
      select: { id: true },
    });
    const room = await prisma.room.findUnique({
      where: { id: item.roomId },
      select: { id: true },
    });
    if (!user || !room) continue;

    const reference = await nextMaintenanceReference(prisma);
    await prisma.maintenanceRequest.create({
      data: {
        reference,
        userId: item.userId,
        roomId: item.roomId,
        title: item.title,
        category: item.category,
        description: item.description,
        status: item.status,
        resolvedAt: item.status === "Resolved" ? new Date() : null,
      },
    });
  }
  console.log("Maintenance requests initialized");
}

exports.generateMaintenanceRequests = generateMaintenanceRequests;
