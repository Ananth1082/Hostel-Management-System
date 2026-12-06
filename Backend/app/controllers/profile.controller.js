const prisma = require("../prisma");
const { roomTypeToApi } = require("../Helper/enums");

/**
 * GET /profile/:userId
 *
 * Everything the Profile screen shows: who the student is, what the portal
 * lets them do, where they live, and a count of their activity -- in one
 * round trip rather than five.
 *
 * This is a read of a student's own record. It deliberately never selects
 * `password`, which is the bug the old getUsers had.
 */
exports.getProfile = async (req, res) => {
  try {
    const userId = String(req.params.userId);

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        roles: { include: { role: { select: { name: true } } } },
        roomLinks: {
          include: {
            room: {
              select: { id: true, block: true, capacity: true, type: true },
            },
          },
        },
        occupiedBeds: {
          select: { id: true, bedNumber: true, status: true, roomId: true },
        },
        _count: {
          select: { bookings: true, maintenanceRequests: true },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ error: "Student not found" });
    }

    // A student holds at most one room, but the schema allows several, so
    // take the first rather than assuming exactly one exists.
    const link = user.roomLinks[0] || null;
    const room = link ? link.room : null;
    const bed = room
      ? user.occupiedBeds.find((b) => b.roomId === room.id) || null
      : null;

    // Who else is in the room. Useful on a hostel profile, and it is the
    // same join the Rooms screen already makes.
    const roommates = room
      ? (
          await prisma.roomUser.findMany({
            where: { roomId: room.id, userId: { not: user.id } },
            include: { user: { select: { id: true, username: true } } },
          })
        ).map((r) => ({ id: r.user.id, username: r.user.username }))
      : [];

    const unreadNotifications = await prisma.notification.count({
      where: { recipientId: user.id, isRead: false },
    });

    res.status(200).json({
      id: user.id,
      username: user.username,
      email: user.email,
      roles: user.roles.map((r) => r.role && r.role.name).filter(Boolean),
      room: room
        ? {
            id: room.id,
            block: room.block,
            label: `${room.block}-${room.id}`,
            capacity: room.capacity,
            type: roomTypeToApi(room.type),
          }
        : null,
      bed: bed ? { id: bed.id, bedNumber: bed.bedNumber, status: bed.status } : null,
      roommates,
      activity: {
        bookings: user._count.bookings,
        maintenanceRequests: user._count.maintenanceRequests,
        unreadNotifications,
      },
    });
  } catch (error) {
    console.error("Error building profile:", error);
    res.status(500).json({ error: "Failed to build profile" });
  }
};
