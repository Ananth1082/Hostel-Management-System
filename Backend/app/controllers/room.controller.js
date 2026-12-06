const prisma = require("../prisma");
const { roomTypeToApi, roomTypeToPrisma } = require("../Helper/enums");
const { ROOM_TYPES } = require("../constants");

const INMATE_SELECT = { id: true, username: true, email: true };

// Pulls the occupants along with the room so occupancy can be computed
// without a second round trip per room.
const WITH_INMATES = {
  userLinks: {
    select: { user: { select: INMATE_SELECT } },
    orderBy: { userId: "asc" },
  },
};

function formatRoomWithOccupancy(room) {
  const inmates = (room.userLinks || []).map((link) => link.user);
  const occupiedCount = inmates.length;
  const capacity = Number(room.capacity) || 0;
  const availableBeds = Math.max(capacity - occupiedCount, 0);

  let status = "Available";
  if (occupiedCount > 0 && availableBeds === 0) {
    status = "Occupied";
  } else if (occupiedCount > 0 && availableBeds > 0) {
    status = "Partially occupied";
  }

  return {
    id: room.id,
    block: room.block,
    // The database stores "Single-AC"; the Prisma client spells it
    // "Single_AC". The API keeps the hyphenated form.
    type: roomTypeToApi(room.type),
    capacity: room.capacity,
    inmates,
    occupiedCount,
    availableBeds,
    status,
  };
}

// GET /room - Fetch all rooms with occupants and occupancy status
exports.getAllRooms = async (req, res) => {
  try {
    const rooms = await prisma.room.findMany({
      include: WITH_INMATES,
      orderBy: [{ block: "asc" }, { id: "asc" }],
    });

    res.status(200).json(rooms.map(formatRoomWithOccupancy));
  } catch (error) {
    console.error("Error fetching rooms:", error);
    res.status(500).json({ error: "Failed to fetch rooms" });
  }
};

exports.createRoom = async (req, res) => {
  try {
    const { id, block, type, capacity } = req.body;

    const prismaType = roomTypeToPrisma(type);
    if (!prismaType) {
      return res.status(400).json({
        error: `type must be one of: ${ROOM_TYPES.join(", ")}`,
      });
    }

    const existingRoom = await prisma.room.findUnique({
      where: { id: Number(id) },
      select: { id: true },
    });
    if (existingRoom) {
      return res.status(400).json({ error: "Room number already exists" });
    }

    const newRoom = await prisma.room.create({
      data: {
        id: Number(id),
        block,
        type: prismaType,
        capacity: Number(capacity),
      },
    });

    res.status(201).json({
      message: "Room created successfully",
      room: { ...newRoom, type: roomTypeToApi(newRoom.type) },
    });
  } catch (error) {
    console.error("Error creating room:", error);
    res.status(500).json({ error: "Failed to create room" });
  }
};

/**
 * POST /admin/room/addroommate
 *
 * Writes room_users AND seats the student on a free bed, in one transaction.
 * Occupancy is reported from room_users but the Bed Booking screen reads
 * `beds`, so updating only one of them would make the two screens disagree.
 */
exports.addRoomMate = async (req, res) => {
  try {
    const { roomId, userId } = req.body;

    const room = await prisma.room.findUnique({
      where: { id: Number(roomId) },
    });
    const user = await prisma.user.findUnique({
      where: { id: String(userId) },
      select: { id: true },
    });

    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const existingRoomMate = await prisma.roomUser.findFirst({
      where: { userId: user.id },
    });
    if (existingRoomMate) {
      return res.status(400).json({ error: "User already assigned a room" });
    }

    const numberOfOccupants = await prisma.roomUser.count({
      where: { roomId: room.id },
    });
    if (numberOfOccupants >= room.capacity) {
      return res.status(400).json({ error: "Room is full" });
    }

    await prisma.$transaction(async (tx) => {
      await tx.roomUser.create({
        data: { userId: user.id, roomId: room.id },
      });

      // Seat them on the lowest-numbered bed that is neither occupied nor
      // held by a pending booking. A room with no bed rows yet (seeding has
      // not run) simply gets no bed, which is what the old behaviour was.
      const freeBed = await tx.bed.findFirst({
        where: { roomId: room.id, occupantId: null, status: "Available" },
        orderBy: { bedNumber: "asc" },
      });
      if (freeBed) {
        await tx.bed.update({
          where: { id: freeBed.id },
          data: { status: "Occupied", occupantId: user.id },
        });
      }
    });

    res.json({ message: "User added to room successfully" });
  } catch (error) {
    console.error("Error adding user to room:", error);
    res.status(500).json({ error: "Failed to add user to room" });
  }
};

