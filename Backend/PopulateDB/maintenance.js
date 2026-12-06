const prisma = require("../app/prisma");
const { nextMaintenanceReference } = require("../app/Helper/bookingReference");

/**
 * Sample maintenance requests, mirroring the two rows in the Admin Management
 * design so the screen has something to act on in development.
 *
 * Idempotent: keyed on (userId, description).
 */
const sampleRequests = [
  {
    userId: "NNM22CS004",
    roomId: 204,
    category: "Electrical",
    description: "ceiling light",
    status: "Open",
  },
  {
    userId: "NNM22CS005",
    roomId: 204,
    category: "Plumbing",
    description: "leaking tap",
    status: "In_Progress",
  },
  {
    userId: "NNM22CS001",
    roomId: 101,
    category: "Furniture",
    description: "broken desk drawer",
    status: "Resolved",
  },
];

async function generateMaintenanceRequests() {
  for (const item of sampleRequests) {
    const exists = await prisma.maintenanceRequest.findFirst({
      where: { userId: item.userId, description: item.description },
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
