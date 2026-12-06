const prisma = require("../prisma");

// Never select `password`. The Sequelize version returned whole rows, which
// put every bcrypt hash in the response body.
const PUBLIC_USER_FIELDS = { id: true, username: true, email: true };

exports.allAccess = (req, res) => {
  res.status(200).send("Public Content.");
};

exports.userBoard = (req, res) => {
  res.status(200).send("User Content.");
};

exports.adminBoard = (req, res) => {
  res.status(200).send("Admin Content.");
};

exports.messAdminBoard = (req, res) => {
  res.status(200).send("Mess admin Content.");
};

exports.cleanAdminBoard = (req, res) => {
  res.status(200).send("Clean admin Content.");
};

exports.getUsers = async (_, res) => {
  try {
    const users = await prisma.user.findMany({
      select: PUBLIC_USER_FIELDS,
      orderBy: { id: "asc" },
    });

    if (users.length === 0) {
      return res.status(404).json({ message: "No users found" });
    }

    res.status(200).json({
      message: "Users retrieved successfully",
      users,
    });
  } catch (error) {
    console.error("Error retrieving users:", error);
    res.status(500).json({ error: error.message });
  }
};

exports.getUser = async (req, res) => {
  try {
    const id = req.params.id;
    const user = await prisma.user.findUnique({
      where: { id },
      select: PUBLIC_USER_FIELDS,
    });

    // The Sequelize version was missing this `return`, so a miss sent a 404
    // and then tried to send a 200 on top of it.
    if (!user) {
      return res.status(404).json({ message: "No user found" });
    }

    res.status(200).json({ message: "User found", user });
  } catch (error) {
    console.error("Error retrieving user info:", error);
    res.status(500).json({ error: error.message });
  }
};
