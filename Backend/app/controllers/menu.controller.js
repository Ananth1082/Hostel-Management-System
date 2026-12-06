const prisma = require("../prisma");
const { MEALS, DAYS, MESS_TYPES } = require("../constants");

/**
 * (time, day, mess_type) is the composite primary key. All three are required
 * to address a row, and all three are identifier-safe enum values, so they
 * need no translation between the API and Prisma.
 */
function buildKey(body = {}) {
  const { time, day, mess_type } = body;

  if (!MEALS.includes(time)) {
    return { error: `time must be one of: ${MEALS.join(", ")}` };
  }
  if (!DAYS.includes(day)) {
    return { error: `day must be one of: ${DAYS.join(", ")}` };
  }
  if (!MESS_TYPES.includes(mess_type)) {
    return { error: `mess_type must be one of: ${MESS_TYPES.join(", ")}` };
  }

  return { key: { time, day, mess_type } };
}

exports.getAllMenus = async (req, res) => {
  try {
    const menus = await prisma.menu.findMany({
      orderBy: [{ mess_type: "asc" }, { day: "asc" }, { time: "asc" }],
    });
    res.json(menus);
  } catch (error) {
    console.error("Error fetching menu details: ", error);
    res.status(500).json({ error: "Failed to fetch menus details " });
  }
};

exports.getMenuByDayTime = async (req, res) => {
  try {
    const { time, day, mess_type } = req.body;

    // Any subset is allowed here; this endpoint is a lookup, not a key.
    const where = {};
    if (time) where.time = time;
    if (day) where.day = day;
    if (mess_type) where.mess_type = mess_type;

    const menu_item = await prisma.menu.findFirst({ where });
    res.json(menu_item);
  } catch (error) {
    console.error("Error fetching menu item ", error);
    res.status(500).json({ error: "Failed to fetch menu item" });
  }
};

exports.createMenuItem = async (req, res) => {
  try {
    const { key, error: keyError } = buildKey(req.body);
    if (keyError) {
      return res.status(400).json({ error: keyError });
    }
    if (!req.body.description) {
      return res.status(400).json({ error: "description is required" });
    }

    const existingMenuitem = await prisma.menu.findUnique({
      where: { time_day_mess_type: key },
    });
    if (existingMenuitem) {
      return res.status(400).json({ error: "Menu item already exists" });
    }

    const newMenuItem = await prisma.menu.create({
      data: { ...key, description: req.body.description },
    });

    res
      .status(201)
      .json({ message: "Menu item created successfully", menu: newMenuItem });
  } catch (error) {
    console.error("Error creating menu item:", error);
    res.status(500).json({ error: "Failed to create menu item" });
  }
};

exports.deleteMenuItem = async (req, res) => {
  try {
    const { key, error: keyError } = buildKey(req.body);
    if (keyError) {
      return res.status(400).json({ error: keyError });
    }

    await prisma.menu.delete({ where: { time_day_mess_type: key } });

    res.json({ message: "Menu item deleted successfully" });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ error: "menu item not found" });
    }
    console.error("Error deleting menu item:", error);
    res.status(500).json({ error: "Failed to delete menu item" });
  }
};

exports.updateMenuItem = async (req, res) => {
  try {
    const { key, error: keyError } = buildKey(req.body);
    if (keyError) {
      return res.status(400).json({ error: keyError });
    }

    const { new_description } = req.body;
    if (!new_description) {
      // Matches the old behaviour: nothing to change, so just echo the row.
      const menu_item = await prisma.menu.findUnique({
        where: { time_day_mess_type: key },
      });
      if (!menu_item) {
        return res.status(404).json({ error: "menu_item not found" });
      }
      return res.json({ message: "Menu item updated successfully", menu_item });
    }

    const menu_item = await prisma.menu.update({
      where: { time_day_mess_type: key },
      data: { description: new_description },
    });

    res.json({ message: "Menu item updated successfully", menu_item });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ error: "menu_item not found" });
    }
    console.error("Error updating menu item:", error);
    res.status(500).json({ error: "Failed to update menu" });
  }
};
