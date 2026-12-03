const bcrypt = require("bcryptjs");
const { Op } = require("sequelize");
const db = require("../app/models");
const Role = db.role;
const User = db.user;
const Room = db.room;
const Room_User = db.room_user;
const Menu = db.menu;
const Notification = db.notification;
const { userList } = require("./users");
const { roleList } = require("./roles");
const { roomList } = require("./room");
const { menuList } = require("./menu");
const { notificationList } = require("./notifications");

async function generateRoles() {
  for (const role of roleList) {
    await Role.findOrCreate({
      where: { id: role.id },
      defaults: {
        id: role.id,
        name: role.name,
      },
    });
  }
  console.log("Roles initialized");
}

async function generateUsers() {
  for (const userItem of userList) {
    const [createdUser, created] = await User.findOrCreate({
      where: { id: userItem.usn },
      defaults: {
        id: userItem.usn,
        username: userItem.username,
        email: userItem.email,
        password: bcrypt.hashSync(userItem.password, 8),
      },
    });

    if (created && createdUser) {
      if (Array.isArray(userItem.roles) && userItem.roles.length > 0) {
        const roles = await Role.findAll({
          where: {
            name: {
              [Op.or]: userItem.roles,
            },
          },
        });
        await createdUser.setRoles(roles);
      } else {
        await createdUser.setRoles([1]);
      }
    }
  }
  console.log("Users initialized");
}

async function generateRooms() {
  for (const room of roomList) {
    await Room.findOrCreate({
      where: { id: room.id },
      defaults: {
        id: room.id,
        capacity: room.capacity,
        type: room.type,
        block: room.block,
      },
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
    const room = await Room.findByPk(item.roomId);
    const user = await User.findByPk(item.userId);
    if (!room || !user) continue;

    const existing = await Room_User.findOne({
      where: { userId: item.userId },
    });
    if (existing) continue;

    const count = await room.countUsers();
    if (count < room.capacity) {
      await room.addUser(user);
    }
  }
  console.log("Sample room assignments initialized");
}

async function generateMenu() {
  for (const menu of menuList) {
    await Menu.findOrCreate({
      where: {
        name: menu.name || "",
      },
      defaults: menu,
    });
  }
  console.log("Menu initialized");
}

async function generateNotification() {
  for (const note of notificationList) {
    await Notification.findOrCreate({
      where: {
        title: note.title || "",
      },
      defaults: note,
    });
  }
  console.log("Notifications initialized");
}

exports.init = async () => {
  await generateRoles();
  await generateUsers();
  await generateRooms();
  await generateRoomAssignments();
  await generateMenu();
  await generateNotification();
};

exports.dependantData = async () => {
  await generateNotification();
};