exports.getRoomByID = async (req, res) => {
  try {
    const id = req.params.id || req.body.id;
    const room = await prisma.room.findUnique({
      where: { id: Number(id) },
      include: WITH_INMATES,
    });

    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }

    res.status(200).json({
      message: "Room found successfully",
      room: formatRoomWithOccupancy(room),
    });
  } catch (error) {
    console.error("Error retrieving room by ID:", error);
    res.status(500).json({ error: "Failed to retrieve room" });
  }
};

exports.deleteRoom = async (req, res) => {
  try {
    const id = req.params.id || req.body.id;

    // Beds, bookings, room_users and roomservices for this room all cascade
    // (see onDelete: Cascade in prisma/schema.prisma).
    await prisma.room.delete({ where: { id: Number(id) } });

    res.json({ message: "Room deleted successfully" });
  } catch (error) {
    // P2025 == "record to delete does not exist"
    if (error.code === "P2025") {
      return res.status(404).json({ error: "Room not found" });
    }
    console.error("Error deleting room:", error);
    res.status(500).json({ error: "Failed to delete room" });
  }
};

exports.updateRoom = async (req, res) => {
  try {
    const { id, capacity, type, block } = req.body;

    const data = {};
    if (block !== undefined) data.block = block;
    if (capacity !== undefined) data.capacity = Number(capacity);
    if (type !== undefined) {
      const prismaType = roomTypeToPrisma(type);
      if (!prismaType) {
        return res.status(400).json({
          error: `type must be one of: ${ROOM_TYPES.join(", ")}`,
        });
      }
      data.type = prismaType;
    }

    const updatedRoom = await prisma.room.update({
      where: { id: Number(id) },
      data,
    });

    res.json({
      message: "Room updated successfully",
      room: { ...updatedRoom, type: roomTypeToApi(updatedRoom.type) },
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ error: "Room not found" });
    }
    console.error("Error updating room:", error);
    res.status(500).json({ error: "Failed to update room" });
  }
};

/**
 * POST /admin/room/deleteroommate
 *
 * The mirror of addRoomMate: clears the room_users row and frees whichever
 * bed the student was sitting on, together.
 */
exports.removeRoomMate = async (req, res) => {
  try {
    const { roomId, userId } = req.body;

    const room = await prisma.room.findUnique({
      where: { id: Number(roomId) },
      select: { id: true },
    });
    const user = await prisma.user.findUnique({
      where: { id: String(userId) },
      select: { id: true },
    });

    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const existingRoomMate = await prisma.roomUser.findFirst({
      where: { userId: user.id },
    });
    if (!existingRoomMate) {
      return res.status(400).json({ error: "User not assigned a room" });
    }

    await prisma.$transaction(async (tx) => {
      await tx.roomUser.deleteMany({
        where: { userId: user.id, roomId: room.id },
      });
      await tx.bed.updateMany({
        where: { roomId: room.id, occupantId: user.id },
        data: { status: "Available", occupantId: null },
      });
    });

    res.json({ message: "User removed from room successfully" });
  } catch (error) {
    console.error("Error removing user from room:", error);
    res.status(500).json({ error: "Failed to remove user from room" });
  }
};
