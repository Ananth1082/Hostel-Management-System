const prisma = require("../prisma");
const { nextBookingReference } = require("../Helper/bookingReference");
const { BOOKING_STATUSES } = require("../constants");

const DEFAULT_ACADEMIC_YEAR = process.env.ACADEMIC_YEAR || "2026/27";

const STUDENT_SELECT = { id: true, username: true, email: true };

// Everything formatBooking needs, fetched with the booking itself.
const BOOKING_RELATIONS = {
  room: { select: { id: true, block: true, capacity: true } },
  bed: { select: { id: true, bedNumber: true } },
  user: { select: STUDENT_SELECT },
};

/**
 * Shapes a booking for the UI. The design shows "B-204, Bed 2", so the room
 * block and bed number travel with every booking.
 */
function formatBooking(booking) {
  const { room, bed, user, ...plain } = booking;
  return {
    ...plain,
    block: room ? room.block : null,
    roomLabel: room ? `${room.block}-${room.id}` : null,
    bedNumber: bed ? bed.bedNumber : null,
    bedLabel:
      room && bed ? `${room.block}-${room.id}, Bed ${bed.bedNumber}` : null,
    student: user
      ? { id: user.id, username: user.username, email: user.email }
      : null,
  };
}

/** Re-reads a booking with its relations, for the response body. */
function loadFormattedBooking(id) {
  return prisma.booking
    .findUnique({ where: { id }, include: BOOKING_RELATIONS })
    .then((booking) => (booking ? formatBooking(booking) : null));
}

// GET /room/beds/:roomId - the bed grid for the Bed Booking screen
exports.getBedsForRoom = async (req, res) => {
  try {
    // Number("abc") is NaN, and NaN reaching Prisma throws rather than
    // missing, which turned a bad URL into a 500.
    const roomId = Number(req.params.roomId ?? req.body.roomId);
    if (!Number.isInteger(roomId)) {
      return res.status(404).json({ error: "Room not found" });
    }

    const room = await prisma.room.findUnique({ where: { id: roomId } });
    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }

    const beds = await prisma.bed.findMany({
      where: { roomId: room.id },
      orderBy: { bedNumber: "asc" },
      include: { occupant: { select: STUDENT_SELECT } },
    });

    res.status(200).json({
      roomId: room.id,
      block: room.block,
      capacity: room.capacity,
      beds: beds.map((bed) => ({
        ...bed,
        label: `Bed ${bed.bedNumber}`,
        selectable: bed.status === "Available",
      })),
    });
  } catch (error) {
    console.error("Error fetching beds for room:", error);
    res.status(500).json({ error: "Failed to fetch beds" });
  }
};

