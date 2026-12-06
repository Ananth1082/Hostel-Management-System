const { PrismaClient } = require("@prisma/client");

/**
 * One PrismaClient for the whole process.
 *
 * PrismaClient owns a connection pool, so creating one per request would
 * exhaust Postgres connections. Require this module anywhere you need the
 * database; Node's module cache guarantees a single instance.
 *
 * Set PRISMA_LOG=query in .env to see every SQL statement, or
 * PRISMA_LOG=error to add Prisma's own error channel.
 *
 * That channel is off by default on purpose: it prints a full multi-line
 * block for every P2025/P2002, including the ones the controllers deliberately
 * translate into a 404 or 400, which buries real problems in noise. Genuine
 * failures are still logged -- each controller's catch block does it.
 */
function logLevels() {
  switch (process.env.PRISMA_LOG) {
    case "query":
      return ["query", "info", "warn", "error"];
    case "error":
      return ["warn", "error"];
    default:
      return ["warn"];
  }
}

const prisma = new PrismaClient({ log: logLevels() });

module.exports = prisma;
