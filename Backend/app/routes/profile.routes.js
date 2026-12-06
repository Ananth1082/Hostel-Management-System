const controller = require("../controllers/profile.controller");

module.exports = function (app) {
  // Student: Profile screen
  app.get("/profile/:userId", controller.getProfile);
};