// POST /room/book - a student requests a specific bed
exports.createBooking = async (req, res) => {
  try {
    const {
      userId,
      roomId,
      bedId,
      bedNumber,
      academicYear = DEFAULT_ACADEMIC_YEAR,
      semester = null,
    } = req.body;

    if (!userId) {
      return res.status(400).json({ error: "userId is required" });
    }
    if (!bedId && !(roomId && bedNumber)) {
      return res.status(400).json({
        error: "Provide either bedId, or both roomId and bedNumber",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: String(userId) },
      select: { id: true },
    });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const bed = bedId
      ? await prisma.bed.findUnique({ where: { id: Number(bedId) } })
      : await prisma.bed.findUnique({
          where: {
            roomId_bedNumber: {
              roomId: Number(roomId),
              bedNumber: Number(bedNumber),
            },
          },
        });

    if (!bed) {
      return res.status(404).json({ error: "Bed not found" });
    }
    if (bed.status !== "Available") {
      return res.status(409).json({
        error: `Bed is ${bed.status.toLowerCase()} and cannot be requested`,
      });
    }

    // A student already living somewhere must be released first.
    const existingAssignment = await prisma.roomUser.findFirst({
      where: { userId: user.id },
    });
    if (existingAssignment) {
      return res.status(409).json({ error: "User already assigned a room" });
    }

    // Only one open request at a time.
    const openRequest = await prisma.booking.findFirst({
      where: { userId: user.id, status: "Pending" },
      select: { reference: true },
    });
    if (openRequest) {
      return res.status(409).json({
        error: `An open request already exists (${openRequest.reference})`,
      });
    }

    const room = await prisma.room.findUnique({ where: { id: bed.roomId } });
    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }

    // Reference generation is read-then-write, so retry once if another
    // request claimed the same reference in between.
    let booking = null;
    for (let attempt = 0; attempt < 2 && !booking; attempt += 1) {
      try {
        booking = await prisma.$transaction(async (tx) => {
          const reference = await nextBookingReference(tx);

          // Re-check inside the transaction: the bed may have gone since.
          // updateMany with the status in the filter makes this a
          // compare-and-set -- count 0 means somebody else took the bed.
          const claimed = await tx.bed.updateMany({
            where: { id: bed.id, status: "Available" },
            data: { status: "Reserved" },
          });
          if (claimed.count === 0) {
            const err = new Error("Bed is no longer available");
            err.statusCode = 409;
            throw err;
          }

          return tx.booking.create({
            data: {
              reference,
              userId: user.id,
              roomId: bed.roomId,
              bedId: bed.id,
              academicYear,
              semester,
              status: "Pending",
            },
          });
        });
      } catch (error) {
        // P2002 == unique constraint, i.e. a reference collision.
        if (error.code === "P2002" && attempt === 0) {
          continue; // recompute the reference and retry
        }
        throw error;
      }
    }

    res.status(201).json({
      message: "Booking request submitted",
      booking: await loadFormattedBooking(booking.id),
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error("Error creating booking:", error);
    res.status(500).json({ error: "Failed to create booking" });
  }
};

// GET /booking/user/:userId - the "My bookings" table
exports.getBookingsForUser = async (req, res) => {
  try {
    const userId = String(req.params.userId || req.body.userId);

    const bookings = await prisma.booking.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: BOOKING_RELATIONS,
    });

    res.status(200).json(bookings.map(formatBooking));
  } catch (error) {
    console.error("Error fetching bookings for user:", error);
    res.status(500).json({ error: "Failed to fetch bookings" });
  }
};

// POST /booking/cancel - a student withdraws their own pending request
exports.cancelBooking = async (req, res) => {
  try {
    const { reference, userId } = req.body;

    const booking = await prisma.booking.findUnique({ where: { reference } });
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }
    if (userId && String(booking.userId) !== String(userId)) {
      return res.status(403).json({ error: "Booking belongs to another user" });
    }
    if (booking.status !== "Pending") {
      return res
        .status(409)
        .json({ error: "Only pending bookings can be cancelled" });
    }

    await prisma.$transaction(async (tx) => {
      await tx.bed.updateMany({
        where: { id: booking.bedId, status: "Reserved" },
        data: { status: "Available" },
      });
      await tx.booking.update({
        where: { id: booking.id },
        data: { status: "Cancelled" },
      });
    });

    res.json({ message: "Booking cancelled", reference: booking.reference });
  } catch (error) {
    console.error("Error cancelling booking:", error);
    res.status(500).json({ error: "Failed to cancel booking" });
  }
};

/* ---------- Admin Management screen ---------- */

// GET /admin/booking/requests - the "Booking requests" table
exports.getAllBookings = async (req, res) => {
  try {
    const { status } = req.query;
    // The query string is caller-controlled; an unknown value would make
    // Prisma throw a validation error and surface as a 500.
    if (status && !BOOKING_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `status must be one of: ${BOOKING_STATUSES.join(", ")}`,
      });
    }
    const where = status ? { status } : {};

    const bookings = await prisma.booking.findMany({
      where,
      orderBy: [
        { status: "asc" }, // Pending sorts first, which is what admins want
        { createdAt: "desc" },
      ],
      include: BOOKING_RELATIONS,
    });

    res.status(200).json(bookings.map(formatBooking));
  } catch (error) {
    console.error("Error fetching bookings:", error);
    res.status(500).json({ error: "Failed to fetch bookings" });
  }
};

/**
 * POST /admin/booking/approve
 *
 * Writes bed AND room_users: room.controller.js derives occupancy from
 * room_users, so skipping it would leave the Rooms screen disagreeing with
 * the beds table.
 */
