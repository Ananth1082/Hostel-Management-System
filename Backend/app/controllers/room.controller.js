const db = require("../models");
const Room = db.room;
const User = db.user;
const Room_User = db.room_user;

function formatRoomWithOccupancy(room, inmates) {
  const plain = room.toJSON();
  const occupiedCount = inmates.length;
  const capacity = Number(plain.capacity) || 0;
  const availableBeds = Math.max(capacity - occupiedCount, 0);

  let status = "Available";
  if (occupiedCount > 0 && availableBeds === 0) {
    status = "Occupied";
  } else if (occupiedCount > 0 && availableBeds > 0) {
    status = "Partially occupied";
  }

  return {
    ...plain,
    inmates,
    occupiedCount,
    availableBeds,
    status,
  };
}

// GET /api/room - Fetch all rooms with occupants and occupancy status
exports.getAllRooms = async (req, res) => {
  try {
    const rooms = await Room.findAll({
      order: [
        ["block", "ASC"],
        ["id", "ASC"],
      ],
    });

    const roomList = await Promise.all(
      rooms.map(async (room) => {
        const inmates = await room.getUsers({
          attributes: ["id", "username", "email"],
          joinTableAttributes: [],
        });
        return formatRoomWithOccupancy(room, inmates);
      })
    );

    res.status(200).json(roomList);
  } catch (error) {
    console.error("Error fetching rooms:", error);
    res.status(500).json({ error: "Failed to fetch rooms" });
  }
};

exports.createRoom = async (req, res) => {
  try {
    const { id, block, type, capacity } = req.body;

    const existingRoom = await Room.findOne({ where: { id } });
    if (existingRoom) {
      return res.status(400).json({ error: "Room number already exists" });
    }

    const newRoom = await Room.create({
      id: Number(id),
      block,
      type,
      capacity: Number(capacity),
    });

    res
      .status(201)
      .json({ message: "Room created successfully", room: newRoom });
  } catch (error) {
    console.error("Error creating room:", error);
    res.status(500).json({ error: "Failed to create room" });
  }
};

exports.addRoomMate = async (req, res) => {
  try {
    const { roomId, userId } = req.body;
    const room = await Room.findByPk(roomId);
    const user = await User.findByPk(userId);

    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const existingRoomMate = await Room_User.findOne({
      where: { userId },
    });
    if (existingRoomMate) {
      return res.status(400).json({ error: "User already assigned a room" });
    }

    const numberOfOccupants = await room.countUsers();
    if (numberOfOccupants >= room.capacity) {
      return res.status(400).json({ error: "Room is full" });
    }

    await room.addUsers([user]);
    res.json({ message: "User added to room successfully" });
  } catch (error) {
    console.error("Error adding user to room:", error);
    res.status(500).json({ error: "Failed to add user to room" });
  }
};

exports.getRoomByID = async (req, res) => {
  try {
    const id = req.params.id || req.body.id;
    const room = await Room.findOne({ where: { id } });

    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }

    const inmates = await room.getUsers({
      attributes: ["id", "username", "email"],
      joinTableAttributes: [],
    });

    res.status(200).json({
      message: "Room found successfully",
      room: formatRoomWithOccupancy(room, inmates),
    });
  } catch (error) {
    console.error("Error retrieving room by ID:", error);
    res.status(500).json({ error: "Failed to retrieve room" });
  }
};

exports.deleteRoom = async (req, res) => {
  try {
    const id = req.params.id || req.body.id;
    const room = await Room.findByPk(id);

    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }

    await room.destroy();
    res.json({ message: "Room deleted successfully" });
  } catch (error) {
    console.error("Error deleting room:", error);
    res.status(500).json({ error: "Failed to delete room" });
  }
};

exports.updateRoom = async (req, res) => {
  try {
    const { id, capacity, type, block } = req.body;

    const [updatedCount] = await Room.update(
      { capacity, type, block },
      { where: { id } }
    );

    if (updatedCount === 0) {
      return res.status(404).json({ error: "Room not found" });
    }

    const updatedRoom = await Room.findByPk(id);
    res.json({ message: "Room updated successfully", room: updatedRoom });
  } catch (error) {
    console.error("Error updating room:", error);
    res.status(500).json({ error: "Failed to update room" });
  }
};

exports.removeRoomMate = async (req, res) => {
  try {
    const { roomId, userId } = req.body;
    const room = await Room.findByPk(roomId);
    const user = await User.findByPk(userId);

    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const existingRoomMate = await Room_User.findOne({
      where: { userId },
    });
    if (!existingRoomMate) {
      return res.status(400).json({ error: "User not assigned a room" });
    }

    await room.removeUser(user);
    res.json({ message: "User removed from room successfully" });
  } catch (error) {
    console.error("Error removing user from room:", error);
    res.status(500).json({ error: "Failed to remove user from room" });
  }
};