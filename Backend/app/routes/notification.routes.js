const controller = require("../controllers/notification.controller");

module.exports = function (app) {
  app.post("/notification/send", controller.sendNotification);
  app.get("/notification/get/:recipientId", controller.getNotifications);
  // The GET forms are kept because NotificationInfo.tsx already calls them,
  // but a GET should not write: anything that prefetches links would mark
  // an inbox read. New callers use the POST forms.
  app.get("/notification/markRead/:notificationId", controller.markRead);
  app.get("/notification/delete/:notificationId", controller.deleteNotification);
  app.post("/notification/markRead", controller.markRead);
  app.post("/notification/delete", controller.deleteNotification);
  app.post("/notification/markAllRead", controller.markAllRead);
  app.post("/notification/update", controller.updateNotification);
  app.get("/admin/notification/get", controller.showAllNotifications);
};
