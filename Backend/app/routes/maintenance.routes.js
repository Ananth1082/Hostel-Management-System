const controller = require("../controllers/maintenance.controller");

module.exports = function (app) {
  // Student: Maintenance Requests screen
  app.post("/maintenance", controller.createRequest);
  app.get("/maintenance/user/:userId", controller.getRequestsForUser);

  // Hostel office: Admin Management screen
  app.get("/admin/maintenance", controller.getAllRequests);
  app.post("/admin/maintenance/status", controller.updateStatus);
};
