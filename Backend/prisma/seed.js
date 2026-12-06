/**
 * Seed entry point:  npm run seed
 *
 * Also reachable on boot by setting SEED_ON_START=true in Backend/.env.
 * Everything it does is idempotent, so re-running it is safe.
 */
require("dotenv").config();

const prisma = require("../app/prisma");
const { init } = require("../PopulateDB/init");

init()
  .then(() => {
    console.log("Seed complete");
  })
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
