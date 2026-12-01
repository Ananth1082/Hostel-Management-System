const bcrypt = require("bcryptjs");
const { Op } = require("sequelize");
const db = require("../app/models");
const Role = db.role;
const User = db.user;
const Room = db.room;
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
  await generateMenu();
  await generateNotification();
};

exports.dependantData = async () => {
  await generateNotification();
};