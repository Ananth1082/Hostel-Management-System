const prisma = require("../prisma");
const { ROLES } = require("../constants");

const checkDuplicateUsernameOrEmail = async (req, res, next) => {
  try {
    if (req.body.username) {
      const byUsername = await prisma.user.findFirst({
        where: { username: req.body.username },
        select: { id: true },
      });
      if (byUsername) {
        return res.status(400).send({
          message: "Failed! Username is already in use!",
        });
      }
    }

    if (req.body.email) {
      const byEmail = await prisma.user.findFirst({
        where: { email: req.body.email },
        select: { id: true },
      });
      if (byEmail) {
        return res.status(400).send({
          message: "Failed! Email is already in use!",
        });
      }
    }

    next();
  } catch (error) {
    console.error("Error checking for duplicate user:", error);
    res.status(500).send({ message: "Failed to validate signup" });
  }
};

const checkRolesExisted = (req, res, next) => {
  if (req.body.roles) {
    for (const role of req.body.roles) {
      if (!ROLES.includes(role)) {
        return res.status(400).send({
          message: "Failed! Role does not exist = " + role,
        });
      }
    }
  }

  next();
};

module.exports = {
  checkDuplicateUsernameOrEmail,
  checkRolesExisted,
};
