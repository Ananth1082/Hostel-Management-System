const jwt = require("jsonwebtoken");
const config = require("../config/auth.config.js");
const prisma = require("../prisma");

const verifyToken = (req, res, next) => {
  const token = req.headers["x-access-token"];

  if (!token) {
    return res.status(403).send({ message: "No token provided!" });
  }

  jwt.verify(token, config.secret, (err, decoded) => {
    if (err) {
      return res.status(401).send({ message: "Unauthorized!" });
    }
    req.userId = decoded.id;
    next();
  });
};

/** Role names held by req.userId, e.g. ["user", "admin"]. */
async function roleNamesFor(userId) {
  const links = await prisma.userRole.findMany({
    where: { userId },
    include: { role: { select: { name: true } } },
  });
  return links.map((link) => link.role && link.role.name).filter(Boolean);
}

/**
 * Builds a guard that lets the request through when the caller holds any of
 * `allowed`. The Sequelize version would throw an unhandled rejection if the
 * token referenced a deleted user; this answers 403 instead.
 */
function requireRoles(allowed, message) {
  return async (req, res, next) => {
    try {
      const names = await roleNamesFor(req.userId);
      if (names.some((name) => allowed.includes(name))) {
        return next();
      }
      return res.status(403).send({ message });
    } catch (error) {
      console.error("Error checking roles:", error);
      return res.status(500).send({ message: "Failed to verify role" });
    }
  };
}

const authJwt = {
  verifyToken,
  isAdmin: requireRoles(["admin"], "Require Admin Role!"),
  isMessAdmin: requireRoles(["mess-admin"], "Require Mess admin Role!"),
  isCleanAdmin: requireRoles(["clean-admin"], "Require Clean admin Role!"),
  isIncharge: requireRoles(
    ["admin", "mess-admin", "clean-admin"],
    "Require In-charge role!"
  ),
};

module.exports = authJwt;
