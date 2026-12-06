const prisma = require("../prisma");

/**
 * GET /admin/stats
 *
 * The six KPI tiles across the top of the Admin Management screen, in one
 * round trip. Bed counts come from the `beds` table rather than from summing
 * room capacities, so a Reserved bed is reported as neither free nor taken --
 * which is what it is.
 */
exports.getStats = async (req, res) => {
  try {
    const [
      totalStudents,
      totalRooms,
      availableBeds,
      occupiedBeds,
      reservedBeds,
      pendingBookings,
      openMaintenance,
    ] = await Promise.all([
      // "Students" means holders of the plain `user` role, not every account.
      prisma.user.count({ where: { roles: { some: { role: { name: "user" } } } } }),
      prisma.room.count(),
      prisma.bed.count({ where: { status: "Available" } }),
      prisma.bed.count({ where: { status: "Occupied" } }),
      prisma.bed.count({ where: { status: "Reserved" } }),
      prisma.booking.count({ where: { status: "Pending" } }),
      prisma.maintenanceRequest.count({
        where: { status: { in: ["Open", "In_Progress"] } },
      }),
    ]);

    res.status(200).json({
      totalStudents,
      totalRooms,
      availableBeds,
      occupiedBeds,
      reservedBeds,
      pendingBookings,
      openMaintenance,
    });
  } catch (error) {
    console.error("Error building admin stats:", error);
    res.status(500).json({ error: "Failed to build admin stats" });
  }
};

/**
 * GET /admin/roles
 *
 * Role names with how many accounts hold each, for the "User roles and
 * permissions" table. The human-facing label and the "Can access" copy are
 * presentation and live in the frontend.
 */
exports.getRoleSummary = async (req, res) => {
  try {
    const roles = await prisma.role.findMany({
      orderBy: { id: "asc" },
      include: { _count: { select: { users: true } } },
    });

    res.status(200).json(
      roles.map((role) => ({
        id: role.id,
        name: role.name,
        accounts: role._count.users,
      }))
    );
  } catch (error) {
    console.error("Error building role summary:", error);
    res.status(500).json({ error: "Failed to build role summary" });
  }
};
