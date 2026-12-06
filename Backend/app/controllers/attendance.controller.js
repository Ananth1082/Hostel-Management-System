const prisma = require("../prisma");
const { leaveTypeToApi, leaveTypeToPrisma } = require("../Helper/enums");
const { toDateOnly, fromDateOnly, todayDateOnly } = require("../Helper/dates");
const { LEAVE_TYPES } = require("../constants");

/** Date columns are date-only, so they go out as "YYYY-MM-DD". */
function formatAttendance(row) {
  return { ...row, date: fromDateOnly(row.date) };
}

function formatLeave(row) {
  return {
    ...row,
    fromDate: fromDateOnly(row.fromDate),
    toDate: fromDateOnly(row.toDate),
    leaveType: leaveTypeToApi(row.leaveType),
  };
}

exports.getAttendance = async (req, res) => {
  try {
    const { userId } = req.body;
    const userAttendance = await prisma.attendance.findMany({
      where: { userId: String(userId) },
      orderBy: { date: "desc" },
    });

    res.status(201).json({
      message: "User attendance retrieved successfully",
      userAttendance: userAttendance.map(formatAttendance),
    });
  } catch (error) {
    console.error("Error retrieving your attendance:", error);
    res.status(500).json({ error: "Failed to retrieve user attendance" });
  }
};

exports.applyLeave = async (req, res) => {
  try {
    const { userId, type, fromDate, toDate, reason } = req.body;

    const leaveType = leaveTypeToPrisma(type);
    if (!leaveType) {
      return res.status(400).json({
        error: `type must be one of: ${LEAVE_TYPES.join(", ")}`,
      });
    }

    const from = toDateOnly(fromDate);
    const to = toDateOnly(toDate);
    if (!from || !to) {
      return res
        .status(400)
        .json({ error: "fromDate and toDate must be YYYY-MM-DD" });
    }

    const newLeave = await prisma.leave.create({
      data: {
        userId: String(userId),
        leaveType,
        fromDate: from,
        toDate: to,
        description: reason,
      },
    });

    res.status(201).json({
      message: "Leave applied successfully",
      newLeave: formatLeave(newLeave),
    });
  } catch (error) {
    // (userId, fromDate) is the primary key.
    if (error.code === "P2002") {
      return res
        .status(400)
        .json({ error: "A leave request already starts on that date" });
    }
    if (error.code === "P2003") {
      return res.status(404).json({ error: "User not found" });
    }
    console.error("Error applying for leave:", error);
    res.status(500).json({ error: "Failed to apply for leave" });
  }
};

exports.getAttendanceList = async (req, res) => {
  try {
    const attendanceList = await prisma.attendance.findMany({
      orderBy: [{ date: "desc" }, { userId: "asc" }],
    });

    res.status(201).json({
      message: "Attendance list retrieved successfully",
      attendanceList: attendanceList.map(formatAttendance),
    });
  } catch (error) {
    console.error("Error retrieving attendance list:", error);
    res.status(500).json({ error: "Failed to retrieve attendance list" });
  }
};

exports.getLeaveList = async (req, res) => {
  try {
    const leaveList = await prisma.leave.findMany({
      orderBy: [{ fromDate: "desc" }, { userId: "asc" }],
    });

    res.status(201).json({
      message: "Leave list retrieved successfully",
      leaveList: leaveList.map(formatLeave),
    });
  } catch (error) {
    console.error("Error retrieving leave list:", error);
    res.status(500).json({ error: "Failed to retrieve leave list" });
  }
};

exports.approveLeave = async (req, res) => {
  try {
    const { userId, fromDate } = req.body;

    const from = toDateOnly(fromDate);
    if (!from) {
      return res.status(400).json({ error: "fromDate must be YYYY-MM-DD" });
    }

    const leaveToApprove = await prisma.leave.update({
      where: { userId_fromDate: { userId: String(userId), fromDate: from } },
      data: { isApproved: true },
    });

    res.status(201).json({
      message: "Leave approved successfully",
      leaveToApprove: formatLeave(leaveToApprove),
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ error: "Leave not found" });
    }
    console.error("Error approving leave:", error);
    res.status(500).json({ error: "Failed to approve leave" });
  }
};

/**
 * POST /admin/attendance
 *
 * Opens today's attendance sheet: one unmarked row per student.
 * skipDuplicates makes it safe to call twice in a day, which the Sequelize
 * version was not -- it threw on the primary key collision.
 */
exports.attendance = async (req, res) => {
  try {
    const users = await prisma.user.findMany({ select: { id: true } });
    const date = toDateOnly(todayDateOnly());

    await prisma.attendance.createMany({
      data: users.map((user) => ({
        userId: user.id,
        date,
        isPresent: false,
      })),
      skipDuplicates: true,
    });

    res.status(201).json({
      message: "Attendance marked successfully",
      users,
    });
  } catch (error) {
    console.error("Error making attendance:", error);
    res.status(500).json({ error: "Failed to mark attendance" });
  }
};

exports.markPresent = async (req, res) => {
  try {
    const { userId } = req.body;
    const date = toDateOnly(todayDateOnly());

    const userAttendance = await prisma.attendance.update({
      where: { userId_date: { userId: String(userId), date } },
      data: { isPresent: true },
    });

    res.status(201).json({
      message: "Attendance marked successfully",
      userAttendance: formatAttendance(userAttendance),
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ error: "Attendance not found" });
    }
    console.error("Error marking attendance:", error);
    res.status(500).json({ error: "Failed to mark attendance" });
  }
};
