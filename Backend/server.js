require("dotenv").config();

const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");

const prisma = require("./app/prisma");
const { init } = require("./PopulateDB/init");

const app = express();

const corsOptions = {
  origin: process.env.CORS_ORIGIN || "http://localhost:5173",
};

app.use(cors(corsOptions));

// parse requests of content-type - application/json
app.use(express.json());
// parse requests of content-type - raw
app.use(bodyParser.raw());
// parse requests of content-type - application/x-www-form-urlencoded
app.use(express.urlencoded({ extended: true }));

// simple route
app.get("/", (req, res) => {
  res.json({ message: "Hostel Management System API." });
});

// Liveness probe that proves the database is reachable, not just that Node is.
app.get("/health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: "up" });
  } catch (error) {
    res.status(503).json({ status: "degraded", database: "down" });
  }
});

// routes
require("./app/routes/auth.routes")(app);
require("./app/routes/user.routes")(app);
require("./app/routes/room.routes")(app);
require("./app/routes/menu.routes")(app);
require("./app/routes/coupon.routes")(app);
require("./app/routes/attendance.routes")(app);
require("./app/routes/notification.routes")(app);
require("./app/routes/roomservice.routes")(app);
require("./app/routes/booking.routes")(app);
require("./app/routes/maintenance.routes")(app);
require("./app/routes/fee.routes")(app);
require("./app/routes/profile.routes")(app);
require("./app/routes/admin.routes")(app);

const PORT = process.env.PORT || 8080;

/**
 * Schema changes are applied by Prisma Migrate, not at boot:
 *
 *   npx prisma migrate dev     (development)
 *   npx prisma migrate deploy  (production)
 *
 * This replaces Sequelize's `db.sequelize.sync()`, which created missing
 * tables but silently never altered existing ones.
 */
async function start() {
  try {
    await prisma.$connect();
    console.log("Database connected");
  } catch (error) {
    console.error(
      "Database connection failed. Check DATABASE_URL in Backend/.env and " +
        "that Postgres is running."
    );
    console.error(error.message);
    process.exit(1);
  }

  // Opt-in: seeds roles, users, rooms, beds and the menu. Idempotent.
  if (process.env.SEED_ON_START === "true") {
    try {
      await init();
      console.log("Seed data initialized");
    } catch (error) {
      // A seeding failure should not stop the API from serving.
      console.error("Seeding failed:", error.message);
    }
  }

  const server = app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}.`);
  });

  const shutdown = async (signal) => {
    console.log(`\n${signal} received, shutting down.`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

start();
