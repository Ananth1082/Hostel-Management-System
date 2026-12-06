const controller = require("../controllers/admin.controller");

module.exports = function (app) {
  // Admin Management screen
  app.get("/admin/stats", controller.getStats);
  app.get("/admin/roles", controller.getRoleSummary);
};
