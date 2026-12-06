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

    const userNotifications = await prisma.notification.findMany({
      where: { recipientId: String(recipientId) },
      orderBy: { createdAt: "desc" },
    });

    res.status(201).json({
      message: "User notifications retrieved successfully",
      userNotifications,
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
    const { notificationId } = req.params;

    await prisma.notification.updateMany({
      where: { id: Number(notificationId) },
      data: { isRead: true },
    });

    res.status(201).json({ message: "Notification marked as read" });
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
    const { notificationId } = req.params;

    await prisma.notification.deleteMany({
      where: { id: Number(notificationId) },
    });

    res.status(201).json({ message: "Notification deleted successfully" });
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