exports.approveBooking = async (req, res) => {
  try {
    const { reference, decidedBy = null } = req.body;

    const booking = await prisma.booking.findUnique({ where: { reference } });
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }
    if (booking.status !== "Pending") {
      return res
        .status(409)
        .json({ error: `Booking is already ${booking.status.toLowerCase()}` });
    }

    const room = await prisma.room.findUnique({
      where: { id: booking.roomId },
    });
    const user = await prisma.user.findUnique({
      where: { id: booking.userId },
      select: { id: true },
    });
    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const existingAssignment = await prisma.roomUser.findFirst({
      where: { userId: booking.userId },
    });
    if (existingAssignment) {
      return res.status(409).json({ error: "User already assigned a room" });
    }

    const occupants = await prisma.roomUser.count({
      where: { roomId: room.id },
    });
    if (occupants >= room.capacity) {
      return res.status(409).json({ error: "Room is full" });
    }

    await prisma.$transaction(async (tx) => {
      const bed = await tx.bed.findUnique({ where: { id: booking.bedId } });
      if (!bed) {
        const err = new Error("Bed not found");
        err.statusCode = 404;
        throw err;
      }
      if (bed.status === "Occupied") {
        const err = new Error("Bed is already occupied");
        err.statusCode = 409;
        throw err;
      }

      await tx.bed.update({
        where: { id: bed.id },
        data: { status: "Occupied", occupantId: booking.userId },
      });
      // upsert, because the student may already hold this exact row.
      await tx.roomUser.upsert({
        where: {
          userId_roomId: { userId: booking.userId, roomId: booking.roomId },
        },
        create: { userId: booking.userId, roomId: booking.roomId },
        update: {},
      });
      await tx.booking.update({
        where: { id: booking.id },
        data: { status: "Approved", decidedAt: new Date(), decidedBy },
      });
    });

    res.json({
      message: "Booking approved",
      booking: await loadFormattedBooking(booking.id),
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error("Error approving booking:", error);
    res.status(500).json({ error: "Failed to approve booking" });
  }
};

// POST /admin/booking/reject
exports.rejectBooking = async (req, res) => {
  try {
    const { reference, decidedBy = null, decisionNote = null } = req.body;

    const booking = await prisma.booking.findUnique({ where: { reference } });
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }
    if (booking.status !== "Pending") {
      return res
        .status(409)
        .json({ error: `Booking is already ${booking.status.toLowerCase()}` });
    }

    await prisma.$transaction(async (tx) => {
      await tx.bed.updateMany({
        where: { id: booking.bedId, status: "Reserved" },
        data: { status: "Available" },
      });
      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: "Rejected",
          decidedAt: new Date(),
          decidedBy,
          decisionNote,
        },
      });
    });

    res.json({
      message: "Booking rejected",
      booking: await loadFormattedBooking(booking.id),
    });
  } catch (error) {
    console.error("Error rejecting booking:", error);
    res.status(500).json({ error: "Failed to reject booking" });
  }
};

// POST /admin/booking/release - the "Release bed" action on an approved booking
exports.releaseBed = async (req, res) => {
  try {
    const { reference, decidedBy = null } = req.body;

    const booking = await prisma.booking.findUnique({ where: { reference } });
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }
    if (booking.status !== "Approved") {
      return res
        .status(409)
        .json({ error: "Only approved bookings hold a bed to release" });
    }

    await prisma.$transaction(async (tx) => {
      await tx.bed.updateMany({
        where: { id: booking.bedId },
        data: { status: "Available", occupantId: null },
      });
      await tx.roomUser.deleteMany({
        where: { userId: booking.userId, roomId: booking.roomId },
      });
      await tx.booking.update({
        where: { id: booking.id },
        data: { status: "Cancelled", decidedAt: new Date(), decidedBy },
      });
    });

    res.json({ message: "Bed released", reference: booking.reference });
  } catch (error) {
    console.error("Error releasing bed:", error);
    res.status(500).json({ error: "Failed to release bed" });
  }
};
