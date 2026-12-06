const bcrypt = require("bcryptjs");
const prisma = require("../app/prisma");
const { roomTypeToPrisma } = require("../app/Helper/enums");

const { userList } = require("./users");
const { roleList } = require("./roles");
const { roomList } = require("./room");
const { menuList } = require("./menu");
const { notificationList } = require("./notifications");
const { generateBeds } = require("./beds");
const { generateBookings } = require("./bookings");
const {
  generateMaintenanceRequests,
} = require("./maintenance");
const { generateFees } = require("./fees");

/**
 * Seed data for local development.
 *
 * Every step is idempotent -- upsert or createMany/skipDuplicates -- so
 * running this repeatedly is harmless and never overwrites data a developer
 * has changed by hand.
 */

async function generateRoles() {
  for (const role of roleList) {
    await prisma.role.upsert({
      where: { id: role.id },
      create: { id: role.id, name: role.name },
      update: {},
    });
  }
  console.log("Roles initialized");
}

async function generateUsers() {
  const rolesByName = new Map(
    (await prisma.role.findMany()).map((role) => [role.name, role.id])
  );

  for (const userItem of userList) {
    const existing = await prisma.user.findUnique({
      where: { id: userItem.usn },
      select: { id: true },
    });
    if (existing) continue;

    const names =
      Array.isArray(userItem.roles) && userItem.roles.length > 0
        ? userItem.roles
        : ["user"];

    const roleIds = names
      .map((name) => rolesByName.get(name))
      .filter((id) => id !== undefined);

    await prisma.user.create({
      data: {
        id: userItem.usn,
        username: userItem.username,
        email: userItem.email,
        // Seed passwords are hashed the same way signup hashes them.
        password: bcrypt.hashSync(userItem.password, 8),
        roles: { create: roleIds.map((roleId) => ({ roleId })) },
      },
    });
  }
  console.log("Users initialized");
}

async function generateRooms() {
  for (const room of roomList) {
    const type = roomTypeToPrisma(room.type);
    if (!type) {
      console.warn(`Skipping room ${room.id}: unknown type "${room.type}"`);
      continue;
    }
    await prisma.room.upsert({
      where: { id: room.id },
      create: {
        id: room.id,
        capacity: room.capacity,
        type,
        block: room.block,
      },
      update: {},
    });
  }
  console.log("Rooms initialized");
}

async function generateRoomAssignments() {
  const sampleAssignments = [
    // Room A-101 (capacity 2 -> Occupied)
    { roomId: 101, userId: "NNM22CS001" },
    { roomId: 101, userId: "NNM22CS002" },
    // Room A-102 (capacity 2 -> Partially occupied)
    { roomId: 102, userId: "NNM22CS003" },
    // Room B-204 (capacity 4 -> Partially occupied, 3 of 4 beds taken)
    { roomId: 204, userId: "NNM22CS004" },
    { roomId: 204, userId: "NNM22CS005" },
    { roomId: 204, userId: "NNM22CS006" },
    // Room B-203 (capacity 1 -> Occupied)
    { roomId: 203, userId: "NNM22CS008" },
    // Room C-301 (capacity 4 -> Partially occupied)
    { roomId: 301, userId: "NNM22CS024" },
    { roomId: 301, userId: "NNM22CS038" },
  ];

  for (const item of sampleAssignments) {
    const room = await prisma.room.findUnique({ where: { id: item.roomId } });
    const user = await prisma.user.findUnique({
      where: { id: item.userId },
      select: { id: true },
    });
    if (!room || !user) continue;

    // One room per student.
    const existing = await prisma.roomUser.findFirst({
      where: { userId: item.userId },
    });
    if (existing) continue;

    const count = await prisma.roomUser.count({ where: { roomId: room.id } });
    if (count < room.capacity) {
      await prisma.roomUser.create({
        data: { userId: item.userId, roomId: room.id },
      });
    }
  }
  console.log("Sample room assignments initialized");
}

async function generateMenu() {
  // The Sequelize version keyed this on `menu.name`, a column the menu model
  // never had, so every row collided on an undefined key. (time, day,
  // mess_type) is the actual primary key.
  await prisma.menu.createMany({ data: menuList, skipDuplicates: true });
  console.log("Menu initialized");
}

async function generateNotification() {
  for (const note of notificationList) {
    const existing = await prisma.notification.findFirst({
      where: { title: note.title, recipientId: note.recipientId },
      select: { id: true },
    });
    if (existing) continue;

    // senderId and recipientId are real foreign keys now, so skip any seed
    // row that points at a user who was never created.
    const [sender, recipient] = await Promise.all([
      prisma.user.findUnique({
        where: { id: note.senderId },
        select: { id: true },
      }),
      prisma.user.findUnique({
        where: { id: note.recipientId },
        select: { id: true },
      }),
    ]);
    if (!sender || !recipient) {
      console.warn(
        `Skipping notification "${note.title}": ${
          sender ? note.recipientId : note.senderId
        } is not a seeded user`
      );
      continue;
    }

    await prisma.notification.create({ data: note });
  }
  console.log("Notifications initialized");
}

exports.init = async () => {
  await generateRoles();
  await generateUsers();
  await generateRooms();
  await generateRoomAssignments();
  await generateBeds();
  await generateBookings();
  await generateMaintenanceRequests();
  await generateFees();
  await generateMenu();
  await generateNotification();
};

exports.dependantData = async () => {
  await generateNotification();
};
