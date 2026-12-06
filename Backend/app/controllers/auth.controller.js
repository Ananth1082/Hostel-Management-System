const prisma = require("../prisma");
const config = require("../config/auth.config");
const { isValidUserId, isValidEmail } = require("../Helper/validate");

const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

// Default role id 1 == "user" (see PopulateDB/roles.js).
const DEFAULT_ROLE_ID = 1;

exports.signup = async (req, res) => {
  if (!req.body || Object.keys(req.body).length === 0) {
    return res.status(400).send({ message: "No signup payload received" });
  }

  try {
    const id = req.body.usn;

    // user.model.js enforced this with a Sequelize validator; Prisma has none.
    if (!isValidUserId(id)) {
      return res.status(400).send({ message: "Incorrect order of usn" });
    }
    if (req.body.email && !isValidEmail(req.body.email)) {
      return res.status(400).send({ message: "Validation isEmail on email failed" });
    }
    if (!req.body.password) {
      return res.status(400).send({ message: "Password is required" });
    }

    // Resolve role names to ids before the insert so the user and their roles
    // land in one statement.
    let roleIds = [DEFAULT_ROLE_ID];
    if (Array.isArray(req.body.roles) && req.body.roles.length > 0) {
      const roles = await prisma.role.findMany({
        where: { name: { in: req.body.roles } },
        select: { id: true },
      });
      if (roles.length > 0) {
        roleIds = roles.map((role) => role.id);
      }
    }

    await prisma.user.create({
      data: {
        id,
        username: req.body.username,
        email: req.body.email,
        password: bcrypt.hashSync(req.body.password, 8),
        roles: {
          create: roleIds.map((roleId) => ({ roleId })),
        },
      },
    });

    res.send({ message: "User was registered successfully!" });
  } catch (err) {
    // P2002 == unique constraint, i.e. this usn is already registered.
    if (err.code === "P2002") {
      return res.status(400).send({ message: "Failed! That usn is already registered." });
    }
    // Prisma's messages embed the failing query and source paths, which have
    // no business in a response body. Log them, answer with something short.
    console.error("Error during signup:", err);
    res.status(500).send({ message: "Registration failed" });
  }
};

exports.signin = async (req, res) => {
  try {
    // username has no unique constraint, so findFirst rather than findUnique.
    const user = await prisma.user.findFirst({
      where: { username: req.body.username },
      include: { roles: { include: { role: true } } },
    });

    if (!user) {
      return res.status(404).send({ message: "User Not found." });
    }

    const passwordIsValid = bcrypt.compareSync(
      req.body.password || "",
      user.password || ""
    );

    if (!passwordIsValid) {
      return res.status(401).send({
        accessToken: null,
        message: "Invalid Password!",
      });
    }

    const token = jwt.sign({ id: user.id }, config.secret, {
      algorithm: "HS256",
      allowInsecureKeySizes: true,
      expiresIn: config.expiresIn,
    });

    const authorities = user.roles
      .map((link) => link.role && link.role.name)
      .filter(Boolean)
      .map((name) => "ROLE_" + name.toUpperCase());

    res.status(200).send({
      id: user.id,
      username: user.username,
      email: user.email,
      roles: authorities,
      accessToken: token,
    });
  } catch (err) {
    console.error("Error during signin:", err);
    res.status(500).send({ message: "Sign in failed" });
  }
};
