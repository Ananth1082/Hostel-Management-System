const prisma = require("../prisma");

exports.sendNotification = async (req, res) => {
  try {
    const { title, message, senderId, recipientId } = req.body;

    const newNotification = await prisma.notification.create({
      data: {
        title,
        message,
        senderId: String(senderId),
        recipientId: String(recipientId),
      },
    });

    res
      .status(201)
      .json({ message: "Notification sent successfully", newNotification });
  } catch (error) {
    // P2003 == foreign key violation: sender or recipient does not exist.
    if (error.code === "P2003") {
      return res
        .status(404)
        .json({ error: "Sender or recipient is not a registered user" });
    }
    console.error("Error sending notification:", error);
    res.status(500).json({ error: "Failed to send notification" });
  }
};

exports.getNotifications = async (req, res) => {
  try {
    const { recipientId } = req.params;

    const rows = await prisma.notification.findMany({
      where: { recipientId: String(recipientId) },
      orderBy: { createdAt: "desc" },
      include: {
        sender: { select: { id: true, username: true, email: true } },
      },
    });

    // The rows carry only senderId, but every screen that lists a
    // notification wants to say who sent it, so the name comes along.
    // Existing callers read `userNotifications` and ignore extra fields.
    const userNotifications = rows.map(({ sender, ...plain }) => ({
      ...plain,
      senderName: sender ? sender.username : null,
      senderEmail: sender ? sender.email : null,
    }));

    // 200, not 201: this creates nothing. The one existing caller checks
    // res.ok, which covers both.
    res.status(200).json({
      message: "User notifications retrieved successfully",
      userNotifications,
      unreadCount: userNotifications.filter((n) => !n.isRead).length,
    });
  } catch (error) {
    console.error("Error retrieving notifications:", error);
    res.status(500).json({
      error: "Failed to retrieve user notifications",
      message: error.message,
    });
  }
};

exports.markRead = async (req, res) => {
  try {
    // Served by both GET /notification/markRead/:id (kept for the existing
    // caller) and POST /notification/markRead, which is the correct verb for
    // something that writes.
    const raw = req.params.notificationId ?? req.body.id;
    const id = Number(raw);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: "A numeric notification id is required" });
    }

    const { count } = await prisma.notification.updateMany({
      where: { id },
      data: { isRead: true },
    });
    // updateMany reports 0 rather than throwing, so a bad id used to look
    // like a success.
    if (count === 0) {
      return res.status(404).json({ error: "Notification not found" });
    }

    res.status(200).json({ message: "Notification marked as read" });
  } catch (error) {
    console.error("Error marking notification as read:", error);
    res.status(500).json({
      error: "Failed to mark notification as read",
      message: error.message,
    });
  }
};

exports.deleteNotification = async (req, res) => {
  try {
    const raw = req.params.notificationId ?? req.body.id;
    const id = Number(raw);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: "A numeric notification id is required" });
    }

    const { count } = await prisma.notification.deleteMany({ where: { id } });
    if (count === 0) {
      return res.status(404).json({ error: "Notification not found" });
    }

    res.status(200).json({ message: "Notification deleted successfully" });
  } catch (error) {
    console.error("Error deleting notification:", error);
    res.status(500).json({ error: "Failed to delete notification" });
  }
};

exports.updateNotification = async (req, res) => {
  try {
    const { notificationId, title, message } = req.body;

    const data = {};
    if (title !== undefined) data.title = title;
    if (message !== undefined) data.message = message;

    const newNotification = await prisma.notification.updateMany({
      where: { id: Number(notificationId) },
      data,
    });

    res
      .status(201)
      .json({ message: "Notification updated successfully", newNotification });
  } catch (error) {
    console.error("Error updating notification:", error);
    res.status(500).json({ error: "Failed to update notification" });
  }
};

exports.showAllNotifications = async (req, res) => {
  try {
    const notifications = await prisma.notification.findMany({
      orderBy: { createdAt: "desc" },
    });

    res.status(201).json({
      message: "All notifications retrieved successfully",
      notifications,
    });
  } catch (error) {
    console.error("Error retrieving notifications:", error);
    res.status(500).json({ error: "Failed to retrieve notifications" });
  }
};

/**
 * POST /notification/markAllRead
 *
 * The "Mark all as read" button. Scoped to one recipient so it can never
 * clear somebody else's inbox.
 */
exports.markAllRead = async (req, res) => {
  try {
    const { recipientId } = req.body;
    if (!recipientId) {
      return res.status(400).json({ error: "recipientId is required" });
    }

    const { count } = await prisma.notification.updateMany({
      where: { recipientId: String(recipientId), isRead: false },
      data: { isRead: true },
    });

    res.status(200).json({ message: `${count} marked as read`, count });
  } catch (error) {
    console.error("Error marking all notifications as read:", error);
    res.status(500).json({ error: "Failed to mark notifications as read" });
  }
};
