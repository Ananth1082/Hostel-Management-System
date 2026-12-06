const prisma = require("../prisma");
const { nextMaintenanceReference } = require("../Helper/bookingReference");
const {
  maintenanceStatusToApi,
  maintenanceStatusToPrisma,
  maintenanceCategoryToApi,
  maintenanceCategoryToPrisma,
} = require("../Helper/enums");
const { MAINTENANCE_CATEGORIES, MAINTENANCE_STATUSES } = require("../constants");

const REQUEST_RELATIONS = {
  user: { select: { id: true, username: true, email: true } },
  room: { select: { id: true, block: true } },
};

/**
 * Shapes a request for the UI. The Admin Management table shows one "Issue"
 * column reading "Electrical: B-204 ceiling light", so category, room and
 * description are combined into a single label here rather than in the view.
 */
function formatRequest(row) {
  const { user, room, ...plain } = row;
  const roomLabel = room ? `${room.block}-${room.id}` : null;
  const where = roomLabel ? `${roomLabel} ` : "";
  const category = maintenanceCategoryToApi(plain.category);
  // The admin table shows one "Issue" column. Prefer the title; rows created
  // before the title column existed fall back to the description.
  const headline = plain.title || plain.description;
  return {
    ...plain,
    category,
    status: maintenanceStatusToApi(plain.status),
    roomLabel,
    issue: `${category}: ${where}${headline}`,
    student: user || null,
  };
}

// GET /maintenance  (admin list; ?status=Open filters)
exports.getAllRequests = async (req, res) => {
  try {
    const { status } = req.query;
    const where = {};

    if (status) {
      const mapped = maintenanceStatusToPrisma(status);
      if (!mapped) {
        return res.status(400).json({
          error: `status must be one of: ${MAINTENANCE_STATUSES.join(", ")}`,
        });
      }
      where.status = mapped;
    }

    const requests = await prisma.maintenanceRequest.findMany({
      where,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: REQUEST_RELATIONS,
    });

    res.status(200).json(requests.map(formatRequest));
  } catch (error) {
    console.error("Error fetching maintenance requests:", error);
    res.status(500).json({ error: "Failed to fetch maintenance requests" });
  }
};

// GET /maintenance/user/:userId  (a student's own requests)
exports.getRequestsForUser = async (req, res) => {
  try {
    const userId = String(req.params.userId || req.body.userId);

    const requests = await prisma.maintenanceRequest.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: REQUEST_RELATIONS,
    });

    res.status(200).json(requests.map(formatRequest));
  } catch (error) {
    console.error("Error fetching maintenance requests:", error);
    res.status(500).json({ error: "Failed to fetch maintenance requests" });
  }
};

// POST /maintenance  (a student raises an issue)
exports.createRequest = async (req, res) => {
  try {
    const { userId, roomId = null, title, category, description } = req.body;

    if (!userId) {
      return res.status(400).json({ error: "userId is required" });
    }
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: "title is required" });
    }
    const prismaCategory = maintenanceCategoryToPrisma(category);
    if (!prismaCategory) {
      return res.status(400).json({
        error: `category must be one of: ${MAINTENANCE_CATEGORIES.join(", ")}`,
      });
    }
    if (!description || !String(description).trim()) {
      return res.status(400).json({ error: "description is required" });
    }

    const user = await prisma.user.findUnique({
      where: { id: String(userId) },
      select: { id: true },
    });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Reference generation is read-then-write; retry once on a collision.
    let created = null;
    for (let attempt = 0; attempt < 2 && !created; attempt += 1) {
      const reference = await nextMaintenanceReference(prisma);
      try {
        created = await prisma.maintenanceRequest.create({
          data: {
            reference,
            userId: user.id,
            roomId: roomId === null || roomId === "" ? null : Number(roomId),
            title: String(title).trim(),
            category: prismaCategory,
            description: String(description).trim(),
            status: "Open",
          },
          include: REQUEST_RELATIONS,
        });
      } catch (error) {
        if (error.code === "P2002" && attempt === 0) continue;
        if (error.code === "P2003") {
          return res.status(404).json({ error: "Room not found" });
        }
        throw error;
      }
    }

    res.status(201).json({
      message: "Maintenance request submitted",
      request: formatRequest(created),
    });
  } catch (error) {
    console.error("Error creating maintenance request:", error);
    res.status(500).json({ error: "Failed to create maintenance request" });
  }
};

/**
 * POST /admin/maintenance/status
 *
 * Drives the "Mark In Progress" and "Mark Resolved" buttons. Only forward
 * moves are allowed, so a resolved request cannot silently reopen.
 */
const ALLOWED_TRANSITIONS = {
  Open: ["In Progress", "Resolved", "Cancelled"],
  "In Progress": ["Resolved", "Cancelled"],
  Resolved: [],
  Cancelled: [],
};

exports.updateStatus = async (req, res) => {
  try {
    const { reference, status, resolvedBy = null } = req.body;

    const mapped = maintenanceStatusToPrisma(status);
    if (!mapped) {
      return res.status(400).json({
        error: `status must be one of: ${MAINTENANCE_STATUSES.join(", ")}`,
      });
    }

    const request = await prisma.maintenanceRequest.findUnique({
      where: { reference },
    });
    if (!request) {
      return res.status(404).json({ error: "Maintenance request not found" });
    }

    const current = maintenanceStatusToApi(request.status);
    if (!ALLOWED_TRANSITIONS[current].includes(status)) {
      return res.status(409).json({
        error: `Cannot move a ${current} request to ${status}`,
      });
    }

    const isResolved = status === "Resolved";
    const updated = await prisma.maintenanceRequest.update({
      where: { id: request.id },
      data: {
        status: mapped,
        resolvedAt: isResolved ? new Date() : null,
        resolvedBy: isResolved ? resolvedBy : null,
      },
      include: REQUEST_RELATIONS,
    });

    res.json({
      message: `Maintenance request marked ${status}`,
      request: formatRequest(updated),
    });
  } catch (error) {
    console.error("Error updating maintenance request:", error);
    res.status(500).json({ error: "Failed to update maintenance request" });
  }
};
