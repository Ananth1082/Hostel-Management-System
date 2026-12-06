const prisma = require("../prisma");
const { generateRandomString } = require("../Helper/genrateRandomString");
const { toDateOnly, fromDateOnly } = require("../Helper/dates");
const { MEALS, MESS_TYPES } = require("../constants");

function formatTicket(row) {
  return { ...row, date: fromDateOnly(row.date) };
}

exports.getUserCoupon = async (req, res) => {
  try {
    const { userId } = req.params;

    // coupons.userId is unique, so this addresses at most one row.
    const userCoupon = await prisma.coupon.findUnique({
      where: { userId: String(userId) },
    });

    if (!userCoupon) {
      return res
        .status(404)
        .json({ message: "User coupon not found", userCoupon: null });
    }

    res
      .status(200)
      .json({ message: "User coupon retrieved successfully", userCoupon });
  } catch (error) {
    console.error("Error retrieving user coupon:", error);
    res.status(500).json({ error: "Failed to retrieve user coupon" });
  }
};

exports.createCoupon = async (req, res) => {
  try {
    const { userId, type } = req.body;

    if (!MESS_TYPES.includes(type)) {
      return res
        .status(400)
        .json({ error: `type must be one of: ${MESS_TYPES.join(", ")}` });
    }

    const existingCoupon = await prisma.coupon.findUnique({
      where: { userId: String(userId) },
      select: { couponCode: true },
    });
    if (existingCoupon) {
      return res.status(400).json({ error: "User already has a coupon" });
    }

    const couponCode = generateRandomString(10);

    const expirationDate = new Date();
    expirationDate.setDate(expirationDate.getDate() + 30);

    // One ticket per meal per day up to the expiry date.
    const tickets = [];
    const cursor = new Date();
    while (cursor <= expirationDate) {
      for (const meal of MEALS) {
        tickets.push({
          couponCode,
          meal,
          date: toDateOnly(cursor),
          // isAvailable defaults to true
        });
      }
      cursor.setDate(cursor.getDate() + 1);
    }

    // The coupon and its tickets land together, so a failure half way through
    // cannot leave a coupon with no tickets.
    const newCoupon = await prisma.$transaction(async (tx) => {
      const coupon = await tx.coupon.create({
        data: {
          couponCode,
          userId: String(userId),
          type,
          expirationDate,
        },
      });
      await tx.ticket.createMany({ data: tickets, skipDuplicates: true });
      return coupon;
    });

    res
      .status(201)
      .json({ message: "Coupon created successfully", coupon: newCoupon });
  } catch (error) {
    if (error.code === "P2003") {
      return res.status(404).json({ error: "User not found" });
    }
    console.error("Error creating coupon:", error);
    res.status(500).json({ error: "Failed to create coupon" });
  }
};

exports.releaseCoupon = async (req, res) => {
  try {
    const { couponCode, startDate, endDate } = req.body;

    const from = toDateOnly(startDate);
    const to = toDateOnly(endDate);
    if (!from || !to) {
      return res
        .status(400)
        .json({ error: "startDate and endDate must be YYYY-MM-DD" });
    }

    await prisma.ticket.updateMany({
      where: {
        couponCode,
        date: { gte: from, lte: to },
      },
      data: { isAvailable: false },
    });

    res.status(201).json({
      message: `Coupon released successfully from ${startDate} to ${endDate}`,
    });
  } catch (error) {
    console.error("Error releasing coupon:", error);
    res.status(500).json({ error: "Failed to release coupon" });
  }
};

exports.getAllCoupons = async (req, res) => {
  try {
    const coupons = await prisma.coupon.findMany({
      orderBy: { userId: "asc" },
    });
    res
      .status(201)
      .json({ message: "All coupons retrieved successfully", coupons });
  } catch (error) {
    console.error("Error retrieving coupons:", error);
    res.status(500).json({ error: "Failed to retrieve coupons" });
  }
};

exports.deleteCoupons = async (req, res) => {
  try {
    const { couponCode } = req.body;

    // The coupon's tickets cascade (onDelete: Cascade in the schema).
    await prisma.coupon.deleteMany({ where: { couponCode } });

    res.status(201).json({ message: "Coupon deleted successfully" });
  } catch (error) {
    console.error("Error deleting coupon:", error);
    res.status(500).json({ error: "Failed to delete coupon" });
  }
};

/**
 * POST /mess/coupon/check
 *
 * Punches a meal ticket. The update is a compare-and-set on isAvailable, so
 * two scanners cannot both redeem the same ticket -- the Sequelize version
 * replied "valid" before the write landed and could double-redeem.
 */
exports.checkCoupon = async (req, res) => {
  try {
    const { couponCode, date, meal } = req.body;

    if (!MEALS.includes(meal)) {
      return res
        .status(400)
        .json({ message: `meal must be one of: ${MEALS.join(", ")}` });
    }

    const parsedDate = toDateOnly(date);
    if (!parsedDate) {
      return res.status(400).json({ message: "date must be YYYY-MM-DD" });
    }

    const key = { couponCode, date: parsedDate, meal };

    const ticket = await prisma.ticket.findUnique({
      where: { couponCode_date_meal: key },
    });

    if (!ticket) {
      return res.status(401).json({ message: "Coupon not found" });
    }

    const redeemed = await prisma.ticket.updateMany({
      where: { ...key, isAvailable: true },
      data: { isAvailable: false },
    });

    if (redeemed.count === 0) {
      return res.status(301).json({ message: "Coupon already used" });
    }

    res.status(201).json({
      message: "Coupon is valid",
      ticket: formatTicket({ ...ticket, isAvailable: false }),
    });
  } catch (error) {
    console.error("Error checking coupon:", error);
    res.status(501).json({ error: "Failed to check coupon" });
  }
};
