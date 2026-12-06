const prisma = require("../prisma");
const { toDateOnly, fromDateOnly } = require("../Helper/dates");

function formatRoomService(row) {
  return { ...row, date: fromDateOnly(row.date) };
}

/**
 * The Sequelize version passed req.body straight into `where`, which let a
 * caller filter (or crash the query) on anything. Only these three are
 * accepted now.
 */
function buildFilter(body = {}) {
  const where = {};
  if (body.roomId !== undefined && body.roomId !== null && body.roomId !== "") {
    where.roomId = Number(body.roomId);
  }
  if (body.userId !== undefined && body.userId !== null && body.userId !== "") {
    where.userId = String(body.userId);
  }
  if (body.date) {
    const date = toDateOnly(body.date);
    if (date) where.date = date;
  }
  return where;
}

exports.getAllRoomServices = async (req, res) => {
  try {
    const roomServices = await prisma.roomService.findMany({
      where: buildFilter(req.body),
      orderBy: [{ date: "desc" }, { id: "desc" }],
    });

    // 200, not 201: a read creates nothing. Callers use res.ok, which
    // covers both, so this changes nothing for them.
    res.status(200).json({
      message: "Room services retrieved successfully",
      roomServices: roomServices.map(formatRoomService),
    });
  } catch (error) {
    console.error("Error retrieving room services:", error);
    res.status(500).json({ error: "Failed to retrieve room services" });
  }
};

exports.createRoomService = async (req, res) => {
  try {
    const { roomId, userId, date } = req.body;

    const parsedDate = toDateOnly(date);
    if (!parsedDate) {
      return res.status(400).json({ error: "date must be YYYY-MM-DD" });
    }

    const newRoomService = await prisma.roomService.create({
      data: {
        roomId: Number(roomId),
        userId: String(userId),
        date: parsedDate,
      },
    });

    res.status(201).json({
      message: "Room service created successfully",
      newRoomService: formatRoomService(newRoomService),
    });
  } catch (error) {
    if (error.code === "P2003") {
      return res.status(404).json({ error: "Room or user not found" });
    }
    console.error("Error creating room service:", error);
    res.status(500).json({ error: "Failed to create room service" });
  }
};

exports.deleteRoomService = async (req, res) => {
  try {
    const { id } = req.params;

    await prisma.roomService.delete({ where: { id: Number(id) } });

    res.json({ message: "Room service deleted successfully" });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ error: "Room service not found" });
    }
    console.error("Error deleting room service:", error);
    res.status(500).json({ error: "Failed to delete room service" });
  }
};

exports.updateRoomService = async (req, res) => {
  try {
    // The route is POST /admin/updateroomservice with no :id segment, so the
    // id has to come from the body; accept either so the path param keeps
    // working if the route is ever given one.
    const id = Number(req.params.id ?? req.body.id);
    if (!Number.isInteger(id)) {
      return res
        .status(400)
        .json({ error: "id is required and must be a number" });
    }

    const { roomId, userId, date } = req.body;

    const data = {};
    if (roomId !== undefined) data.roomId = Number(roomId);
    if (userId !== undefined) data.userId = String(userId);
    if (date !== undefined) {
      const parsedDate = toDateOnly(date);
      if (!parsedDate) {
        return res.status(400).json({ error: "date must be YYYY-MM-DD" });
      }
      data.date = parsedDate;
    }

    const roomService = await prisma.roomService.update({
      where: { id },
      data,
    });

    res.json({
      message: "Room service updated successfully",
      roomService: formatRoomService(roomService),
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ error: "Room service not found" });
    }
    console.error("Error updating room service:", error);
    res.status(500).json({ error: "Failed to update room service" });
  }
};
