const crypto = require("crypto");

/**
 * JWT settings.
 *
 * The secret used to be hardcoded in this file, which meant anyone with the
 * source could mint valid tokens. It now comes from JWT_SECRET in .env.
 *
 * If JWT_SECRET is missing we generate a random one for this process rather
 * than falling back to a published default. Development keeps working, but
 * every restart invalidates previously issued tokens -- so set JWT_SECRET.
 */
let secret = process.env.JWT_SECRET;

if (!secret) {
  secret = crypto.randomBytes(48).toString("hex");
  console.warn(
    "[auth] JWT_SECRET is not set. Using a random secret for this process " +
      "only; all existing tokens are now invalid and will be invalidated " +
      "again on restart. Set JWT_SECRET in Backend/.env."
  );
}

module.exports = {
  secret,
  expiresIn: Number(process.env.JWT_EXPIRES_IN) || 86400, // 24 hours
};
